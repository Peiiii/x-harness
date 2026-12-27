import { sameHandle, source, xURL } from "./platform-rules.js";

/** Diagnostic IDs choose a single read target; only the fresh detail can supply evidence. */
export class OriginalSearchTime {
  constructor(private readonly readPost: (target: any) => Promise<any>) {}

  async read(action: any, search: any): Promise<any> {
    const posts = search.readDiagnostics?.posts;
    const diagnostic = search.readDiagnostics;
    if (
      !Array.isArray(posts) ||
      posts.length !== 1 ||
      diagnostic.needsStateCheck ||
      diagnostic.loading ||
      diagnostic.loadError ||
      (diagnostic.matched !== undefined && diagnostic.matched !== 1) ||
      search.missing?.includes("source-page-unconfirmed") ||
      !Number.isFinite(Date.parse(search.observedAt))
    )
      return;
    const post = posts[0];
    if (
      !sameHandle(post.author, action.accountHandle) ||
      !/^\d+$/.test(post.id ?? "") ||
      action.beforeIds.includes(post.id) ||
      post.datetime ||
      post.needsExpansion ||
      !(post.bodyLength > 0) ||
      post.missing?.length !== 1 ||
      post.missing[0] !== "datetime"
    )
      return;
    let url;
    try {
      url = xURL(new URL(post.primary, search.page).href);
      if (
        url.pathname.toLowerCase() !==
        `/${action.accountHandle}/status/${post.id}`.toLowerCase()
      )
        return;
    } catch {
      return;
    }
    const value = await this.readPost({
      postId: post.id,
      url: url.href,
      evidenceRef: {
        page: search.page,
        publicId: post.id,
        observedAt: search.observedAt,
      },
    });
    const matches = (value.posts ?? []).filter((p: any) => p.id === post.id);
    let route = false;
    try {
      route = xURL(value.page).href.toLowerCase() === url.href.toLowerCase();
    } catch {}
    const scoped =
      route &&
      value.fresh === true &&
      sameHandle(value.accountHandle, action.accountHandle) &&
      !value.needsStateCheck &&
      !value.loading &&
      !value.loadError &&
      !value.alerts?.length &&
      matches.length === 1 &&
      Number.isFinite(Date.parse(value.observedAt)) &&
      Date.parse(value.observedAt) >= Date.parse(search.observedAt);
    return {
      id: post.id,
      value,
      scoped,
      sources: scoped ? matches.map((p: any) => source(p, value.page)) : [],
    };
  }
}
