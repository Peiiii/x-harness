import type { DOMDependencies } from "./browser-dom-dependencies.js";
import { scrollThreadPosts } from "./browser-dom-thread-scroll.js";

/** Original post-list advance; thread DOM hosts do not need keyboard focus. */
export class DOMPostPagination {
  constructor(
    private deps: Pick<DOMDependencies, "session" | "tab" | "unique">,
  ) {
    this.nextPosts = this.nextPosts.bind(this);
  }
  public async nextPosts(_command: any) {
    const { session, tab, unique } = this.deps;
    const { query, result } = session.current;
    if (query.view !== "posts" || result.needsStateCheck)
      throw new Error("翻页须先观察原列表");
    const domThread =
      query.threadRootId && typeof tab.getAXState !== "function";
    // A placeholder tail does not invalidate an earlier observed timestamp anchor.
    // Root navigation does not require eligibility as a comment candidate.
    const rootPrimary =
      domThread &&
      result.threadConfirmed &&
      result.threadRootPresent &&
      !result.alerts?.length &&
      /^\d+$/.test(query.threadRootId) &&
      result.renderedIds?.includes(query.threadRootId) &&
      new RegExp(
        `^https://x\\.com/[A-Za-z0-9_]{1,15}/status/${query.threadRootId}/?$`,
      ).test(result.page)
        ? new URL(result.page).pathname.replace(/\/$/, "")
        : undefined;
    const primary =
      [...(result.posts ?? [])]
        .reverse()
        .find(
          (post: any) =>
            post.primary && (!domThread || result.threadIds?.includes(post.id)),
        )?.primary ?? rootPrimary;
    if (!primary) throw new Error("翻页须有已观察原帖链接");
    const nativeId = result.posts?.find(
      (post: any) => post.primary === primary,
    )?.nativeTimeAnchor;
    const anchor = await unique(
      nativeId
        ? tab.playwright.locator(
            `a[id=${JSON.stringify(nativeId)}][href=${JSON.stringify(primary)}]`,
          )
        : tab.playwright
            .locator(`a[href=${JSON.stringify(primary)}]`)
            .filter({ has: tab.playwright.locator("time") }),
    );
    session.current = null;
    if (domThread) {
      const id = primary.match(/\/status\/(\d+)(?:\/history)?$/)?.[1];
      if (
        !result.threadConfirmed ||
        (!result.threadIds?.includes(id) &&
          !(primary === rootPrimary && id === query.threadRootId)) ||
        result.alerts?.length
      )
        throw Error("thread-dom-scroll-unconfirmed");
      const scrolled = await tab.playwright.evaluate(scrollThreadPosts, {
        page: result.page,
        accountHandle: result.accountHandle,
        rootId: query.threadRootId,
        primary,
      });
      if (!scrolled?.advanced && !scrolled?.atTail)
        throw Error(scrolled?.reason ?? "thread-dom-scroll-unconfirmed");
      return { completed: true };
    }
    // Preserve the existing AX-host and non-thread list behavior.
    if (typeof tab.pressKey === "function")
      await tab.pressKey(null, "PageDown");
    else await anchor.press("PageDown");
    return { completed: true };
  }
}
