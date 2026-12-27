import { SubmissionNetworkCapture } from "./submission-network-capture.js";
import { captureSubmissionUI } from "./submission-ui-capture.js";
import { xURL, sameHandle, sameText } from "./platform-rules.js";

import { valueOf } from "./browser-common.js";
import type { DOMDependencies } from "./browser-dom-dependencies.js";
export class DOMSubmission {
  #submitAX!: DOMDependencies["submitAX"];
  #session!: DOMDependencies["session"];
  #tab!: DOMDependencies["tab"];
  #observe!: DOMDependencies["observe"];
  #unique!: DOMDependencies["unique"];
  #locator!: DOMDependencies["locator"];
  #captureNetwork = false;
  #readDOM!: DOMDependencies["readDOM"];
  constructor(
    dependencies: Pick<
      DOMDependencies,
      | "submitAX"
      | "session"
      | "tab"
      | "observe"
      | "unique"
      | "locator"
      | "captureSubmissionNetwork"
      | "readDOM"
    >,
  ) {
    this.finishDOMAction = this.finishDOMAction.bind(this);
    const { submitAX, session, tab, observe, unique, locator } = dependencies;
    this.#captureNetwork = dependencies.captureSubmissionNetwork === true;
    this.#readDOM = dependencies.readDOM;
    this.#submitAX = submitAX;
    this.#session = session;
    this.#tab = tab;
    this.#observe = observe;
    this.#unique = unique;
    this.#locator = locator;
  }
  public async finishDOMAction(
    command: any,
    prepared: any,
    query: any,
    result: any,
  ) {
    const { loc, submittedEditor } = prepared;
    if (command.operation === "submitPost")
      this.#session.originalReceiptReload = undefined;
    const stage =
      command.traceStage ??
      ((_stage: string, run: () => Promise<any>) => run());
    const binding =
      command.operation === "openReply"
        ? {
            page: result.page,
            postId: command.postId,
            body: result.posts[0].body,
            author: result.posts[0].author,
            articleTitle: result.posts[0].articleTitle,
          }
        : null;
    let nativeSubmitIndex: any;
    if (
      this.#submitAX &&
      command.activation !== "keyboard" &&
      ["submitPost", "submitReply"].includes(command.operation)
    ) {
      const native = await this.#submitAX.observe({ mode: "composer" });
      const editors =
        native.evidence?.filter((e: any) =>
          /^(?:文本输入区(?:域)?|文本区域|文本栏) /.test(e.label),
        ) ?? [];
      const buttons =
        native.evidence?.filter((e: any) =>
          new RegExp(
            command.operation === "submitReply"
              ? "^按钮 (回复|Reply)(?:,|$)"
              : "^按钮 (发帖|发布|Post)(?:,|$)",
            "i",
          ).test(e.label),
        ) ?? [];
      if (
        native.needsStateCheck ||
        native.alerts?.length ||
        xURL(native.page).href !== xURL(result.page).href ||
        editors.length !== 1 ||
        valueOf(editors[0].label)?.trim() !== result.editorText.trim() ||
        buttons.length !== 1
      )
        throw new Error("原生提交缺同页、全文及唯一按钮证据");
      nativeSubmitIndex = buttons[0].index;
    }
    const network =
      this.#captureNetwork &&
      ["submitPost", "submitReply"].includes(command.operation)
        ? await SubmissionNetworkCapture.start(this.#tab)
        : undefined;
    const notCollected = {
      status: "not-collected",
      reason: "default-submit-does-not-query-browser-diagnostics",
    };
    try {
      if (["submitPost", "submitReply"].includes(command.operation))
        await command.beforeSubmit?.();
      if (command.operation === "submitReply")
        await stage("reply-submit-context", () =>
          this.validateReplyContext(command, result),
        );
      this.#session.current = null;
      const activationStartedAt = Date.now();
      if (nativeSubmitIndex !== undefined)
        await stage("activate.native-click", () =>
          this.#submitAX.act({
            index: nativeSubmitIndex,
            operation: "click",
            read: { mode: "composer" },
          }),
        );
      else if (command.activation === "keyboard")
        await stage("activate.dom-keyboard", () => loc.press("Enter"));
      else await stage("activate.dom-click", () => loc.click());
      if (binding) await this.prepareReplyComposer(binding);
      // Inline replies keep the editor mounted. Wait for this submitted text to clear before
      // receipt navigation/reload can interrupt the actual submission request.
      if (submittedEditor)
        await stage("editor-clear", () =>
          this.waitSubmittedEditor(
            submittedEditor,
            result,
            activationStartedAt,
          ),
        );
      if (
        command.operation === "submitPost" &&
        submittedEditor &&
        result.editorText &&
        result.accountHandle
      )
        this.#session.originalReceiptReload = {
          text: result.editorText,
          accountHandle: result.accountHandle,
        };
      // Editor clearing and the caller's fresh public receipt own completion.
      // X background traffic is unrelated to acceptance; networkidle adds no proof.
      const transport = network ? await network.stop() : notCollected;
      const ui =
        command.operation === "submitPost" && submittedEditor
          ? await stage("submission-ui-witness", () =>
              captureSubmissionUI(this.#tab, this.#readDOM, result),
            )
          : undefined;
      return { submissionDiagnostic: { transport, ...(ui ? { ui } : {}) } };
    } catch (error: any) {
      const transport = network
        ? await network.stop()
        : (error.submissionDiagnostic?.transport ?? notCollected);
      error.submissionDiagnostic = {
        ...(error.submissionDiagnostic ?? {}),
        transport,
      };
      throw error;
    }
  }
  private async prepareReplyComposer(binding: any) {
    this.#session.replyBinding = binding;
    if (xURL(await this.#tab.url()).pathname === "/compose/post")
      await this.#tab.playwright
        .getByText(new RegExp(`^回复 @${binding.author}(?:$|[\\s,，、])`, "i"))
        .waitFor({ state: "visible", timeoutMs: 5000 });
    let composer = await this.#observe({ view: "composer" });
    if (
      composer.missing?.some((code: string) =>
        [
          "composer-scope-not-unique",
          "composer-submit-scope-not-found",
        ].includes(code),
      )
    )
      throw Error(composer.missing[0]);
    if (
      !composer.replyToId ||
      composer.needsStateCheck ||
      composer.editorText == null
    ) {
      await this.#locator("textbox", /^(帖子文本|Post text)$/i).waitFor({
        state: "visible",
        timeoutMs: 5000,
      });
      composer = await this.#observe({ view: "composer" });
    }
    const parentPreviews = (composer.replyQuotes ?? []).filter((text: string) =>
      matchesExpansionPreview(text, binding.body),
    );
    const quote = parentPreviews.length === 1 ? parentPreviews[0] : null;
    if (
      !composer.replyToId &&
      !composer.needsStateCheck &&
      !composer.alerts?.length &&
      composer.editorText?.trim() === "" &&
      composer.replyContexts?.length === 1 &&
      composer.replyContexts[0].includes(`回复 @${binding.author}`) &&
      /显示更多|Show more/.test(composer.replyContexts[0]) &&
      quote != null
    ) {
      // Expand the observed quote; the unchanged full-context binding gate must still pass.
      const dialog = await this.#unique(
        this.#locator("dialog").filter({ visible: true }),
      );
      const more = await this.#unique(
        dialog.getByRole("button", { name: /^(显示更多|Show more)$/i }),
      );
      this.#session.current = null;
      await more.click();
      await this.#observe({ view: "composer" });
    }
  }
  private async validateReplyContext(command: any, submitted: any) {
    const current = await this.#observe({ view: "composer" });
    const targetId = command.replyToId ?? submitted.replyToId;
    if (
      !targetId ||
      submitted.replyToId !== targetId ||
      current.replyToId !== targetId ||
      current.needsStateCheck ||
      current.alerts?.length ||
      current.editors?.length !== 1 ||
      !sameText(current.editorText, submitted.editorText) ||
      !current.accountHandle ||
      !sameHandle(current.accountHandle, submitted.accountHandle) ||
      xURL(current.page).href !== xURL(submitted.page).href ||
      current.buttons?.filter(
        (b: any) => /^(回复|Reply)$/i.test(b.label) && !b.disabled,
      ).length !== 1 ||
      current.buttons?.some((b: any) => /^(发帖|发布|Post)$/i.test(b.label))
    )
      throw Error("reply-submit-context-unconfirmed");
    return {
      page: current.page,
      accountHandle: current.accountHandle,
      replyToId: current.replyToId,
    };
  }
  private async waitSubmittedEditor(
    editor: any,
    submitted: any,
    activationStartedAt: number,
  ): Promise<void> {
    const deadline = Date.now() + 10000;
    for (let attempt = 0; attempt < 4; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw Error("submitted-editor-clear-timeout");
      try {
        await editor.waitFor({ state: "hidden", timeoutMs: remaining });
        return;
      } catch (error: any) {
        if (!/timed out|timeout|deadline exceeded/i.test(error.message))
          throw error;
        // Capture this original page before receipt recovery can navigate away.
        const current = await this.#observe({ view: "composer" });
        error.submissionDiagnostic = {
          code: "submitted-editor-clear-unconfirmed",
          page: current.page,
          accountHandle: current.accountHandle,
          alerts: current.alerts ?? [],
          needsStateCheck: current.needsStateCheck === true,
          editorState:
            typeof current.editorText !== "string"
              ? "missing"
              : current.editorText.trim() === ""
                ? "empty"
                : sameText(current.editorText, submitted.editorText)
                  ? "retained"
                  : "changed",
        };
        const contextChanged =
          current.needsStateCheck ||
          current.alerts?.length ||
          !current.accountHandle ||
          !submitted.accountHandle ||
          !sameHandle(current.accountHandle, submitted.accountHandle) ||
          xURL(current.page).href !== xURL(submitted.page).href ||
          (typeof current.editorText === "string" &&
            current.editorText.trim() &&
            (!sameText(current.editorText, submitted.editorText) ||
              current.replyToId !== submitted.replyToId));
        // Clearing is only a readiness signal. The caller still verifies exact public content/parent.
        if (
          !contextChanged &&
          typeof current.editorText === "string" &&
          current.editorText.trim() === "" &&
          current.editors?.length === 1 &&
          current.replyToId === submitted.replyToId
        )
          return;
        // The original editor snapshot is the diagnostic. Never query a second
        // browser channel here; missing HTTP evidence does not authorize resend.
        if (contextChanged) throw error;
        if (attempt === 3 || Date.now() >= deadline) throw error;
      }
    }
  }
}
export function createDOMSubmission(
  ...args: ConstructorParameters<typeof DOMSubmission>
) {
  return new DOMSubmission(...args).finishDOMAction;
}

// This selects one read-only expansion; full context still authorizes every write.
function matchesExpansionPreview(preview: string, source: string): boolean {
  if (typeof source !== "string" || preview.length < 30) return false;
  if (source.startsWith(preview.slice(0, 80))) return true;
  const prefix = preview
    .replace(
      /\s+(?:https?:\/\/)?(?:x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/(?:sta…|stat…|status\/(?:\d+|…))$/u,
      "",
    )
    .trimEnd();
  return prefix !== preview && prefix.length >= 60 && source.startsWith(prefix);
}
