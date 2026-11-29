# DOM-only post comments

contract-id: dom-post-comments-20261129; flow: bugfix; risk: L3; retrospective_state: completed.

The caller already owns an evidenced post permalink and a background DOM tab. Calling the existing readPostComments with maxPages/timeBudgetMs should yield the original bounded thread sources and checkpoint without requiring AX or native click support. After a safe-boundary runtime adoption, the consumer invokes that same root API, inspects full bodies/author/blue/time evidence and unknown parent edges, and continues its own quality review. A scope loss or refusal returns partial captured evidence with an explicit boundary, not approval or exhaustive coverage. This delivery is source/package-only; the parent owns actual platform acceptance and adoption, and running bindings are not replaced here.

## Facts and chosen owner

The current DOMCapabilities routes readPostComments and likePostAndComments through the same threadLikeCapabilities, adding getAXState and top-level click. Those belong to native like activation. PlatformThreadLikes already owns comment reading, bounded windows and checkpoints; readPosts/readXSurface/readThreadLikeSurface already compose the DOM observation. No new parser or AX representation is needed. The default consumer host exposes playwright.evaluate/locators and navigation, not AX. Only adapter source is inspected; private proofs, accounts and pages remain outside this code task.

Separate the read capability from native activation while retaining shared DOM requirements. Preserve the existing likes capability gate unchanged. Reuse original route navigation, observation, thread disclosure expansion and bounded collection state. For no-AX thread pagination only, replace background PageDown dependency with a guarded finite DOM scroll of the uniquely observed timestamp article in the confirmed primary column. The fresh query/result still owns thread/root scope; the page function rechecks exact route/account/profile-link identity, no alerts, and unique original timestamp anchor before moving the actual scrolling ancestor/document by at most one viewport. No window focus or keyboard is required. AX hosts and non-thread lists retain existing behavior.

DOMEditing is already 991 lines. Move its cohesive nextPosts implementation into a small task-specific DOMPostPagination class, including the no-AX thread scroll. Keep the original editing dispatcher/method binding; do not add another browser driver, parser, ledger or API. No follow/unfollow guard or platform-write scope changes.

## Acceptance and design Review

| ID | Required | Status | Observable evidence |
| --- | --- | --- | --- |
| DPC-01 | true | passed | Root DOM-only read formerly fails needsCapability/getAXState/click; same host now returns evidenced bounded comments |
| DPC-02 | true | passed | Root ordinary disclosure expansion and no-AX actual viewport advance yield new rows without focus/keyboard/native activation |
| DPC-03 | true | passed | Bodies/author/blue/time, dedup/processed IDs, unknown direct-parent edges and original window proofs retained |
| DPC-04 | true | passed | Wrong route/root/account/alerts/ambiguous anchor refuse, earlier checkpoint remains; bounded page/time and scopeComplete:false preserved |
| DPC-05 | true | passed | Like activation still requires AX/click; non-thread/AX behavior and follow/unfollow remain compatible |
| DPC-06 | true | passed | Full local checks, implementation Review and pinned immutable package/Skill/manifest, precise safe push |

Design Review: passed for this bounded reuse path. Alternatives: simply dropping capability checks leaves background keyboard pagination unproven; adapting AX would create an unnecessary parallel observation contract. Existing DOM parsing plus a narrow guarded scrolling owner is the smallest complete supported chain. No API/type additions or unrelated creator/media repair are planned.

## Implementation Review and validation

Implementation Review: passed, zero findings. The old root failure was reproduced with a DOM-only synthetic host as needsCapability missing getAXState/click. The repaired root uses the same original PlatformThreadLikes and generated DOM observation/proof chain. Twenty-four new regression cases cover the real root, ordinary disclosure and viewport advance, full long body/authorIdentity blue/time, deduplication/processed IDs/unknown parent edges, original window proof persistence, partial checkpoints after a refused scroll, exact route/account/alert/anchor refusals, tail truth, and retained AX/non-thread behavior. No follow/unfollow source or guard changed. A native-like operation still fails its AX/click/press gate on the same no-AX host.

The scoped background scroll anchors the last observed eligible thread post, excluding recommendation rows, and moves the actual scrolling element without focus or keyboard. Existing maxPages/timeBudgetMs and root/identity/disclosure checks remain with their original owners. No browser write or account-level mutation is introduced. Full check:local passed: types, CLI/contracts, maintainability (1000 file/150 function/no cycles), format, generated observation, 1616 regular tests and 20 Skill examples. No network/journal code changed, so unrelated full-day network soak is not required. Actual platform acceptance is expressly outside this developer task.

## Delivery and retrospective

Committed source build: `898a12d97ca058eb604f9e4648f008a8e06cb4e9`, based on `206f3040b75d38cce37cf2e1f650efc34bbe203c` (documentation-only descendant of the consumer's existing runtime). The committed-source release builder produced the complete matching 0.2.76 package. All 257 pinned-package regressions and 4 release artifact tests passed. Immutable package directory: `.local/runtime/dom-post-comments-898a12d97ca0/`; matching entry Skill: `skill/SKILL.md`, comments guide: `skill/references/post-comments.md`. Manifest enumerates all 295 package files including generated observation, CLI, extension manifest, LICENSE and package metadata; all hashes and the root import were verified. Manifest SHA256: `b2506fc199c39b41bda98fbf819b13d8ef3b72512677240d9b8a79e50d4726d7`. Synthetic validation reference: `.local/validation/dom-post-comments-898a12d97ca0.json`. Runtime source intentionally precedes this docs-only closure commit.

Reusable correction: a read capability must describe its actual observation/navigation/disclosure dependencies, independently of a neighboring mutation's activation requirements. The same root regression should use the weakest supported real host interface and prove both recovered read behavior and unchanged mutation refusal. Background paging also needs actual viewport progress rather than successful keyboard dispatch alone; the narrow existing thread scope and identity evidence can guard that movement without another parser or driver.

Parent-owned adoption copies this whole immutable package into its permitted runtime root, updates destination moduleURL, then invokes the original local-adoption script with this validation reference at a safe boundary. No real platform/account read or write occurred; no actor, ledger, private proof or active manifest was modified. Actual operational acceptance remains unverified by this developer task. No npm or website publication was performed, as requested. No source changes remain in the dirty original checkout.
