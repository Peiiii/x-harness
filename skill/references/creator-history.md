# Bulk profile history and metrics

Profile metrics at scale: readCreatorHistory scans the explicit range in one bounded root call. Consume evidenceRefs as one ingestion batch; each original window retains its own observation time. Resume with evidenceRef only on the same live profile viewport. A moved cursor refuses; start fresh without resume to rescan. complete means observed date-boundary coverage with complete text, never an exhaustive claim about hidden/deleted posts. Partial text gaps and interruptions preserve earlier proofs. Receipt omits post bodies.

```js
const from = "2026-01-01T00:00:00Z";
const result = await x.readCreatorHistory({ handle, from, maxWindows: 4 });
// Batch-ingest result.evidenceRefs, or resume the same live profile:
const next = await x.readCreatorHistory({ handle, from, resumeEvidenceRef: result.evidenceRef });
```

The checkpoint is immutable; keep the latest reference. It binds handle, absolute range and visible cursor. A budget exit is partial, not failure or a new scheduling request. Hidden/unavailable posts remain unknown. Keep real observation age when comparing cumulative metrics.

## Bounded current creator timeline

`readCreator({handle,target:3,maxScrolls:1,expand:false,timeline:"posts",mode:"decision"})` also supports a DOM-only background host without AX, native scrolling or locator.all. It uses the existing post/profile readers and guarded viewport movement, without focus/keyboard. Posts require the exact selected profile Posts tab; Replies retain their explicit selected-tab contract. `navigate:false` requires that same live route and selection. Ordinary expansion is tied to a unique observed author/post permalink; a refused expansion is not retried and partial text stays `needsExpansion:true`.

`complete` means the requested bounded target has complete observed text/time, never all history. Target/scroll limits, hidden or unavailable posts, missing dates and partial text remain explicit. Original no-AX navigation/post windows are retained in the root proof; scope loss, alerts, or interruption preserve earlier captured posts and missing reasons. The API does not approve quality or change follow/unfollow state.
