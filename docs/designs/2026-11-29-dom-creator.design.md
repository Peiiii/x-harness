# DOM creator timeline support

contract-id: dom-creator-20261129; flow: bugfix; risk: L3; retrospective_state: pending.

An existing caller supplies a creator handle and bounded target/maxScrolls to readCreator on the existing background DOM host. After adopting a complete checked runtime at a safe boundary, it invokes the same API, inspects original author/body/absolute time/blue evidence and missing fields, then performs its own quality review. Partial or refused reads retain earlier observed posts and window proofs. This is source/package delivery only; the parent owns actual platform use and acceptance. No browser/account/proof/actor/state or active runtime is accessed or changed here.

## Owner and design

creator.ts owns the original collector. It currently requires getAXState, tab.scroll and locator.all in preflight and execution. Keep one collection loop and existing readProfile, readXObservation/readPosts/readXSurface, extras, exclusion, bounded offsets, timestamps and result projection. Introduce a cohesive CreatorDOMHost helper for actual host operations: optional AX synchronization, legacy AX expansion/scroll unchanged, and no-AX DOM navigation/window validation, unique exact-post expansion and guarded viewport scrolling. This is neither a new business layer nor a second parser/collector.

No-AX observations require the exact profile/timeline route, same account across all navigation and post windows, unique selected exact timeline tab, no alerts/state-check, and a confirmed profile handle. Valid target author/ID/permalink pairs are kept; foreign authors, reposts and pinned rows remain excluded. Missing absolute time/body or needsExpansion stay partial. Store the original no-AX windows within the original root proof. An expansion refusal is not retried; a read/scroll/identity failure preserves earlier target evidence and missing reasons. Existing AX hosts retain existing behavior and interfaces.

Reuse the existing finite DOM post scroll function, adding an explicit profile scope guard while preserving its existing thread arguments/guards. Only the unique original timestamp article in the exact profile, with canonical account navigation link and selected timeline tab, may anchor movement. No keyboard/focus or native write is used. The existing collector retains target/maxScrolls/stagnation/retained-DOM bounds; no full-history coverage is inferred. Default Posts and existing Replies selection remain distinct; navigate:false requires the selected exact route.

Alternative: dropping preflight alone still calls absent methods; a parallel creator reader would duplicate filtering/state and future fixes. Repairing host operations beneath the one original loop is the minimum complete chain. Design Review: passed; no public API/variant, dependency or platform-write change.

## Active acceptance

| ID | Required | Status | Evidence |
| --- | --- | --- | --- |
| DCR-01 | true | passed | Exact root no-AX/scroll/all failure reproduces, then same host returns a bounded author timeline |
| DCR-02 | true | passed | Original full text/author/blue/time, filtering/dedup, target and maxScrolls behavior preserved |
| DCR-03 | true | passed | Actual synthetic DOM viewport moves without focus; wrong route/account/tab/anchor/alert refuses |
| DCR-04 | true | passed | Partial windows, expansion refusal and interruption keep original target metadata/proof; unknown time/body stays unknown |
| DCR-05 | true | passed | Existing AX, Replies selection, history and unrelated mutation safeguards remain compatible |
| DCR-06 | true | not-run | Types/full checks/Review, exact push and complete immutable runtime/Skill/manifest |

## Implementation Review and validation

Review passed with zero findings: original collector/filter/state ownership retained, DOM/AX dependencies separated, exact profile-header identity plus selected route/account checked, unique observed author/permalink expansion guarded, and all original windows retained. The no-AX loop captures targets before expansion, so obscured clicks or an interrupted expansion/read cannot discard already observed target metadata. Connection diagnostics and visible alerts remain in the original proof/result missing contract; unknown times/text remain partial. Like/follow/unfollow mutation source and unknown state were unchanged.

The committed previous 972e547 package reproduced the exact root needsCapability getAXState/scroll/all failure on the same synthetic DOM-only interface. Twenty-four new cases cover root Posts/Replies, target/scroll bounds, full bodies and blue/author/time evidence, account/route/tab/header/permalink guards, literal synthetic DOM scrolling without keyboard/focus, obscured and interrupted expansion, metadata interruption and late visible content. Full local check passed: 1640 regular tests, 20 matched Skill examples, source/CLI/contracts types, format, generated observation, maintainability and dependency-cycle checks. Existing AX creator, history, comments and mutation regressions passed. No network/journal changes; full-day network soaks are unrelated.
