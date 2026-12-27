import { readArticleReplyWindow } from "./article-reply-receipt.js";
import type { PlatformDependencies } from "./platform-dependencies.js";
import { publicationTime } from "./publication-time.js";
import { hasCollapsedOriginalPrefix } from "./original-receipt-prefix.js";
import {
  xURL,
  sameHandle,
  sameText,
  samePublishedText,
  matchesReviewedAssets,
} from "./platform-rules.js";
export class PlatformWriting {
  #observed!: PlatformDependencies["observed"];
  #browser!: PlatformDependencies["browser"];
  #followStage!: PlatformDependencies["followStage"];
  #readPerson!: PlatformDependencies["readPerson"];
  #open!: PlatformDependencies["open"];
  #clock!: PlatformDependencies["clock"];
  #readPost!: PlatformDependencies["readPost"];
  #readPostComments!: PlatformDependencies["readPostComments"];
  #followPostClick?: { actionId: string; capturedAt: number; value: any };
  compose!: (action: any) => Promise<any>;
  findSubmission!: (
    action: any,
    context?: { phase?: "baseline" },
  ) => Promise<any>;
  submitFollow!: (action: any) => Promise<any>;
  submitPost!: (action: any) => Promise<any>;
  submitReply!: (action: any) => Promise<any>;
  constructor(
    dependencies: Pick<
      PlatformDependencies,
      | "observed"
      | "browser"
      | "followStage"
      | "readPerson"
      | "open"
      | "clock"
      | "readPost"
      | "readPostComments"
    >,
  ) {
    const {
      observed,
      browser,
      followStage,
      readPerson,
      open,
      clock,
      readPost,
      readPostComments,
    } = dependencies;
    this.#observed = observed;
    this.#browser = browser;
    this.#followStage = followStage;
    this.#readPerson = readPerson;
    this.#open = open;
    this.#clock = clock;
    this.#readPost = readPost;
    this.#readPostComments = readPostComments;
    this.compose = this.handleCompose.bind(this);
    this.findSubmission = this.handleFindSubmission.bind(this);
    this.submitFollow = this.handleSubmitFollow.bind(this);
    this.submitPost = this.handleSubmitPost.bind(this);
    this.submitReply = this.handleSubmitReply.bind(this);
  }
  private async handleCompose(action: any): Promise<any> {
    const stage =
      action.traceStage ?? ((_stage: string, run: () => Promise<any>) => run());
    let value = await stage("composer-read", () =>
      this.#observed({ view: "composer" }),
    );
    if (
      value.needsStateCheck ||
      value.alerts?.length ||
      typeof value.editorText !== "string" ||
      value.editorText.trim() !== "" ||
      (action.kind === "reply" && value.replyToId !== action.postId) ||
      (action.quoteTarget && value.quoteSourceId !== action.quoteTarget.postId)
    )
      throw new Error("编辑器不为空或回复上下文未绑定");
    if (action.assets?.length)
      await stage("composer-attach-media", () =>
        this.#browser.act({
          operation: "attachAssets",
          assets: action.assets,
        }),
      );
    await stage("composer-fill", () =>
      this.#browser.act({ operation: "fillComposer", text: action.text }),
    );
    value = await stage("composer-validate", () =>
      this.#observed({ view: "composer" }),
    );
    const editorMatches =
      value.editorTextRepresentation === "native-ax-lines"
        ? sameText(
            value.editorText?.replace(/\n{2,}/g, "\n"),
            action.text.replace(/\n{2,}/g, "\n"),
          )
        : sameText(value.editorText, action.text);
    if (
      !editorMatches ||
      value.needsStateCheck ||
      value.alerts?.length ||
      (action.kind === "reply" && value.replyToId !== action.postId) ||
      (action.quoteTarget &&
        value.quoteSourceId !== action.quoteTarget.postId) ||
      (action.accountHandle &&
        !sameHandle(value.accountHandle, action.accountHandle))
    )
      throw new Error(
        `提交前账号/正文/目标未核实 ${JSON.stringify({ textMatches: editorMatches, needsStateCheck: value.needsStateCheck, alerts: value.alerts, accountHandle: value.accountHandle, replyToId: value.replyToId })}`,
      );
    return this.#browser.act({
      operation: action.kind === "reply" ? "submitReply" : "submitPost",
      beforeSubmit: action.beforeSubmit,
      ...(action.kind === "reply" ? { replyToId: action.postId } : {}),
      ...(action.traceStage ? { traceStage: action.traceStage } : {}),
      ...(action.activation ? { activation: action.activation } : {}),
    });
  }
  private async followVerificationStart(action: any) {
    const recent = this.#followPostClick;
    this.#followPostClick = undefined;
    const elapsed = recent ? this.#clock() - recent.capturedAt : Infinity;
    const sameAction = recent?.actionId === action.id;
    const fresh = sameAction && elapsed >= 0 && elapsed <= 5000;
    let matchesTarget = false;
    if (fresh && recent?.value?.page) {
      try {
        matchesTarget =
          xURL(recent.value.page).pathname.toLowerCase() ===
            `/${action.handle}`.toLowerCase() &&
          sameHandle(recent.value.handle, action.handle) &&
          (!action.accountHandle ||
            sameHandle(recent.value.accountHandle, action.accountHandle));
      } catch {
        /* Invalid or missing page requires a fresh read. */
      }
    }
    const value =
      fresh && matchesTarget && !recent?.value?.needsStateCheck
        ? recent!.value
        : await this.#followStage(action, "verify-read", () =>
            this.#readPerson(action),
          );
    return {
      value,
      previousAlerts: sameAction ? (recent?.value?.alerts ?? []) : [],
    };
  }
  private async handleFindSubmission(
    action: any,
    context: { phase?: "baseline" } = {},
  ): Promise<any> {
    if (action.kind === "follow") {
      const start = await this.followVerificationStart(action);
      let value = start.value;
      const verificationAlerts = [
        ...new Set([...start.previousAlerts, ...(value.alerts ?? [])]),
      ];
      if (!value.needsStateCheck) {
        const absent = this.#browser.capabilities?.("refreshPerson") ?? [
          "refreshPerson",
        ];
        if (absent.length)
          return {
            ...value,
            alerts: verificationAlerts,
            verified: false,
            missing: absent,
            needsStateCheck: true,
          };
        await this.#followStage(action, "verify-refresh", () =>
          this.#browser.act({
            operation: "refreshPerson",
            handle: action.handle,
            url: action.url,
            evidenceRef: action.evidenceRef,
          }),
        );
        value = await this.#followStage(action, "verify-after-refresh", () =>
          this.#readPerson(action),
        );
      }
      value = {
        ...value,
        alerts: [...new Set([...verificationAlerts, ...(value.alerts ?? [])])],
      };
      return {
        ...value,
        verified:
          !value.needsStateCheck &&
          !value.alerts?.length &&
          value.relationship === "following" &&
          (!action.accountHandle ||
            sameHandle(value.accountHandle, action.accountHandle)),
        publicId: null,
      };
    }
    // A bounded window cannot prove absence. Reply receipts use the observed target conversation.
    const observedReceipt =
      ["reply", "original"].includes(action.kind) &&
      action.observedPublicURL &&
      action.observedPublicEvidenceRef;
    const receiptPath = this.observedReceiptPath(action, observedReceipt);
    const receiptTarget = observedReceipt
      ? {
          url: action.observedPublicURL,
          evidenceRef: action.observedPublicEvidenceRef,
        }
      : action.kind === "reply" && action.url && action.evidenceRef
        ? { url: action.url, evidenceRef: action.evidenceRef }
        : { url: action.accountURL, evidenceRef: action.accountEvidenceRef };
    const matchesContent = (post: any) => this.matchesContent(post, action);
    let value = await this.readReceiptWindow(
      action,
      receiptPath,
      receiptTarget,
      matchesContent,
      observedReceipt,
    );
    if (context.phase !== "baseline")
      value = await this.readOriginalCandidate(action, value);
    if (context.phase !== "baseline")
      value = await readArticleReplyWindow(
        action,
        value,
        this.#readPostComments,
        matchesContent,
      );
    let receiptCandidate = this.replyReceiptCandidate(
      action,
      value,
      matchesContent,
    );
    if (action.kind === "reply")
      value = await this.readReplyCandidate(action, value, matchesContent);
    if (
      action.kind === "reply" &&
      value.replyParentRootId !== action.postId &&
      !this.hasReplyParentProof(value, action) &&
      value.replyParentRootAttempted !== true
    )
      value = await this.readReplyParentRoot(action, value, matchesContent);
    const observedOriginal =
      action.kind === "original" &&
      !value.needsStateCheck &&
      !value.alerts?.length &&
      (value.posts ?? []).filter(matchesContent).length === 1;
    const observedReply = this.isObservedReplyReceipt(
      action,
      value,
      matchesContent,
    );
    if (
      context.phase !== "baseline" &&
      !observedOriginal &&
      !observedReply &&
      !(action.kind === "original" && observedReceipt) &&
      !value.needsStateCheck &&
      !value.alerts?.length &&
      !(this.#browser.capabilities?.("refreshPosts") ?? ["refreshPosts"]).length
    ) {
      await this.#browser.act({
        operation: "refreshPosts",
        ...(action.kind === "original" ? { expectedText: action.text } : {}),
        url: receiptTarget.url,
        evidenceRef: receiptTarget.evidenceRef,
      });
      value = await this.#open(
        receiptTarget,
        this.receiptQuery(action, observedReceipt, receiptPath),
      );
      if (action.kind === "original")
        value = await this.readOriginalCandidate(action, value);
      if (action.kind === "reply")
        value = await this.readReplyCandidate(action, value, matchesContent);
    }
    let matches = (value.posts ?? []).filter(matchesContent);
    receiptCandidate ??= this.replyReceiptCandidate(
      action,
      value,
      matchesContent,
    );
    if (action.quoteTarget && matches.length === 1) {
      value = await this.readQuotedReceipt(value, action, matches[0]);
      matches = (value.posts ?? [])
        .filter(matchesContent)
        .filter((p: any) => this.matchesQuote(p, action));
    }
    if (action.kind === "reply")
      matches = matches.filter(
        (post: any) =>
          post.replyToId === action.postId ||
          this.hasReplyParentProof(value, action),
      );
    return {
      ...value,
      verified:
        !value.needsStateCheck && !value.alerts?.length && matches.length === 1,
      ...(receiptCandidate ? { receiptCandidate } : {}),
      publicId: matches.length === 1 ? matches[0].id : null,
      missing:
        matches.length === 1 ? [] : ["unique-public-submission-unconfirmed"],
    };
  }
  private async readReceiptWindow(
    action: any,
    path: string[],
    target: any,
    matches: (post: any) => boolean,
    observed: any,
  ) {
    return (
      (await this.readVisibleOriginalReceipt(action, path, target, matches)) ??
      (await this.#open(target, this.receiptQuery(action, observed, path)))
    );
  }
  private receiptQuery(
    action: any,
    observedReceipt: any,
    receiptPath: string[],
  ) {
    return {
      view: "posts",
      limit: 5,
      ...(action.kind === "original" && !observedReceipt
        ? { identityRoute: true }
        : {}),
      ...(action.kind === "original" && observedReceipt
        ? { preferObservedLink: true, targetId: receiptPath[3] }
        : action.kind === "reply" && observedReceipt
          ? { preferClientNavigation: true, targetId: receiptPath[3] }
          : {}),
    };
  }
  private async readOriginalCandidate(action: any, value: any) {
    if (
      action.kind !== "original" ||
      value.needsStateCheck ||
      value.alerts?.length
    )
      return value;
    const candidates = (value.posts ?? []).filter(
      (p: any) =>
        sameHandle(p.author, action.accountHandle) &&
        ((samePublishedText(p.body, action.text, p.bodyWithLinkProtocols) &&
          !p.needsExpansion) ||
          (value.fresh === true &&
            sameHandle(value.accountHandle, action.accountHandle) &&
            Number.isFinite(Date.parse(value.observedAt)) &&
            hasCollapsedOriginalPrefix(action, p))) &&
        /^\d+$/.test(p.id ?? "") &&
        !(action.beforeIds ?? []).includes(p.id),
    );
    if (
      candidates.length !== 1 ||
      (!candidates[0].needsExpansion &&
        Number.isFinite(publicationTime(candidates[0])))
    )
      return value;
    const post = candidates[0];
    try {
      if (
        !post.primary ||
        xURL(new URL(post.primary, value.page).href).pathname.toLowerCase() !==
          `/${action.accountHandle}/status/${post.id}`.toLowerCase()
      )
        return value;
    } catch {
      return value;
    }
    // A relative timeline label is insufficient; open only its unique observed permalink.
    const detail = await this.#readPost({
      postId: post.id,
      url: new URL(post.primary, value.page).href,
      evidenceRef: {
        page: value.page,
        publicId: post.id,
        observedAt: value.observedAt,
      },
      ...(post.needsExpansion
        ? { expand: true, resolveQuote: Boolean(action.quoteTarget) }
        : {}),
    });
    if (post.needsExpansion) {
      let route = false;
      try {
        route =
          xURL(detail.page).href.toLowerCase() ===
          new URL(post.primary, value.page).href.toLowerCase();
      } catch {}
      if (
        !route ||
        detail.fresh !== true ||
        !sameHandle(detail.accountHandle, action.accountHandle) ||
        detail.needsStateCheck ||
        detail.alerts?.length ||
        !Number.isFinite(Date.parse(detail.observedAt)) ||
        Date.parse(detail.observedAt) < Date.parse(value.observedAt)
      )
        return value;
      return {
        ...detail,
        posts: (detail.posts ?? []).filter((p: any) => p.id === post.id),
      };
    }
    return detail;
  }
  private replyReceiptCandidate(
    action: any,
    value: any,
    matchesContent: (post: any) => boolean,
  ) {
    const matches = (value.posts ?? []).filter(matchesContent);
    return action.kind === "reply" &&
      matches.length === 1 &&
      !value.needsStateCheck &&
      !value.alerts?.length &&
      matches[0].primary
      ? { url: new URL(matches[0].primary, value.page).href, id: matches[0].id }
      : undefined;
  }
  private isObservedReplyReceipt(
    action: any,
    value: any,
    matchesContent: (post: any) => boolean,
  ): boolean {
    const matches = (value.posts ?? []).filter(matchesContent);
    return !!(
      action.kind === "reply" &&
      sameHandle(value.accountHandle, action.accountHandle) &&
      !value.needsStateCheck &&
      !value.alerts?.length &&
      matches.length === 1 &&
      value.page?.toLowerCase() ===
        `https://x.com/${action.accountHandle}/status/${matches[0].id}`.toLowerCase()
    );
  }
  private hasReplyParentProof(value: any, action: any): boolean {
    if (value.replyParentRootId !== action.postId) return false;
    if (typeof value.replyParentEvidenceRef === "string") return true;
    const proof = value.replyParentEvidence;
    const candidates = (value.posts ?? []).filter((post: any) =>
      this.matchesContent(post, action),
    );
    return Boolean(
      candidates.length === 1 &&
      candidates[0].id === proof?.child?.id &&
      proof?.binding === "observed-root-thread-membership" &&
      this.rootReplyProof(proof, action, proof.child?.id),
    );
  }
  private rootReplyProof(replies: any, action: any, childId: string): any {
    if (
      replies?.needsStateCheck ||
      replies?.alerts?.length ||
      replies?.page !== action.url ||
      replies?.paginationBoundary?.rootId !== action.postId ||
      !replies?.windows?.length ||
      replies.windows.some(
        (window: any) =>
          window.fresh !== true ||
          window.needsStateCheck ||
          window.alerts?.length ||
          window.page !== action.url ||
          !sameHandle(window.accountHandle, action.accountHandle),
      )
    )
      return undefined;
    for (const window of replies.windows) {
      const parents = (window.posts ?? []).filter(
        (post: any) => post.id === action.postId,
      );
      const children = (window.posts ?? []).filter(
        (post: any) => post.id === childId && this.matchesContent(post, action),
      );
      const parent = parents[0],
        child = children[0];
      if (
        window.threadRootPresent &&
        window.threadConfirmed &&
        window.threadIds?.includes(action.postId) &&
        window.threadIds?.includes(childId) &&
        parents.length === 1 &&
        children.length === 1 &&
        sameHandle(parent.author, xURL(action.url).pathname.split("/")[1]) &&
        parent.body &&
        !parent.needsExpansion &&
        Number.isFinite(publicationTime(parent)) &&
        (child.replyToId === action.postId ||
          (child.replyToId == null &&
            window.posts.indexOf(child) === window.posts.indexOf(parent) + 1))
      ) {
        const witness = { ...window, posts: [parent, child] };
        return {
          binding: "observed-root-thread-membership",
          page: replies.page,
          paginationBoundary: replies.paginationBoundary,
          windows: [witness],
          parent,
          child,
        };
      }
    }
    return undefined;
  }
  private async readReplyParentRoot(
    action: any,
    value: any,
    matchesContent: (post: any) => boolean,
  ) {
    const matches = (value.posts ?? []).filter(matchesContent);
    if (
      value.needsStateCheck ||
      value.alerts?.length ||
      !value.fresh ||
      !sameHandle(value.accountHandle, action.accountHandle) ||
      matches.length !== 1 ||
      !matches[0].primary ||
      matches[0].replyToId != null
    )
      return value;
    let exactReceipt = false;
    try {
      const child = xURL(new URL(matches[0].primary, value.page).href);
      exactReceipt =
        child.pathname.toLowerCase() ===
          `/${action.accountHandle}/status/${matches[0].id}`.toLowerCase() &&
        xURL(value.page).href.toLowerCase() === child.href.toLowerCase();
    } catch {
      /* An unconfirmed child route cannot be bound to the parent thread. */
    }
    if (!exactReceipt || typeof this.#readPostComments !== "function")
      return value;
    const parentReplies = await this.#readPostComments({
      target: {
        postId: action.postId,
        url: action.url,
        evidenceRef: action.evidenceRef,
      },
      maxPages: 3,
      timeBudgetMs: 30000,
      processedIds: [],
    });
    const rootProof = this.rootReplyProof(parentReplies, action, matches[0].id);
    if (
      rootProof ||
      (parentReplies.status === "observed" &&
        parentReplies.fresh === true &&
        parentReplies.paginationBoundary?.rootId === action.postId &&
        parentReplies.ids?.includes(matches[0].id) &&
        typeof parentReplies.evidenceRef === "string" &&
        !parentReplies.alerts?.length)
    )
      return {
        ...value,
        evidenceRef: parentReplies.evidenceRef,
        replyParentRootAttempted: true,
        replyReceiptEvidenceRef: value.evidenceRef,
        replyParentRootId: action.postId,
        replyParentEvidenceRef: parentReplies.evidenceRef,
        ...(rootProof ? { replyParentEvidence: rootProof } : {}),
      };
    return { ...value, replyParentRootAttempted: true };
  }
  private async readReplyCandidate(
    action: any,
    value: any,
    matchesContent: (post: any) => boolean,
  ): Promise<any> {
    const matches = (value.posts ?? []).filter(matchesContent);
    if (
      value.needsStateCheck ||
      value.alerts?.length ||
      matches.length !== 1 ||
      !matches[0].primary
    )
      return value;
    const candidate = matches[0];
    const url = xURL(new URL(candidate.primary, xURL(value.page).origin).href);
    if (
      url.pathname.toLowerCase() !==
      `/${action.accountHandle}/status/${candidate.id}`.toLowerCase()
    )
      return value;
    return this.readCandidateDetail(
      value,
      url.href,
      candidate,
      action,
      matchesContent,
    );
  }
  private observedReceiptPath(action: any, observedReceipt: any): string[] {
    const receiptPath = observedReceipt
      ? xURL(action.observedPublicURL).pathname.split("/")
      : [];
    if (
      observedReceipt &&
      (receiptPath.length !== 4 ||
        !sameHandle(receiptPath[1], action.accountHandle) ||
        receiptPath[2] !== "status" ||
        !/^[0-9]+$/.test(receiptPath[3]))
    )
      throw new Error("已观察回复回执须属于原账号");
    return receiptPath;
  }
  private async readVisibleOriginalReceipt(
    action: any,
    receiptPath: string[],
    receiptTarget: any,
    matchesContent: (post: any) => boolean,
  ) {
    const observedReceipt =
      action.observedPublicURL && action.observedPublicEvidenceRef;
    const currentReceipt =
      action.kind === "original" && observedReceipt
        ? await this.#observed({
            view: "posts",
            targetId: receiptPath[3],
            limit: 5,
          })
        : null;
    const currentPath = currentReceipt?.page
      ? xURL(currentReceipt.page).pathname.toLowerCase()
      : "";
    const reusableReceipt =
      currentReceipt &&
      !currentReceipt.needsStateCheck &&
      !currentReceipt.alerts?.length &&
      sameHandle(currentReceipt.accountHandle, action.accountHandle) &&
      [
        xURL(action.accountURL).pathname.toLowerCase(),
        xURL(receiptTarget.url).pathname.toLowerCase(),
      ].includes(currentPath) &&
      currentReceipt.posts?.some(
        (p: any) => p.id === receiptPath[3] && matchesContent(p),
      );
    return reusableReceipt ? currentReceipt : null;
  }
  private async readCandidateDetail(
    value: any,
    url: string,
    candidate: any,
    action: any,
    matchesContent: (post: any) => boolean,
  ): Promise<any> {
    try {
      const opened = await this.#open(
        {
          url,
          evidenceRef: {
            page: value.page,
            observedAt: value.observedAt,
            publicId: candidate.id,
            primary: candidate.primary,
          },
        },
        {
          view: "posts",
          targetId: candidate.id,
          replyTargetId: action.postId,
          preferClientNavigation: true,
        },
      );
      return await this.readLoadedReplyReceipt(
        opened,
        candidate.id,
        action,
        matchesContent,
      );
    } catch (error: unknown) {
      // Preserve the fresh observed link for the root API’s existing read-only recovery.
      // Missing parent evidence still fails the exact-parent gate below.
      if (
        !/Timed out waiting for URL/.test(
          error instanceof Error ? error.message : String(error),
        )
      )
        throw error;
    }
    return value;
  }
  private matchesQuote(post: any, action: any) {
    return (
      post.quoteSource?.parentId === post.id &&
      post.quoteSource?.id === action.quoteTarget.postId
    );
  }
  private matchesContent(post: any, action: any) {
    return (
      (action.kind !== "original" ||
        (post.replyToId == null &&
          (action.quoteTarget ||
            (!post.quoteSource && !post.quoteCards?.length)))) &&
      sameHandle(post.author, action.accountHandle) &&
      samePublishedText(post.body, action.text, post.bodyWithLinkProtocols) &&
      /^\d+$/.test(post.id ?? "") &&
      matchesReviewedAssets(post, action.assets) &&
      !(action.beforeIds ?? []).includes(post.id) &&
      Number.isFinite(publicationTime(post)) &&
      publicationTime(post) >= Date.parse(action.intentAt) &&
      publicationTime(post) <= this.#clock() + 5000 &&
      !post.needsExpansion
    );
  }
  private async readQuotedReceipt(value: any, action: any, candidate: any) {
    const card =
      candidate.quoteCards?.length === 1 ? candidate.quoteCards[0] : null;
    const expected = xURL(action.quoteTarget.url);
    const identities = new Map<string, string>();
    for (const link of card?.links ?? []) {
      try {
        const url = xURL(new URL(link, value.page).href);
        const m = url.pathname.match(
          /^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)(?:\/photo\/\d+)?$/,
        );
        if (m) identities.set(m[2], `https://x.com/${m[1]}/status/${m[2]}`);
      } catch {
        /* Non-X links do not identify the quote card. */
      }
    }
    const observedURL = identities.get(action.quoteTarget.postId);
    if (
      action.kind === "original" &&
      card &&
      identities.size === 1 &&
      observedURL &&
      observedURL.toLowerCase() === expected.href.toLowerCase() &&
      sameHandle(card.author, expected.pathname.split("/")[1]) &&
      Number.isFinite(Date.parse(card.datetime))
    ) {
      candidate.quoteSource = {
        id: action.quoteTarget.postId,
        url: observedURL,
        author: card.author,
        datetime: card.datetime,
        parentId: candidate.id,
        cardText: card.text,
        binding: "observed-card-permalink",
        bodyComplete: false,
      };
      return value;
    }
    return this.#readPost({
      postId: candidate.id,
      url: new URL(candidate.primary, value.page).href,
      evidenceRef: { page: value.page, observedAt: value.observedAt },
      resolveQuote: true,
      preferClientNavigation: action.kind === "original",
    });
  }
  private async readLoadedReplyReceipt(
    value: any,
    targetId: string,
    action: any,
    matchesContent: (post: any) => boolean,
  ): Promise<any> {
    const candidates = (value.posts ?? []).filter(matchesContent);
    if (
      value.needsStateCheck ||
      value.alerts?.length ||
      candidates.length !== 1 ||
      candidates[0].id !== targetId ||
      candidates[0].replyToId != null
    )
      return value;
    // Prefer an explicit parent link from the exact reply's loaded thread.
    const detail = await this.#readPost({
      postId: targetId,
      url: value.page,
      evidenceRef: {
        page: value.page,
        observedAt: value.observedAt,
        publicId: targetId,
      },
      expand: true,
      ancestorHandle: xURL(action.url).pathname.split("/")[1],
      includeContext: true,
      includeThread: true,
    });
    const detailMatches = (detail.posts ?? []).filter(matchesContent);
    const detailCandidate = detailMatches.find(
      (post: any) => post.id === targetId,
    );
    if (
      detail.fresh === true &&
      !detail.needsStateCheck &&
      !detail.alerts?.length &&
      detailMatches.length === 1 &&
      detailCandidate?.replyToId === action.postId
    )
      return detail;
    if (typeof this.#readPostComments !== "function") return detail;
    if (
      detail.fresh !== true ||
      detail.needsStateCheck ||
      detail.alerts?.length ||
      detailMatches.length !== 1 ||
      !detailCandidate ||
      detailCandidate.replyToId != null
    )
      return detail;

    // Some X detail pages hide the parent. Confirm the same child in the original root's
    // bounded DOM-scoped replies list; never infer the parent from the prepared action alone.
    const parentReplies = await this.#readPostComments({
      target: {
        postId: action.postId,
        url: action.url,
        evidenceRef: action.evidenceRef,
      },
      maxPages: 3,
      timeBudgetMs: 30000,
      processedIds: [],
    });
    const rootProof = this.rootReplyProof(parentReplies, action, targetId);
    if (
      rootProof ||
      (parentReplies.status === "observed" &&
        parentReplies.fresh === true &&
        parentReplies.paginationBoundary?.rootId === action.postId &&
        parentReplies.ids?.includes(targetId) &&
        typeof parentReplies.evidenceRef === "string" &&
        !parentReplies.alerts?.length)
    )
      return {
        ...value,
        evidenceRef: parentReplies.evidenceRef,
        replyParentRootAttempted: true,
        replyReceiptEvidenceRef: value.evidenceRef,
        replyParentRootId: action.postId,
        replyParentEvidenceRef: parentReplies.evidenceRef,
        ...(rootProof ? { replyParentEvidence: rootProof } : {}),
      };
    return { ...detail, replyParentRootAttempted: true };
  }
  private async handleSubmitFollow(action: any): Promise<any> {
    this.#followPostClick = undefined;
    const value = await this.#followStage(action, "submit-preflight-read", () =>
      this.#readPerson(action),
    );
    if (
      value.needsStateCheck ||
      value.alerts?.length ||
      !["not-following", "follows-you"].includes(value.relationship) ||
      (action.accountHandle &&
        !sameHandle(value.accountHandle, action.accountHandle))
    )
      throw new Error("fresh账号/人物关系不允许关注");
    await this.#followStage(action, "submit-guard", () =>
      action.beforeSubmit?.(),
    );
    // A returned click is not a receipt from X; durable success still requires fresh verification.
    const clicked = await this.#followStage(action, "click", () =>
      this.#browser.act({ operation: "follow", handle: action.handle }),
    );
    try {
      const value = await this.#followStage(
        action,
        "click-ui-observation",
        () => this.#observed({ view: "person", handle: action.handle }),
      );
      if (typeof action.id === "string" && action.id)
        this.#followPostClick = {
          actionId: action.id,
          capturedAt: this.#clock(),
          value,
        };
    } catch {
      /* The click may have committed; retain diagnostic failure and use the original fresh receipt path. */
    }
    return clicked;
  }
  private async handleSubmitPost(action: any): Promise<any> {
    if (action.quoteTarget) {
      const source = await this.#readPost(action.quoteTarget);
      if (
        source.needsStateCheck ||
        source.alerts?.length ||
        source.posts?.length !== 1 ||
        source.posts[0].id !== action.quoteTarget.postId
      )
        throw Error("quote-source-unconfirmed");
      await this.#browser.act({
        operation: "openQuoteComposer",
        postId: action.quoteTarget.postId,
      });
    } else {
      await this.#open(
        { url: action.composeURL, evidenceRef: action.composeEvidenceRef },
        { view: "composer" },
      );
    }
    return this.handleCompose(action);
  }
  private async handleSubmitReply(action: any): Promise<any> {
    const value = await this.#readPost(action);
    if (
      value.needsStateCheck ||
      value.alerts?.length ||
      !(value.posts ?? []).some((p: any) => p.id === action.postId)
    )
      throw new Error(
        "回复主帖身份未核实: " +
          JSON.stringify({
            targetId: action.postId,
            page: value.page,
            accountHandle: value.accountHandle,
            postIds: (value.posts ?? [])
              .slice(0, 8)
              .map((post: any) => post.id),
            needsStateCheck: value.needsStateCheck,
            alerts: value.alerts,
            missing: value.missing,
          }),
      );
    await this.#browser.act({ operation: "openReply", postId: action.postId });
    return this.handleCompose(action);
  }
}
export function createPlatformWriting(
  ...args: ConstructorParameters<typeof PlatformWriting>
) {
  return new PlatformWriting(...args);
}
