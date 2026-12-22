# Article search previews

A visible Article card can expose an exact public status link and a summary without the ordinary post text selector. Returning zero rows makes a populated search look unreadable and can unnecessarily suppress later queries.

Add the self-contained, read-only `readArticlePreviews` diagnostic reader. It accepts visible same-origin relative or absolute status permalinks with an explicit Article label, rejects ambiguous duplicate bodies, and returns the real author/ID plus visible preview. `contentKind: article`, `needsExpansion: true`, and an unknown publication time distinguish discovery evidence from a complete body. It does not navigate, click, infer timestamps, or authorize a platform action.

The consumer search adapter combines these previews with ordinary SDK rows, preferring existing rows with a nonempty usable body for identical permalinks. Empty native Article skeletons must not suppress a usable preview before being filtered out themselves. Existing actor/route/query binding, full-body reads, account refusals, and cooldown rules remain in force.

Acceptance:

- SEARCH-ARTICLE-01: a populated Article-only fixture yields a bound preview instead of an unreadable blank search.
- SEARCH-ARTICLE-02: hidden, malformed, cross-origin, non-Article and conflicting rows do not become valid previews; full-body completeness is never implied.
- SEARCH-ARTICLE-03: ordinary post reading, typed contracts and refusal/cooldown behavior retain their existing evidence.
- SEARCH-ARTICLE-04: source is pushed, a complete immutable build is verified and the consumer actually loads that build.
- SEARCH-ARTICLE-05: an original scheduled consumer search encounters this layout, returns actual preview evidence and completes its own reporting. Synthetic tests and normal searches alone cannot close this last item.

Permalink normalization strips query/fragment components, rejects foreign origins and ambiguous unrooted paths, and deduplicates case-equivalent handle identities. This does not infer an ID from visible text.
