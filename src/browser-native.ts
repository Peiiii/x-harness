import type { BoundaryRecord } from "./boundary.js";
import { NativeBookmarkCollector } from "./bookmark-native.js";
import { collectCreatorNative } from "./creator-native.js";
import { createAXHarness } from "./readers-ax-host.js";
import { readAX } from "./readers-ax-parser.js";
import { samePublishedText, xURL } from "./platform-rules.js";
import {
  serialized,
  missingMethods,
  plain,
  valueOf,
} from "./browser-common.js";
export class NativeXBrowser {
  readonly #app!: any;
  #latestAX!: any;
  #delegated!: BoundaryRecord;
  #low!: ReturnType<typeof createAXHarness>;
  #current!: any;
  #modes!: BoundaryRecord;
  observe!: (query: any) => Promise<any>;
  constructor(app: any) {
    this.screenshot = this.screenshot.bind(this);
    this.act = this.act.bind(this);

    this.capabilities = this.capabilities.bind(this);
    this.collectCreator = this.collectCreator.bind(this);
    this.#app = app;
    this.#delegated = {};
    for (const name of [
      "getAXState",
      "click",
      "pressKey",
      "paste",
      "scroll",
      "performSecondaryAction",
      "getScreenshot",
    ]) {
      Object.defineProperty(this.#delegated, name, {
        get: (): any => {
          if (typeof this.#app?.[name] !== "function") return undefined;
          return name === "getAXState"
            ? async (options: any) => {
                this.#latestAX = await this.#app.getAXState(options);
                return this.#latestAX;
              }
            : (...args: any[]) => this.#app[name](...args);
        },
      });
    }
    this.#low = createAXHarness(this.#delegated);
    this.#modes = {
      account: "navigation",
      person: "profile",
      posts: "posts",
      composer: "composer",
    };
    this.observe = this.handleObserve.bind(this);
    Object.assign(
      this,
      serialized({
        collectBookmarks: (args: unknown) =>
          new NativeBookmarkCollector(this.#low, () => this.#latestAX).collect(
            args,
          ),
        collectCreator: (args: import("./types.js").CreatorOptions) =>
          collectCreatorNative(this.#low, args),
        capabilities: this.capabilities,
        observe: this.handleObserve.bind(this),
        act: this.act,
        screenshot: () => {
          this.#current = null;
          return this.#low.screenshot();
        },
      }),
    );
  }
  private async navigateNativeTarget(command: any): Promise<any> {
    xURL(command.url);
    if (!command.evidenceRef) throw new Error("导航URL缺原观察证据");
    await this.#low.observe({ mode: "navigation" }).then((raw: any) => {
      this.#current = { raw };
    });
    let index = this.one((e: any) => /^文本栏 .*地址和搜索栏/.test(e.label));
    await this.#low
      .act({
        index,
        operation: "fill",
        value: command.url,
        read: { mode: "navigation" },
      })
      .then((raw: any) => {
        this.#current = { raw };
      });
    index = this.one((e: any) => /^文本栏 .*地址和搜索栏/.test(e.label));
    await this.#low.act({
      index,
      operation: "pressKey",
      value: "Return",
      read: { mode: "navigation" },
    });
    this.#current = null;
    return;
  }
  private ownAccount(entries: any[]): { handle: string; url: string } | null {
    const links = entries.filter((e: any) =>
      /^link (?:Description: )?个人资料, Value: x\.com\/\w+$/.test(e.label),
    );
    const identities = new Map<string, { handle: string; url: string }>();
    for (const link of links) {
      const handle = link.label.match(/x\.com\/(\w+)$/)[1];
      identities.set(handle.toLowerCase(), {
        handle,
        url: `https://${valueOf(link.label)}`,
      });
    }
    return identities.size === 1 ? identities.values().next().value! : null;
  }
  private async handleObserve(query: any): Promise<any> {
    this.#current = null;
    if (!this.#modes[query.view]) throw new Error("未封装的业务视图");
    const raw = await this.#low.observe({
      mode: this.#modes[query.view],
      ...(query.targetId ? { targetId: query.targetId } : {}),
      limit: query.limit ?? 1,
    });
    this.#current = { query, raw };
    const entries = raw.evidence ?? [];
    // Bind actor and target to the SAME suppressed observation; no additional tool round trip.
    const account = this.ownAccount(
      readAX(this.#latestAX, { mode: "navigation" }).evidence,
    );
    const base: BoundaryRecord = {
      page: raw.page,
      alerts: raw.alerts,
      needsStateCheck: raw.needsStateCheck,
      missing: raw.missing ?? [],
      accountHandle: account?.handle ?? null,
    };
    if (query.view === "account")
      return {
        ...base,
        accountURL: account?.url ?? null,
      };
    if (query.view === "person") {
      const labels = entries.map((e: any) => plain(e.label));
      return {
        ...base,
        handle: query.handle,
        relationship:
          labels.includes(`正在关注 @${query.handle}`) ||
          labels.includes(`取消关注 @${query.handle}`)
            ? "following"
            : labels.includes(`回关 @${query.handle}`)
              ? "follows-you"
              : labels.includes(`关注 @${query.handle}`)
                ? "not-following"
                : "unknown",
        blue: null,
        blueEvidenceSupported: false,
      };
    }
    if (query.view === "composer") {
      const editors = entries.filter((e: any) =>
        /^(?:文本输入区(?:域)?|文本区域|文本栏) /.test(e.label),
      );
      const ids = [
        ...new Set(
          entries.flatMap(
            (e: any) =>
              e.label.match(/x\.com\/\w+\/status\/(\d+)(?:,|$)/)?.[1] ?? [],
          ),
        ),
      ];
      return {
        ...base,
        editorText: editors.length === 1 ? valueOf(editors[0].label) : null,
        editorTextRepresentation: "native-ax-lines",
        replyToId: ids.length === 1 ? ids[0] : null,
      };
    }
    return {
      ...base,
      loading: !raw.posts?.length && raw.needsStateCheck === true,
      posts: (raw.posts ?? []).map((p: any) => ({
        ...p,
        primary: p.primary ? xURL(valueOf(p.primary) ?? p.primary).href : null,
        body: p.text,
        replyToId: null,
      })),
    };
  }
  private one(predicate: any) {
    const entries = (this.#current?.raw.evidence ?? [])
      .concat(this.#current?.raw.navigation ?? [])
      .filter(predicate);
    if (entries.length !== 1)
      throw new Error("语义控件未唯一观察：先补能力/证据");
    return entries[0].index;
  }
  public collectCreator(args: import("./types.js").CreatorOptions) {
    return collectCreatorNative(this.#low, args);
  }
  public capabilities(operation: any): any {
    if (operation === "unfollowOne")
      return ["DOM-unfollow-confirmation-required"];
    if (operation === "readPeople") return ["native-people-blue-evidence"];
    if (
      [
        "searchSources",
        "readExploreRecommendations",
        "readHomeRecommendations",
        "readFeedback",
        "readPostComments",
        "likePost",
        "likePostAndComments",
      ].includes(operation)
    )
      return [`native.${operation}`];
    const names =
      operation === "read"
        ? ["getAXState"]
        : ["getAXState", "click", "pressKey", "paste"];
    return operation === "attachAssets"
      ? ["native.attachAssets"]
      : operation === "refreshPosts"
        ? missingMethods(this.#app, ["getAXState", "click"])
        : missingMethods(this.#app, names);
  }
  public async act(command: any): Promise<any> {
    if (command.operation === "refreshPosts") {
      const raw = await this.#low.observe({ mode: "navigation" });
      this.#current = { raw };
      const index = this.one((e: any) =>
        /^按钮 (?:重新加载|刷新)(?:,|$)/.test(e.label),
      );
      this.#current = null;
      const value = await this.#low.act({
        index,
        operation: "click",
        read: { mode: "posts", limit: 5 },
      });
      return command.expectedText ? this.waitNativePosts(command) : value;
    }
    if (command.operation === "waitForPosts") {
      this.#current = null;
      return this.waitNativePosts(command);
    }
    if (command.operation === "openObserved") {
      return this.navigateNativeTarget(command);
    }
    if (command.operation === "refreshPerson") {
      xURL(command.url);
      await this.#low.observe({ mode: "navigation" }).then((raw: any) => {
        this.#current = { raw };
      });
      const index = this.one((e: any) =>
        /^按钮 (重新加载|刷新)(?:,|$)/.test(e.label),
      );
      this.#current = null;
      return this.#low.act({
        index,
        operation: "click",
        read: { mode: "profile" },
      });
    }
    if (!this.#current) throw new Error("语义操作必须先observe");
    const submitting = ["submitPost", "submitReply"].includes(
      command.operation,
    );
    if (submitting && command.activation !== "keyboard")
      await this.dismissSubmitAutocomplete();
    const submitted = submitting ? this.submittedContext() : null;
    let index: any,
      operation = "click",
      value: any;
    if (command.operation === "follow")
      index = this.one((e: any) =>
        [
          `按钮 关注 @${command.handle}`,
          `按钮 回关 @${command.handle}`,
        ].includes(e.label),
      );
    else if (command.operation === "openReply") {
      if (this.#current.query?.targetId !== command.postId)
        throw new Error("回复目标不匹配");
      const target = this.#current.raw.posts?.filter(
        (p: any) => p.id === command.postId,
      );
      if (target?.length !== 1) throw new Error("回复主帖不唯一");
      const buttons = target[0].evidence.filter((e: any) =>
        /^按钮 .*回复/.test(e.label),
      );
      if (buttons.length !== 1) throw new Error("回复按钮不唯一");
      index = buttons[0].index;
    } else if (command.operation === "fillComposer") {
      index = this.one((e: any) =>
        /^(?:文本输入区(?:域)?|文本区域|文本栏) /.test(e.label),
      );
      operation = "fill";
      value = command.text;
    } else if (["submitPost", "submitReply"].includes(command.operation)) {
      index = this.one((e: any) =>
        new RegExp(
          command.operation === "submitReply"
            ? "^按钮 (回复|Reply)(?:,|$)"
            : "^按钮 (发帖|发布|Post)(?:,|$)",
          "i",
        ).test(e.label),
      );
    } else throw new Error("未封装的原生动作");
    const read: BoundaryRecord = {
      mode: command.operation === "follow" ? "profile" : "composer",
    };
    if (
      command.activation === "keyboard" &&
      ["submitPost", "submitReply"].includes(command.operation)
    ) {
      await (
        command.traceStage ?? ((_s: string, run: () => Promise<any>) => run())
      )("activate.native-keyboard", () => this.activateKeyboard(command));
      return this.waitSubmittedNative(submitted, command.traceStage);
    }
    if (["submitPost", "submitReply"].includes(command.operation))
      await command.beforeSubmit?.();
    this.#current = null;
    const activated = await (
      command.traceStage ?? ((_s: string, run: () => Promise<any>) => run())
    )(
      ["submitPost", "submitReply"].includes(command.operation)
        ? "activate.native-click"
        : command.operation,
      () => this.#low.act({ index, operation, value, read }),
    );
    return submitting
      ? this.waitSubmittedNative(submitted, command.traceStage)
      : activated;
  }
  private async waitNativePosts(command: any) {
    const deadline = Date.now() + 5000;
    let value: any;
    for (let attempt = 0; attempt < 20; attempt++) {
      value = await this.#low.observe({
        mode: "posts",
        limit: 5,
        ...(command.targetId ? { targetId: command.targetId } : {}),
      });
      if (
        value.alerts?.length ||
        (!value.needsStateCheck &&
          value.posts?.some(
            (post: any) =>
              !command.expectedText ||
              samePublishedText(
                post.body ?? post.text,
                command.expectedText,
                post.bodyWithLinkProtocols,
              ),
          )) ||
        Date.now() >= deadline
      )
        break;
    }
    return value;
  }
  private submittedContext() {
    const raw = readAX(this.#latestAX, { mode: "composer" });
    const editors = raw.evidence.filter((e: any) =>
      /^(?:文本输入区(?:域)?|文本区域|文本栏) /.test(e.label),
    );
    const own = readAX(this.#latestAX, { mode: "navigation" }).evidence.filter(
      (e: any) => /^link 个人资料, Value: x\.com\/\w+$/.test(e.label),
    );
    if (editors.length !== 1 || own.length !== 1)
      throw Error("native-submit-context-unconfirmed");
    return {
      text: valueOf(editors[0].label),
      actor: own[0].label,
      page: raw.page,
    };
  }
  private async dismissSubmitAutocomplete() {
    if (
      !/列表框/.test(this.#latestAX) ||
      !/文本 \(selected\) #/.test(this.#latestAX)
    )
      return;
    const before = this.submittedContext();
    await this.#app.pressKey("Escape");
    const raw = await this.#low.observe({ mode: "composer" });
    this.#current = { raw };
    const after = this.submittedContext();
    if (
      raw.needsStateCheck ||
      raw.alerts?.length ||
      before.text !== after.text ||
      before.actor !== after.actor ||
      before.page !== after.page
    )
      throw Error("native-autocomplete-context-changed");
  }
  private async waitSubmittedNative(submitted: any, trace?: any) {
    const run = async () => {
      const deadline = Date.now() + 10000;
      for (let attempt = 0; attempt < 20; attempt++) {
        const raw = readAX(this.#latestAX, { mode: "composer" });
        const editors = raw.evidence.filter((e: any) =>
          /^(?:文本输入区(?:域)?|文本区域|文本栏) /.test(e.label),
        );
        if (raw.alerts?.length)
          throw Object.assign(Error("native-submit-platform-alert"), {
            submissionDiagnostic: { alerts: raw.alerts, page: raw.page },
          });
        const own = readAX(this.#latestAX, {
          mode: "navigation",
        }).evidence.filter((e: any) =>
          /^link 个人资料, Value: x\.com\/\w+$/.test(e.label),
        );
        if (
          own.length !== 1 ||
          own[0].label !== submitted.actor ||
          xURL(raw.page).href !== xURL(submitted.page).href
        )
          throw Error("native-submitted-context-changed");
        if (
          !raw.needsStateCheck &&
          editors.length === 1 &&
          valueOf(editors[0].label)?.trim() === ""
        )
          return { ...raw, nativeSubmissionCleared: true };
        if (
          editors.length === 1 &&
          valueOf(editors[0].label) !== submitted.text
        )
          throw Error("native-submitted-editor-changed");
        if (Date.now() >= deadline) break;
        await this.#low.observe({ mode: "composer" });
      }
      throw Object.assign(Error("native-submitted-editor-clear-unconfirmed"), {
        submissionDiagnostic: {
          code: "submitted-editor-clear-unconfirmed",
          page: submitted.page,
          editorState: "retained",
        },
      });
    };
    return trace ? trace("editor-clear.native", run) : run();
  }
  private async activateKeyboard(command: any) {
    const editor = this.#current.raw.evidence.filter((e: any) =>
      /^(?:文本输入区(?:域)?|文本区域|文本栏) /.test(e.label),
    );
    const identity = () =>
      readAX(this.#latestAX, { mode: "navigation" }).evidence.filter((e: any) =>
        /^link 个人资料, Value: x\.com\/\w+$/.test(e.label),
      );
    const actor = identity();
    if (editor.length !== 1 || actor.length !== 1)
      throw Error("native-keyboard-context-unconfirmed");
    // Focus the observed button, never click then press Enter (double activation).
    // Escape without an autocomplete can open X's irreversible discard dialog.
    if (
      /列表框/.test(this.#latestAX) &&
      /文本 \(selected\) #/.test(this.#latestAX)
    )
      await this.#app.pressKey("Escape");
    for (let step = 0; step < 24; step++) {
      await this.#app.pressKey("Tab");
      const observed = await this.#low.observe({ mode: "composer" });
      this.#current = { raw: observed };
      const focused = this.#latestAX.match(
        /The focused UI element is (\d+) (.*)/,
      );
      const button = observed.evidence?.find(
        (e: any) =>
          e.index === Number(focused?.[1]) &&
          new RegExp(
            command.operation === "submitReply"
              ? "^按钮 (回复|Reply)(?:,|$)"
              : "^按钮 (发帖|发布|Post)(?:,|$)",
            "i",
          ).test(e.label),
      );
      const currentEditor = observed.evidence?.filter((e: any) =>
        /^(?:文本输入区(?:域)?|文本区域|文本栏) /.test(e.label),
      );
      const currentActor = identity();
      if (
        observed.needsStateCheck ||
        observed.alerts?.length ||
        currentEditor?.length !== 1 ||
        currentEditor[0].label !== editor[0].label ||
        currentActor.length !== 1 ||
        currentActor[0].label !== actor[0].label
      )
        throw Error("native-keyboard-composer-unconfirmed");
      if (button) {
        await command.beforeSubmit?.();
        this.#current = null;
        await this.#app.pressKey("Return");
        return this.#low.observe({ mode: "composer" });
      }
    }
    throw Error("native-submit-button-focus-unconfirmed");
  }
  public screenshot() {
    this.#current = null;
    return this.#low.screenshot();
  }
}
export function createNativeXBrowser(
  ...args: ConstructorParameters<typeof NativeXBrowser>
): any {
  return new NativeXBrowser(...args);
}
