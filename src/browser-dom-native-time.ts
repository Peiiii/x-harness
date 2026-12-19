/** Read the new native UI's absolute time tooltip; no navigation, click or inferred date. */
export class DOMNativePostTime {
  constructor(
    private readonly tab: any,
    private readonly readDOM: any,
  ) {}
  async hydrate(query: any, result: any) {
    if (query.view !== "posts") return result;
    const deadline = Date.now() + 3500;
    for (const post of (result.posts ?? []).slice(0, 5)) {
      if (Date.now() >= deadline) break;
      if (
        !post.nativeTimeAnchor ||
        post.datetime ||
        !/^\/[A-Za-z0-9_]{1,15}\/status\/\d+$/.test(post.primary ?? "")
      )
        continue;
      const anchor = this.tab.playwright
        .locator(
          `a[id=${JSON.stringify(post.nativeTimeAnchor)}][href=${JSON.stringify(post.primary)}]`,
        )
        .filter({ visible: true });
      if (typeof anchor.hover !== "function" || (await anchor.count()) !== 1)
        continue;
      await anchor.hover();
      const until = Math.min(Date.now() + 1200, deadline);
      do {
        if (Date.now() >= deadline) break;
        const fresh = await this.tab.playwright.evaluate(
          this.readDOM,
          {
            ...query,
            targetId: post.id,
            limit: 1,
          },
          { timeoutMs: Math.max(1, Math.min(1500, deadline - Date.now())) },
        );
        if (
          fresh.page !== result.page ||
          fresh.accountHandle !== result.accountHandle ||
          fresh.alerts?.length
        )
          return { ...fresh, needsStateCheck: true };
        const observed = fresh.posts?.find(
          (item: any) => item.id === post.id && item.primary === post.primary,
        );
        if (observed?.datetime) {
          Object.assign(post, observed);
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      } while (Date.now() < until);
    }
    return result;
  }
}
