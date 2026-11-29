# Search expansion refusal

If Chrome refuses a search expansion as obscured, `searchSources` stays `needsDecision`, `fresh:false`, `complete:false`. In decision mode, `sources` retains legally identified targets already observed in the bounded search windows. Each source has its original window `evidenceRef`; `sourceWindowEvidenceRefs` lists those stored proofs. These are historical checkpoints, not fresh approval or complete search results. Partial text carries `needsExpansion:true` and `missing`; never review it as full text or replay the refused click.

Use the existing permalink read for the same observed ID:

```js
const result = await x.searchSources({query: "AI tools", limit: 3, maxPages: 2, mode: "decision"});
const partial = result.sources?.find(p => p.needsExpansion);
if (partial?.id && partial.url && partial.evidenceRef) {
  const detail = await x.readPost({target: {postId: partial.id, url: partial.url, evidenceRef: partial.evidenceRef}, mode: "decision"});
  // Review only when this independent read confirms the complete body and identity.
  console.log(detail.status, detail.complete, detail.post?.needsExpansion);
}
```

Invalid or ambiguous author/ID/permalink pairs are omitted. Existing processed/excluded filters remain. Receipt mode stays compact: use its IDs/proof refs or decision mode for body inspection. Alerts, identity changes, night restrictions and unrelated read failures retain their original stop behavior.
