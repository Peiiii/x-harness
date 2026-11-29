# DOM-only post comments

contract-id: dom-post-comments-20261129; flow: bugfix; risk: L3; retrospective_state: pending.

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
| DPC-06 | true | not-run | Full local checks, implementation Review and pinned immutable package/Skill/manifest, precise safe push |

Design Review: passed for this bounded reuse path. Alternatives: simply dropping capability checks leaves background keyboard pagination unproven; adapting AX would create an unnecessary parallel observation contract. Existing DOM parsing plus a narrow guarded scrolling owner is the smallest complete supported chain. No API/type additions or unrelated creator/media repair are planned.

## Implementation Review and validation

Implementation Review: passed, zero findings. The old root failure was reproduced with a DOM-only synthetic host as needsCapability missing getAXState/click. The repaired root uses the same original PlatformThreadLikes and generated DOM observation/proof chain. Twenty-four new regression cases cover the real root, ordinary disclosure and viewport advance, full 2000-character body/authorIdentity blue/time, deduplication/processed IDs/unknown parent edges, original window proof persistence, partial checkpoints after a refused scroll, exact route/account/alert/anchor refusals, tail truth, and retained AX/non-thread behavior. No follow/unfollow source or guard changed. A native-like operation still fails its AX/click/press gate on the same no-AX host.

The scoped background scroll anchors the last observed eligible thread post, excluding recommendation rows, and moves the actual scrolling element without focus or keyboard. Existing maxPages/timeBudgetMs and root/identity/disclosure checks remain with their original owners. No browser write or account-level mutation is introduced. Full check:local passed: types, CLI/contracts, maintainability (1000 file/150 function/no cycles), format, generated observation, 1616 regular tests and 20 Skill examples. No network/journal code changed, so unrelated full-day network soak is not required. Actual platform acceptance is expressly outside this developer task.
