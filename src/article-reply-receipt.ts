import { sameHandle, xURL } from "./platform-rules.js";

// Reveal replies below a long Article only for an unresolved, exact original receipt.
export async function readArticleReplyWindow(
  action: any,
  value: any,
  readComments: any,
  matches: (post: any) => boolean,
) {
  if (
    action.kind !== "reply" ||
    value.needsStateCheck ||
    value.alerts?.length ||
    !value.fresh ||
    !sameHandle(value.accountHandle, action.accountHandle) ||
    value.page !== action.url ||
    (value.posts ?? []).some(matches) ||
    typeof readComments !== "function"
  )
    return value;
  const roots = (value.posts ?? []).filter(
    (post: any) =>
      post.id === action.postId &&
      post.articleTitle &&
      sameHandle(post.author, xURL(action.url).pathname.split("/")[1]) &&
      !post.needsExpansion,
  );
  if (roots.length !== 1) return value;
  const result = await readComments({
    target: {
      postId: action.postId,
      url: action.url,
      evidenceRef: action.evidenceRef,
    },
    maxPages: 3,
    timeBudgetMs: 15000,
    processedIds: [],
  });
  const windows = result.windows ?? [];
  if (
    result.needsStateCheck ||
    result.alerts?.length ||
    windows.some(
      (w: any) => w.needsStateCheck || w.alerts?.length || w.readError,
    )
  )
    return {
      ...value,
      needsStateCheck: true,
      alerts: result.alerts ?? [],
      articleReplyRead: result.diagnostic ?? result.paginationBoundary,
    };
  const candidates = windows.filter(
    (w: any) =>
      w.fresh &&
      w.page === action.url &&
      sameHandle(w.accountHandle, action.accountHandle) &&
      w.threadConfirmed &&
      (w.posts ?? []).filter(
        (p: any) => matches(p) && w.threadIds?.includes(p.id),
      ).length === 1,
  );
  // A candidate still passes the unchanged exact-child and exact-parent verification gates.
  return (
    candidates.at(-1) ?? {
      ...value,
      needsStateCheck: true,
      articleReplyRead: result.paginationBoundary,
    }
  );
}
