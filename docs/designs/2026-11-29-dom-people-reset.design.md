# DOM-only bulk people reset

contract-id: dom-people-reset-20261129; flow: bugfix; risk: L3; retrospective_state: completed.

The existing caller supplies an evidenced following/followers/verified_followers URL and requests readPeople bulk:true,limit:1000,reset:true. It should receive the same finite DOM collector window after the original list start is freshly confirmed, then consume offsets/advance on that same list. Reset confirms position only; it does not prove whole-list coverage or any relationship absence. The parent retains operational judgment, active actor and safe adoption; this task uses only synthetic data and no platform/browser actions.

## Owner and design Review

Bulk reading already uses readPeople's existing parser and PlatformTargets path. Reset alone couples DOMCapabilities.resetPeople and DOMEditing.nextPeople(reset) to AX/Control+Home. Keep the legacy AX path when supported. For DOM-only reset, extend the existing scrollPeopleList page function with reset:true, retaining its exact list route, canonical account navigation identity, unique observed visible handle anchor and no-alert guards. Find the same actual scrolling ancestor/document and set it to zero once, without keyboard or focus. This adds no driver or parser.

Reobserve offset zero through the original ready/readPeople path. The existing reader adds internal actual-list-start evidence: its actual scrolling container is at zero and the first rendered UserCell intersects the viewport. Document scrollTop alone cannot confirm a nested list's start, and an offscreen retained virtual prefix is not accepted. PlatformTargets requires that evidence for the DOM reset, same original account and exact target route. Legacy AX reset retains its original atDocumentStart check. Failed reset/refresh preserves the already observed people window and original error/classification as partial proof; it never produces completeness or absence.

No new public API or automatic full-list collection is introduced. Existing bulk limit, ordinary limit, retained-DOM offset and guarded advance behavior remain. Source scope is confined to reset/capability/original reader evidence, matched types comments/Skill and synthetic regression tests. The original dirty checkout and all consumer state/bindings remain untouched.

Design Review: passed. Dropping only preflight still calls missing AX methods. A separate bulk collector would duplicate correct existing behavior. Reusing the original guarded viewport with fresh list-start evidence is the smallest complete repair.

## Active acceptance

| ID | Required | Status | Evidence |
| --- | --- | --- | --- |
| DPR-01 | true | passed | Previous exact root DOM-only bulk/reset preflight missing AX/pressKey reproduced; same host works after repair |
| DPR-02 | true | passed | Actual guarded DOM reset moves the original scroller once and freshly confirms visible list start; no keyboard/focus |
| DPR-03 | true | passed | Nested containers and stale virtual rows cannot pass document-start-only; wrong route/account/anchor/alerts/stall refuse |
| DPR-04 | true | passed | Original bulk/ordinary limits, offsets and guarded advance are accurate; partial evidence/relationships/blue retained without whole-list/absence inference |
| DPR-05 | true | passed | AX reset, creator/comment/discovery and follow/unfollow behavior remain compatible |
| DPR-06 | true | passed | Types, synthetic/full tests, independent implementation Review/maintainability, precise push and complete immutable package/Skill/manifest |

## Independent implementation Review and validation

A separate findings-first review pass checked the original request against the final diff rather than treating test success as approval. No findings remain: only reset capability/execution, actual reader position evidence and reset partial failure handling changed; the original people collector, relationships, blue/bio fields, bulk limit and guarded advance remain. AX reset still uses its established host path. Reset dominates caller offsets, reobserves offset zero, preserves the old window after refresh/account/route failure and records the rejected observation/error in the original proof. Position evidence requires the actual scroller at zero plus its first row visible, not merely the document at zero. No whole-list or relationship absence claim is added.

The previous committed package reproduced the exact root needsCapability getAXState/pressKey refusal. Eleven new regressions execute the original generated DOM parser in a synthetic document: successful reset of a nested list, offset/advance and bulk/ordinary limits, stale virtual prefix, stalled scroll, changed live route/account, missing anchor, alert, post-reset connection interruption and an out-of-range offset. No keyboard/focus/AX or platform tools are used in the new path. Existing AX tests remain synthetic compatibility evidence. Full local check passed: 1651 regular tests, 20 Skill examples, source/CLI/contracts types, generated observation, format, 1000/150 maintainability and no runtime cycles. No network/journal changes require unrelated soak runs.

## Delivery and retrospective

Runtime source: `79707dfb972eec9062eaf34c6eca9f3f5ff487a8`, based on the existing e5770a7 documentation-only descendant of e820. Committed-source release build produced the complete matching 0.2.76 runtime and Skill; 239 pinned-package and 4 release artifact tests passed. Immutable source directory: `.local/runtime/dom-people-reset-79707dfb972e/`; complete consumer copy: `x-dom-people-reset-79707dfb972e` under its original local runtime root. All 297 package files are enumerated and hash-verified, including generated observation, CLI, nested extension manifest, license and package metadata; both root module imports passed. Consumer manifest SHA256: `e6cbe82fab7d1d1567bed9ab71a10135ceda9a5cf39cd9e39b9aa277c898b526`. Independent consumer validation: `x-dom-people-reset-79707dfb972e-validation.json`; source validation: `.local/validation/dom-people-reset-79707dfb972e.json`. This docs-only closure follows the runtime source commit.

Reusable correction: reset and pagination are position changes beneath the original read collector, not evidence of collection coverage. A freshly read actual scrolling container and visible head row are needed to confirm a virtualized/nested list's start; document scrollTop or a successful input dispatch alone cannot provide that fact. A failed reset/refresh must keep the original observed window, while a changed-account/route observation is retained separately as rejected proof rather than replacing the original target data.

No real browser, AX, keyboard, focus, account, private proof or platform operation was used. No actor, ledger, active binding or adopted manifest changed. Only a new complete immutable runtime and synthetic validation copy were added to the consumer. Parent owns safe-boundary adoption and actual list acceptance; no real acceptance is claimed here. No npm/website release was performed. The isolated worktree remains available with the original source/checks until the parent receives the artifact and requests official archival; the original dirty checkout remains untouched.
