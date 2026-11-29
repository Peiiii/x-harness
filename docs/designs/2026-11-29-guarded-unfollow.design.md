# Guarded unfollow delivery

contract-id: guarded-unfollow-20261129; flow: standard; risk: L3; retrospective_state: pending.
Parent goal: a generic, usable guarded root unfollow API and matched checked local runtime, without changing existing follow/publish/reply accounting. Source: delegated user task, 2026-11-29. Platform acceptance remains with the authorized consumer; this repository uses synthetic data only.

The consumer binds its existing actor/tab/store, supplies original task/action IDs, observed target, original historical ledger/action reference and explicit policy. `unfollowOne` validates original historical settled follow proof, conservatively ages its later observation/capture time, freshly reads the exact actor/target and both relationship directions, refuses blue/ratio/precision or authorization uncertainty, persists one intent, activates the unique relationship control and exact confirmation once, reloads and verifies the persisted absence. It returns a compact result/proof. On interruption/unknown the consumer calls `verifyUnfollow` with the original task/action ID only; it reloads and settles the original entry without another activation. Reusing IDs with another target or creating another ID for the same pending/settled target is rejected.

`state.unfollows` is the single lifecycle owner (as reactions are distinct from growth actions). Existing `actions`, `attempts`, item goals and success counts are untouched. No ActionKind variant: extending that closed set would require rewriting unrelated planning/projection. The root business owner orchestrates the existing store transaction, executor follow permission/window, short durable page reservation and platform observation/browser serialization. DOM-only activation is capability checked; native support is explicitly unavailable. No new scheduler, account policy, quota or runtime dependency.

Original history is read by the store from the explicit ledger path and action ID, then its original `resultEvidence`. Verified follow, matching account/handle/URL, complete fresh following observation, verified result, valid capture and observation dates are required. Caller dates and copied objects are not accepted. Timestamp is a lower bound on age (later of capture/observation). Reference-root resolution remains owned by the store.

Incoming relationship is independent of outbound `relationship`. Only a uniquely bound, fully loaded profile header with unambiguous exact relationship control and counter presence, no alert/loading, can establish indicator absence; partial/missing/ambiguous profile remains unknown. Profile-header indicators exclude articles, people cells and sidebars. Retention uses both raw numeric values and `exact` precision; unknown/rounded never activates. Config values are required and explicit, not account strategy constants.

Design review: passed. Alternatives considered: expanding ActionKind increases unrelated compatibility/goal risk; raw tab helper bypasses existing platform/browser boundaries. Kept narrow business lifecycle + platform/DOM owners. Normal, conflict, waiting, refusal, intent interruption, same-ID recovery, reload-only success and legacy ledger compatibility are covered. No user confirmation gate: existing repository authorization covers isolated source/build delivery. Main integration must preserve the dirty source checkout; branch push and immutable build are allowed, npm is separate.

## Active acceptance ledger

| ID | Required | Status | Current evidence |
| --- | --- | --- | --- |
| UF-01 | true | passed | `test/unfollow.test.mjs`: root factory + FileRoundStore + original historical ledger/proof + referenceRoot |
| UF-02 | true | passed | `test/unfollow-readers.test.mjs`: real serialized profile and confirmation parsers with synthetic DOM fixtures |
| UF-03 | true | passed | Root synthetic interruption/restart/original-ID and active/dead owner cases; original reservation retained for live owner |
| UF-04 | true | passed | Fresh pre-intent re-evaluation, identity/refusal/window gates and reverted-after-reload unknown |
| UF-05 | true | passed | Deep-equal original actions/items/attempts and full regular regression suite |
| UF-06 | true | not-run | Type/tests/maintainability/implementation Review, isolated source push and matched immutable runtime |

Golden acceptance is assembled with synthetic FileRoundStore and DOM/browser fixtures through the root factory; no actual platform or private proof enters the repository. No performance promise. Single batch plan, no separate execution plan needed. Main/npm integration and real relationship outcome remain disclosed external boundaries.

## Implementation review and delivery checkpoint

Findings: none after correction. Review covered current root entry and source diff, original history ownership and timestamp binding, account/actor/window/refusal gates, original intent transaction, browser serialization, exact visible confirmation, post-reload state, private-proof isolation, typed propagation and legacy ledgers. Profile evidence stays in the person types owner; no unrelated ActionKind migration or account policy is introduced. BusinessDependencies and person declarations were moved unchanged to cohesive type owners to keep existing files within the 1000-line limit. Runtime dependency cycle/line gates pass. Verified success is monotonic and cannot authorize another target under the same ID; live page reservations are never stolen for recovery.

Final integrated source validation: `npm run check:local` passed, 1555 regular tests after preserving consumer 231bb38 and both discovery fixes; type/build/CLI/contracts, formatting, maintainability, generated-program checks and 19 Skill examples passed. 70 synthetic unfollow cases; no real platform acceptance is claimed. No network journal code changed; full-day collector soak is outside this local source delivery per existing maintenance policy.

Separate discovered-host repair: the prior FollowDiscovery unconditionally requested bulk/reset/1000, forcing unsupported host capability. An ordinary 5-row read removes that requirement without a fallback, retaining bounded scope, cursor/deduplication/filtering and original partial evidence. The new synthetic case fails against pre-change source and all 4 discovery tests pass after correction.

Consumer runtime 231bb38 includes three committed changes beyond initial checkout 37b394a: partial-ledger refusal, literal composer anchors and independent original publication read tab. The final branch includes all three and its regression checks pass; do not adopt a 37b394a-only build. Main source checkout contains unrelated WIP and must not be merged/reset/staged by this delivery.

Parent implementation Review identified an additional Required refusal boundary: `actionable:true` cannot override `executions[*].followBackoff`, an original unknown recovery that still requires new actual evidence, or the current actor/account executionRestriction. This finding was corrected before adoption. The existing FollowPriority refusal calculation is now shared as `followWriteRestriction`; target goals and pacing remain with their original callers. Unfollow additionally refuses malformed backoff dates and unresolved recovery/restriction ambiguity, without clearing any original fields. Seven synthetic cases plus adjacent owner tests pass (90 directed tests), and the final 1547-test regular gate passes. Re-review: no remaining findings.


Background list continuation extension: the consumer observed repeated original windows after keyboard advance. The keyboard-layer cause remains undetermined. The no-AX fallback now uses one serializable `scrollPeopleList` operation after the original unique observed anchor, binds exact route/visible account/unique primary UserCell handle and no alerts, then scrolls its actual ancestor container (or document scrolling element) by at most 0.8 viewport. Original AX and list-error retry paths remain. Saturated/no-match/ambiguous/changed/refused pages do not fabricate progress. The pre-change synthetic regression remains fixture_a rather than fixture_b; eight new DOM cases and 31 adjacent/discovery cases pass after repair. Source Review: no findings; no general keyboard or host-driver changes. Discovery remains `complete:false`.
