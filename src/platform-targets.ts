import { classifyReadFailure } from "./read-failure-classification.js";
import { resolveQuotedSource } from "./platform-quote.js";
import type { PlatformDependencies } from "./platform-dependencies.js";
import { xURL, sameHandle, handlePattern, source } from "./platform-rules.js";
export class PlatformTargets {
  #observed!: PlatformDependencies["observed"];
  #open!: PlatformDependencies["open"];
  #browser!: PlatformDependencies["browser"];
  #ready!: PlatformDependencies["ready"];
  likePost!: (target: any) => Promise<any>;
  readFeedback!: ({ targets, replyLimit }?: any) => Promise<any>;
  readPerson!: (target: any) => Promise<any>;
  readPeople!: (args: any) => Promise<any>;
  readPost!: (target: any) => Promise<any>;
  constructor(
    dependencies: Pick<
      PlatformDependencies,
      "observed" | "open" | "browser" | "ready"
    >,
  ) {
    const { observed, open, browser, ready } = dependencies;
    this.#observed = observed;
    this.#open = open;
    this.#browser = browser;
    this.#ready = ready;
    this.likePost = this.handleLikePost.bind(this);
    this.readFeedback = this.handleReadFeedback.bind(this);
    this.readPerson = this.handleReadPerson.bind(this);
    this.readPeople = this.handleReadPeople.bind(this);
    this.readPost = this.handleReadPost.bind(this);
  }
  private async handleReadFeedback({
    targets,
    replyLimit = 3,
    processedIds = [],
    candidateOnly = false,
  }: any = {}): Promise<any> {
    if (!Array.isArray(targets) || targets.length < 1 || targets.length > 5)
      throw new Error("反馈窗口须为1–5个已发布ID");
    if (!Number.isInteger(replyLimit) || replyLimit < 0 || replyLimit > 3)
      throw new Error("回复核验窗口须为0–3");
    if (typeof candidateOnly !== "boolean")
      throw new Error("候选模式须为布尔值");
    if (
      !Array.isArray(processedIds) ||
      processedIds.some(
        (id: any) => typeof id !== "string" || !/^\d+$/.test(id),
      )
    )
      throw new Error("已处理回复ID须为数字字符串数组");
    const processed = new Set(processedIds);
    const feedback: any[] = [];
    for (const target of targets) {
      const value = await this.handleReadPost(target),
        post = value.posts?.find((p: any) => p.id === target.postId);
      if (candidateOnly && value.alerts?.length)
        return {
          feedback,
          fresh: true,
          complete: false,
          pageComplete: false,
          alerts: value.alerts,
        };
      if (value.needsStateCheck || value.alerts?.length || !post) {
        feedback.push({
          id: target.postId,
          missing: ["published-post-unconfirmed"],
        });
        continue;
      }
      const thread = await this.#observed({ view: "posts", limit: 5 });
      if (candidateOnly && thread.alerts?.length)
        return {
          feedback,
          fresh: true,
          complete: false,
          pageComplete: false,
          alerts: thread.alerts,
        };
      if (
        candidateOnly &&
        (thread.needsStateCheck ||
          thread.page !== value.page ||
          !(thread.posts ?? []).some((p: any) => p.id === post.id))
      ) {
        feedback.push({
          id: target.postId,
          missing: ["reply-candidate-window-unconfirmed"],
        });
        continue;
      }
      const replies: any[] = [],
        replyCandidates: any[] = [],
        unconfirmedReplyIds: any[] = [];
      const targetIndex = (thread.posts ?? []).findIndex(
        (p: any) => p.id === post.id,
      );
      const candidates =
        targetIndex < 0
          ? []
          : thread.posts.slice(targetIndex + 1, targetIndex + 1 + replyLimit);
      for (const candidate of candidates) {
        if (!candidate.primary || !candidate.id || processed.has(candidate.id))
          continue;
        const url = new URL(candidate.primary, thread.page).href;
        if (candidateOnly) {
          const parsed = xURL(url);
          if (
            parsed.pathname.match(/\/status\/(\d+)$/)?.[1] !== candidate.id ||
            !handlePattern.test(candidate.author ?? "")
          ) {
            unconfirmedReplyIds.push(candidate.id);
            continue;
          }
          replyCandidates.push({
            id: candidate.id,
            url,
            author: candidate.author,
          });
          continue;
        }
        const detail = await this.#open(
          {
            url,
            evidenceRef: {
              page: thread.page,
              observedAt: thread.observedAt,
              publicId: candidate.id,
              primary: candidate.primary,
            },
          },
          {
            view: "posts",
            targetId: candidate.id,
            replyTargetId: target.postId,
            limit: 1,
          },
        );
        const reply = detail.posts?.find((p: any) => p.id === candidate.id);
        if (
          !detail.needsStateCheck &&
          !detail.alerts?.length &&
          reply?.replyToId === target.postId &&
          reply.body &&
          !reply.needsExpansion
        )
          replies.push(source(reply, detail.page));
        else unconfirmedReplyIds.push(candidate.id);
      }
      feedback.push({
        id: post.id,
        author: post.author,
        metrics: [...(post.buttons ?? []), ...(post.metrics ?? [])],
        replies,
        ...(candidateOnly ? { replyCandidates } : {}),
        unconfirmedReplyIds,
        ...(candidateOnly && unconfirmedReplyIds.length
          ? { missing: ["reply-candidate-unconfirmed"] }
          : {}),
        pageComplete: false,
        observedAt: value.observedAt,
      });
    }
    return {
      feedback,
      fresh: true,
      complete: feedback.every((f: any) => !f.missing),
      pageComplete: false,
    };
  }
  private async handleReadPeople({
    target,
    offset = 0,
    limit = 5,
    advance = false,
    bulk = false,
    reset = false,
  }: any): Promise<any> {
    const url = xURL(target?.url);
    if (
      !/^\/[A-Za-z0-9_]{1,15}\/(?:following|followers|verified_followers)\/?$/.test(
        url.pathname,
      ) ||
      url.search ||
      url.hash
    )
      throw new Error("observed-people-list-url-required");
    if (
      !Number.isInteger(offset) ||
      offset < 0 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > (bulk === true ? 1000 : 5) ||
      typeof advance !== "boolean"
    )
      throw new Error("people-window-invalid");
    let value = await this.#open(target, {
      view: "people",
      offset: reset ? 0 : offset,
      limit,
      bulk,
    });
    if (reset) {
      if (value.page !== url.href || value.alerts?.length)
        return { ...value, complete: false };
      const account = value.accountHandle;
      const original = value;
      let resetResult;
      try {
        resetResult = await this.#browser.act({
          operation: "nextPeople",
          reset: true,
        });
        value = await this.#ready({ view: "people", offset: 0, limit, bulk });
      } catch (error) {
        const { message, ...classification } = classifyReadFailure(
          error,
          new Date().toISOString(),
        );
        return {
          ...value,
          fresh: false,
          complete: false,
          needsStateCheck: true,
          missing: [...(value.missing ?? []), "people-list-reset-unconfirmed"],
          resetError: message,
          diagnostic: { operation: "readPeople", ...classification },
        };
      }
      if (!sameHandle(account, value.accountHandle) || value.page !== url.href)
        return {
          ...original,
          fresh: false,
          complete: false,
          needsStateCheck: true,
          resetObservation: value,
          missing: [
            !sameHandle(account, value.accountHandle)
              ? "account-changed-during-read"
              : "target-page-mismatch",
          ],
        };
      if (
        (resetResult?.domReset ? value.atListStart : value.atDocumentStart) !==
        true
      )
        return {
          ...value,
          complete: false,
          needsStateCheck: true,
          missing: [...(value.missing ?? []), "people-list-start-unconfirmed"],
        };
    }
    if (advance && !reset) {
      if (
        value.needsStateCheck ||
        value.alerts?.length ||
        !value.people?.length
      )
        return { ...value, complete: false };
      const account = value.accountHandle;
      const advanced = await this.#browser.act({ operation: "nextPeople" });
      value = await this.#ready({ view: "people", offset: 0, limit, bulk });
      if (!sameHandle(account, value.accountHandle))
        return {
          ...value,
          complete: false,
          needsStateCheck: true,
          missing: ["account-changed-during-read"],
        };
      const progress = advanced?.viewportProgress;
      if (
        Number.isFinite(progress?.from) &&
        progress.from >= 0 &&
        Number.isFinite(progress?.to) &&
        progress.to >= progress.from
      )
        value = {
          ...value,
          viewportProgress: { from: progress.from, to: progress.to },
        };
    }
    if (!value.page || xURL(value.page).href !== url.href)
      return {
        ...value,
        needsStateCheck: true,
        complete: false,
        missing: [...(value.missing ?? []), "target-page-mismatch"],
      };
    if (value.people?.some((p: any) => !p.handle))
      return {
        ...value,
        complete: false,
        missing: [...(value.missing ?? []), "people-identity-unconfirmed"],
      };
    return {
      ...value,
      complete: !value.needsStateCheck && !value.alerts?.length,
    };
  }
  private async handleReadPerson(target: any): Promise<any> {
    if (!handlePattern.test(target.handle ?? ""))
      throw new Error("无效已观察handle");
    if (
      xURL(target.url).pathname.toLowerCase() !==
      `/${target.handle}`.toLowerCase()
    )
      throw new Error("人物URL与handle不一致");
    const value = await this.#open(target, {
      view: "person",
      handle: target.handle,
    });
    return sameHandle(value.handle, target.handle)
      ? { ...value, url: target.url }
      : {
          ...value,
          needsStateCheck: true,
          missing: ["person-identity-mismatch"],
        };
  }
  private async handleReadPost(target: any): Promise<any> {
    if (
      !/^\d+$/.test(target.postId ?? "") ||
      xURL(target.url).pathname.match(/\/status\/(\d+)$/)?.[1] !== target.postId
    )
      throw new Error("帖子URL与公开ID不一致");
    let value = await this.#open(target, {
      view: "posts",
      targetId: target.postId,
      preferClientNavigation: true,
      ...(target.preferClientNavigation ? { preferObservedLink: true } : {}),
    });
    if (target.resolveQuote)
      value = await resolveQuotedSource(target, value, {
        browser: this.#browser,
        ready: this.#ready,
        open: this.#open,
      });
    if (!target.expand) return value;
    let posts = (value.posts ?? []).filter((p: any) => p.id === target.postId);
    if (
      !value.needsStateCheck &&
      !value.alerts?.length &&
      posts.length === 1 &&
      posts[0].needsExpansion
    ) {
      await this.#browser.act({
        operation: "expandPost",
        postId: target.postId,
      });
      value = await this.#ready({ view: "posts", targetId: target.postId });
      posts = (value.posts ?? []).filter((p: any) => p.id === target.postId);
    }
    const missing = [...(value.missing ?? [])];
    if (posts.length !== 1) missing.push("unique-target-post-unconfirmed");
    else {
      if (!posts[0].body) missing.push("exact-body-unconfirmed");
      if (posts[0].needsExpansion) missing.push("post-expansion-unconfirmed");
      if (!posts[0].author) missing.push("post-author-unconfirmed");
      if (!Number.isFinite(Date.parse(posts[0].datetime)))
        missing.push("absolute-time-unconfirmed");
    }
    let context: any[] | undefined;
    let threadPosts: any[] | undefined;
    if (target.includeContext || target.includeThread) {
      let thread = await this.#observed({ view: "posts", limit: 5 });
      if (target.ancestorHandle) {
        if (!handlePattern.test(target.ancestorHandle))
          throw new Error("incoming-ancestor-handle-invalid");
        const hasAncestor = () => {
          const at = (thread.posts ?? []).findIndex(
            (p: any) => p.id === target.postId,
          );
          return (
            at > 0 &&
            thread.posts
              .slice(0, at)
              .some((p: any) => sameHandle(p.author, target.ancestorHandle))
          );
        };
        if (
          !hasAncestor() &&
          thread.page === value.page &&
          !thread.needsStateCheck &&
          !thread.alerts?.length &&
          thread.posts?.some((p: any) => p.id === target.postId)
        ) {
          try {
            await this.#browser.act({
              operation: "waitForPosts",
              ancestorHandle: target.ancestorHandle,
              targetId: target.postId,
            });
          } catch (error: any) {
            if (!/timed out|timeout/i.test(error.message)) throw error;
          }
          thread = await this.#observed({ view: "posts", limit: 5 });
          if (!hasAncestor()) missing.push("incoming-ancestor-wait-exhausted");
        }
      }
      if (!missing.length)
        thread = await this.expandConversationContext(target, value, thread);
      const index = (thread.posts ?? []).findIndex(
        (p: any) => p.id === target.postId,
      );
      if (
        thread.page !== value.page ||
        thread.needsStateCheck ||
        thread.alerts?.length ||
        index < 0
      )
        missing.push("conversation-context-unconfirmed");
      else {
        context = thread.posts.slice(0, index + 1);
        if (target.includeThread) {
          threadPosts = thread.posts;
          if (index > 0) {
            const direct = await this.#observed({
              view: "posts",
              targetId: target.postId,
              replyTargetId: context![index - 1].id,
            });
            const confirmed = direct.posts?.find(
              (p: any) => p.id === target.postId,
            );
            if (
              direct.page === value.page &&
              !direct.needsStateCheck &&
              !direct.alerts?.length &&
              confirmed?.replyToId === context![index - 1].id
            ) {
              posts = [confirmed];
              threadPosts = thread.posts.map((p: any) =>
                p.id === target.postId ? confirmed : p,
              );
              context = threadPosts!.slice(0, index + 1);
            } else missing.push("conversation-parent-unconfirmed");
          }
        }
        if (
          context!.some(
            (p: any) =>
              !p.body ||
              !p.author ||
              p.needsExpansion ||
              !Number.isFinite(Date.parse(p.datetime)),
          )
        )
          missing.push("conversation-context-incomplete");
      }
    }
    return {
      ...value,
      posts,
      ...(context ? { context } : {}),
      ...(threadPosts ? { threadPosts, pageComplete: false } : {}),
      complete:
        !missing.length && !value.needsStateCheck && !value.alerts?.length,
      missing,
    };
  }
  private contextScopeConfirmed(reference: any, observation: any) {
    return (
      handlePattern.test(reference.accountHandle ?? "") &&
      !reference.needsStateCheck &&
      !reference.alerts?.length &&
      sameHandle(reference.accountHandle, observation.accountHandle) &&
      observation.page === reference.page &&
      !observation.needsStateCheck &&
      !observation.alerts?.length
    );
  }
  private async expandConversationContext(
    target: any,
    reference: any,
    thread: any,
  ) {
    if (
      reference.page !== xURL(target.url).href ||
      !this.contextScopeConfirmed(reference, thread) ||
      typeof this.#browser.act !== "function"
    )
      return thread;
    const attempted = new Set<string>();
    while (attempted.size < 4) {
      const posts = thread.posts ?? [];
      if (
        posts.length > 5 ||
        posts.filter((p: any) => p.id === target.postId).length !== 1
      )
        return thread;
      const at = posts.findIndex((p: any) => p.id === target.postId);
      const index = posts.findLastIndex(
        (p: any, i: number) =>
          i < at && p.needsExpansion && !attempted.has(p.id),
      );
      if (index < 0) return thread;
      const parent = posts[index],
        child = posts[index + 1];
      if (
        !/^\d+$/.test(parent.id ?? "") ||
        !handlePattern.test(parent.author ?? "") ||
        !handlePattern.test(child.author ?? "") ||
        !child.body ||
        !parent.body ||
        !Number.isFinite(Date.parse(parent.datetime)) ||
        !new RegExp(`^/${parent.author}/status/${parent.id}$`, "i").test(
          parent.primary ?? "",
        ) ||
        posts.filter((p: any) => p.id === parent.id).length !== 1 ||
        posts.filter((p: any) => p.id === child.id).length !== 1 ||
        (child.replyToId && child.replyToId !== parent.id)
      )
        return thread;
      if (!child.replyToId) {
        const direct = await this.#observed({
          view: "posts",
          targetId: child.id,
          replyTargetId: parent.id,
        });
        if (
          !this.contextScopeConfirmed(reference, direct) ||
          direct.posts?.length !== 1 ||
          direct.posts[0].id !== child.id ||
          !sameHandle(direct.posts[0].author, child.author) ||
          direct.posts[0].replyToId !== parent.id
        )
          return thread;
      }
      attempted.add(parent.id);
      const scoped = await this.#observed({
        view: "posts",
        targetId: parent.id,
      });
      const post = scoped.posts?.[0];
      if (
        !this.contextScopeConfirmed(reference, scoped) ||
        scoped.posts?.length !== 1 ||
        post.id !== parent.id ||
        !sameHandle(post.author, parent.author) ||
        post.primary !== parent.primary
      )
        return thread;
      if (post.needsExpansion) {
        await this.#browser.act({ operation: "expandPost", postId: parent.id });
        const ready = await this.#ready({ view: "posts", targetId: parent.id });
        if (
          !this.contextScopeConfirmed(reference, ready) ||
          ready.posts?.length !== 1 ||
          ready.posts[0].id !== parent.id ||
          !sameHandle(ready.posts[0].author, parent.author) ||
          ready.posts[0].primary !== parent.primary ||
          !ready.posts[0].body ||
          ready.posts[0].needsExpansion
        )
          return thread;
      }
      thread = await this.#observed({ view: "posts", limit: 5 });
      if (!this.contextScopeConfirmed(reference, thread))
        return { ...thread, needsStateCheck: true };
    }
    return thread;
  }
  private async handleLikePost(target: any) {
    const value = await this.handleReadPost({ ...target, expand: true });
    const post = value.posts?.[0];
    if (
      !value.complete ||
      value.needsStateCheck ||
      value.alerts?.length ||
      !sameHandle(value.accountHandle, target.accountHandle) ||
      !sameHandle(post?.author, target.author)
    )
      throw Error("like-target-unconfirmed");
    return this.#browser.act({
      operation: "likePost",
      postId: target.postId,
      beforeSubmit: target.beforeSubmit,
    });
  }
}
export function createPlatformTargets(
  ...args: ConstructorParameters<typeof PlatformTargets>
) {
  return new PlatformTargets(...args);
}
