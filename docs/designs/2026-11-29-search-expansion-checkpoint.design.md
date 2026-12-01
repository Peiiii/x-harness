# Search expansion refusal checkpoint

contract-id: search-expansion-checkpoint-20261129; flow: bugfix; risk: L3; retrospective_state: completed.
Goal: after a real obscured expansion refusal, a caller can recover each originally observed legal target through the existing readPost permalink API without repeating the refused click or mistaking truncated text for complete content.

Source: delegated consumer failure, 2026-11-29. The search owner observed targets, then Chrome rejected expandPost as obscured. The uncaught refusal reached GrowthReading's generic diagnostic catch and discarded those targets. No real account/browser/proof/ledger is accessed in this delivery. Existing write actors and running bindings remain untouched.

The bounded search collection retains its original already-read window observations in local call state. Only the exact obscured expansion failure is wrapped with that checkpoint; the original error/cause remains diagnostic truth. GrowthReading persists each valid original same-query/account window in the original proof store on failure, then returns needsDecision/fresh:false/complete:false plus source IDs, authors, observed canonical permalinks, original body/partial flags and window proof refs. Source DTOs carry their specific evidenceRef; sourceWindowEvidenceRefs enumerate original window proofs. Partial sources always carry needsExpansion:true and explicit missing; prior complete sources do not become a successful overall search. Invalid or ambiguous target identity/URL is not exposed as a recoverable target. Existing processed/excluded filters remain.

The caller uses search mode decision, then readPost with that original ID/URL/evidenceRef. Receipt mode retains compact IDs/proof refs; no second search or expansion replay is needed to inspect local proof. No obstruction bypass, automatic click retry, full-parser rewrite, new driver, global account probe or collection-completeness inference is introduced. Existing selector-failure isolation, successful expansion, resume, identity, alert and night contracts stay in force.

Because PlatformCollections is at its existing 1000-line limit, its existing cohesive expansion behavior moves to PlatformSourceExpansion; the original collection/cursor owner remains. A typed internal checkpoint error owns refusal data and original-store persistence, not a parallel ledger or generic recovery framework. Design review: passed.

## Active acceptance ledger

| ID | Required | Status | Evidence |
| --- | --- | --- | --- |
| SEC-01 | true | passed | Exact old root refusal reproduces lost targets; new partial receipt retains all valid observed targets and original failure |
| SEC-02 | true | passed | Original per-window proofs, legal identity/URL, partial-body flags and filtering preserved |
| SEC-03 | true | passed | Same-ID root readPost recovers full text without a second expand attempt |
| SEC-04 | true | passed | Normal expansion/resume/alerts/identity/other failures and existing APIs retained |
| SEC-05 | true | passed | Type/tests/Review, safe source push and complete immutable package/manifest |

## Same-batch admission corrections

The existing UnfollowAdmission.targetRefusal owns the same-target lock. It now also refuses a known verified current follow whose original intent is younger than the caller's minimumFollowingAgeMs, including future times; an absent/invalid original time is unconfirmed. This cannot create new age evidence or replace the independently verified historical ledger/proof. Other handles do not participate. The check is repeated at original intent, before activation and confirmation, while verified receipt reuse and original-ID read-only recovery stay unchanged.

The original GrowthPolicy.guardInput now symmetrically refuses a new follow against the same handle's intent/unknown unfollow. One, Batch and Round share this pre-intent and final pre-submit guard. Only that local-target refusal is an independent batch continuation; original unknown unfollow entries remain untouched. Verified unfollows and other handles do not block. FollowDiscovery admits both not-following and follows-you because both lack an outgoing follow; the original relationship and requiresReview remain, and following/unknown are excluded.

| ID | Required | Status | Evidence |
| --- | --- | --- | --- |
| AGE-01 | true | passed | Old 5-day history plus current 1-day verified same-target follow refuses without intent; unrelated target succeeds |
| LOCK-01 | true | passed | One/Batch/Round same-target intent/unknown unfollow gives zero follow intent/activation; independent handles and verified unfollows proceed |
| DISC-01 | true | passed | follows-you and not-following retained with original relations; following/unknown excluded; review required |

## Implementation Review

Implementation Review passed with zero findings: exact refusal scope, original per-window store evidence, author/ID/permalink conflicts and filters, truthful partial projection, shared pre-intent/final guard ownership, local batch continuation, immutable old actions/counters and read-only recovery were checked. Type/contracts/maintainability/format/generated observation passed; 1592 regular tests and 20 matched Skill examples passed. No browser/account evidence or runtime adoption is claimed by this code-only delivery. The existing running consumer binding is not replaced. Package release remains local per maintenance policy.

## Delivery evidence and retrospective

Source build: `36d8089fc2ac8f7d0830c30847d75bb8a2a92b27`, including separate admission (`a7c3047`) and discovery (`63e9b55`) commits. Original main checkout WIP was untouched. The committed-source release builder completed the matching 0.2.76 package; 171 tests imported the pinned package, and all 4 release artifact tests passed. The complete immutable directory is `.local/runtime/search-checkpoint-36d8089fc2ac/`, with 291 package files enumerated by `manifest.json`, including the nested extension manifest. All hashes and the root module import were checked. Manifest SHA256: `6b8de7130df5a0f3c6447c7496faf60bc520febc5b104e3b6c24ccccf3d823e2`. Synthetic validation receipt: `.local/validation/search-checkpoint-36d8089fc2ac.json`. Runtime source commit intentionally precedes this documentation-only closure commit.

Reusable correction: a semantic refusal after observing legal read targets must preserve the already-observed target and per-window proof as explicitly stale/partial evidence, rather than collapsing the whole result to a diagnostic. This enables the existing exact-ID read path to recover without bypassing the refusal. The checkpoint remains restricted to the demonstrated obscured expansion boundary. Identity conflicts and unsafe windows are excluded, while their original safe window proof remains available. Same-target relationship mutations also require symmetric unresolved guards at the original common intent boundary; they must not become account-wide bans.

Operational acceptance and safe adoption remain consumer-owned. No real platform acceptance, npm publication, website deployment or running actor replacement is claimed here. Copy the entire immutable directory to the consumer's permitted runtime root, update only its destination moduleURL and use the original local-adoption owner with this validation reference.
