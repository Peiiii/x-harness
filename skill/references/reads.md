# Reads

[Bulk profile metrics](creator-history.md). [Search checkpoint](source-checkpoint.md).

| API | Required | Optional |
| --- | --- | --- |
| readIncomingReplies | none | processedIds, limit (5), maxPages (3), mode |
| readCreator | handle | target (10;1–50), maxScrolls, navigate, expand, timeline (posts/replies), mode |
| readBookmarks | folder (observed name), or discoverOnly:true | processedIds, limit (1–5), maxPages (1–10), resume, mode |
| searchSources | query | resume, processedIds, limit (1–5), maxPages (1–10), mode |
| readExploreRecommendations / readHomeRecommendations | none | processedIds, limit (1–5), maxPages (1–10), mode |
| readPost / [comments](post-comments.md) | target: {postId,url,evidenceRef} | includeContext, includeThread, resolveQuote, mode |
| readPerson | target: {handle,url,evidenceRef} | mode |
| readPeople / [bulk](people.md) | target: {url,evidenceRef} | offset, limit (1–5), advance, mode |
| readFeedback | targets: [{postId,url,evidenceRef}] | replyLimit (0–3), mode |
| inspectAccount | none | mode |
| inspectRound | taskId (original batch ID) | none |

Proof required. Native: selected profile, navigate:false, unknown time; stop on route change.

Bookmarks resume:true: same folder, finite tail.

`pageComplete:false`: finite scope; view [images](post-media.md) first.

Incoming: skip settled/intent/unknown IDs. readPost(includeContext:true) expands observed parents; deduplicate.

`readIncomingConversations({targets?,...window})`: ≤5 chains per call. Nodes, ancestors, edges, unknown parents, attempts. `rootCandidateId` may not be root. Missing context blocks review; don't infer edges or clearance.

resolveQuote binds one observed card: destination/body/author/time.

readPeople: selected followers/following; offset reuses cells, advance scrolls. Dedup; unknown bio/blue/relationship needs profiles; no Native.


sourceOrigin needs selected For you on actual /explore or /home; keep kinds distinct. Exclude trends/search. Absent counts unknown.

[Batch + author-card evidence](batch-discovery.md).

`timeline:"replies"`: unique selected same-profile tab; `navigate:false` requires selection. Verify exact parent; unknown never resends.
