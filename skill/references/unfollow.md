# Guarded unfollow

Use the matched root runtime with the existing executor (follow scope), owned background DOM tab, original ledger/proofs and referenceRoot. Native-only hosts refuse before intent. This capability does not imply account authorization or set account quotas.

```js
const result = await x.unfollowOne({
  taskId,
  actionId,
  target: { handle, url, evidenceRef },
  history: { ledgerPath, actionId: "original-follow-id" },
  authorization: { userAuthorized: true, evidenceRef: authorizationProof },
  policy: {
    minimumFollowingAgeMs: 72 * 3600000,
    preserveFollowerRatioAtLeast: 2,
    requireBlue: true,
  },
});
// Unknown/interrupted intent: only the same original IDs, never new submission.
const receipt = await x.verifyUnfollow({ taskId, actionId });
```

Root reads the referenced original verified follow action's resultEvidence, binds the original account/handle/URL and complete verified following observation, then uses the later capture/observation time as a conservative age bound. Bare caller timestamps or copied historical objects are insufficient. Unknown or missing proof stays refused. Sample age/ratio are illustrative; supply the authorized consumer policy.

`readPerson({target,mode:'decision'})` exposes `person.inboundRelationship` independently from outbound `relationship`: `follows-you`, `not-following-you`, `unknown`. Missing/partial/ambiguous header, loading or warnings cannot prove absence. Unfollow requires current following, confirmed incoming absence, configured blue eligibility and exact original follower/following values below the preservation ratio. Rounded/missing values refuse.

The root records intent in the existing ledger's `unfollows`, activates the exact control/confirmation once, then reloads and verifies persistence. Results include `taskId`, `actionId`, `handle`, `status`, `submissionStarted`, local `evidenceRef` and an optional reason. `verified` credits this unfollow only. Existing growth actions, attempts and follow success counts are unchanged. `waiting` means the actor's authorized write window is closed; `needsCapability` means the DOM path is unavailable. Preserve account refusals and original unknown IDs; no direct click/retry or replacement-ID workaround.
