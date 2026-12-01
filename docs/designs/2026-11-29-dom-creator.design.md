# DOM creator timeline support

contract-id: dom-creator-20261129; flow: bugfix; risk: L3; retrospective_state: completed.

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
| DCR-06 | true | passed | Types/full checks/Review, exact push and complete immutable runtime/Skill/manifest |

## Implementation Review and validation

Review passed with zero findings: original collector/filter/state ownership retained, DOM/AX dependencies separated, exact profile-header identity plus selected route/account checked, unique observed author/permalink expansion guarded, and all original windows retained. The no-AX loop captures targets before expansion, so obscured clicks or an interrupted expansion/read cannot discard already observed target metadata. Connection diagnostics and visible alerts remain in the original proof/result missing contract; unknown times/text remain partial. Like/follow/unfollow mutation source and unknown state were unchanged.

The committed previous 972e547 package reproduced the exact root needsCapability getAXState/scroll/all failure on the same synthetic DOM-only interface. Twenty-four new cases cover root Posts/Replies, target/scroll bounds, full bodies and blue/author/time evidence, account/route/tab/header/permalink guards, literal synthetic DOM scrolling without keyboard/focus, obscured and interrupted expansion, metadata interruption and late visible content. Full local check passed: 1640 regular tests, 20 matched Skill examples, source/CLI/contracts types, format, generated observation, maintainability and dependency-cycle checks. Existing AX creator, history, comments and mutation regressions passed. No network/journal changes; full-day network soaks are unrelated.

## Delivery and retrospective

Source runtime commit: `e820b08161ab20bb0313ad206e3988241eb24634`, based on `972e5473324fdd83c77c6aa528ae1b58e1dabb8b`. Committed-source release build produced the complete 0.2.76 runtime with matched Skill; 209 pinned-package and 4 release artifact tests passed. Source immutable package: `.local/runtime/dom-creator-e820b08161ab/`, 297 files fully hashed, including generated observation, CLI, extension manifest, license and package metadata. Root module import and the independent consumer copy were verified. Consumer destination name: `x-dom-creator-e820b08161ab`, validation name: `x-dom-creator-e820b08161ab-validation.json` (both under the consumer's original local runtime root). Consumer manifest SHA256: `4cba9f3ce15a05159063dd58c3dba8fb1be53c0f1a9aa2426e2195c54317c73a`. Source validation: `.local/validation/dom-creator-e820b08161ab.json`. This docs-only closure commit intentionally follows the runtime source commit.

Reusable correction: host requirements must follow the concrete operations used by one original collector, not permanently assume AX/native scrolling or convenience locator enumeration. Preserve the established filtering/state owner and replace only host operations with supported guarded DOM operations. Capture valid target metadata before optional expansion so a refused click or interrupted read remains recoverable from the original proof. A known profile handle argument alone is not header identity evidence; expose and reuse the already computed exact visible header identity fact. Profile timeline selection is independently required and checked again before a viewport change.

No private consumer proof, credentials, account state, real browser or platform was accessed. Only the new complete runtime directory and synthetic validation copy were added to the consumer; adopted bindings/manifests, original actors and ledgers remain untouched. Parent owns safe-boundary adoption and actual root acceptance. No npm/website release was performed, as requested. The original dirty source checkout was not changed; all source work is isolated and precise ordinary main/branch delivery applies.
