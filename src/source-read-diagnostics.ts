// Bounded projections of observations already made by the source reader.
export function sourceReadDiagnostics(
  last: any,
  expansionFailures: any[] = [],
) {
  return {
    ...(expansionFailures.length
      ? { expansionFailures: expansionFailures.slice(0, 2) }
      : {}),
    renderedArticles: last?.renderedArticles,
    matched: last?.matched,
    loading: last?.loading,
    needsStateCheck: last?.needsStateCheck,
    loadError: last?.loadError,
    unrecognizedPostCards: last?.unrecognizedPostCards?.slice(0, 2),
    posts: (last?.posts ?? []).slice(0, 5).map((post: any) => ({
      id: post.id,
      author: post.author,
      primary: post.primary,
      nativeTimeAnchor: post.nativeTimeAnchor,
      datetime: post.datetime,
      needsExpansion: post.needsExpansion,
      missing: post.missing?.slice(0, 6),
      bodyLength: typeof post.body === "string" ? post.body.length : null,
    })),
  };
}

export function sourceExpansionDiagnostic(post: any, error: Error) {
  return {
    id: post.id,
    error: String(error.message).slice(0, 500),
    primary: post.primary,
    nativeTimeAnchor: post.nativeTimeAnchor,
    buttons: (post.buttons ?? []).slice(0, 12).map((button: any) => ({
      label: String(button.label ?? "").slice(0, 120),
      disabled: button.disabled,
    })),
  };
}
