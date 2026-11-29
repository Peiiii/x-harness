# Follow discovery viewport progress

contract-id: follow-discovery-viewport-20261129; flow: bugfix; risk: L3; retrospective_state: completed.
Goal: a bounded discovery call continues through unchanged cached person rows while its original guarded viewport is demonstrably advancing, until new rows become available or its existing read/window boundaries stop it.

Source: delegated consumer acceptance, 2026-11-29. Synthetic structural facts only: viewport 771, list/document extent 4172, initial 10 rendered rows, two ordinary five-row windows, 0.8-viewport scrolls that can retain those same ten DOM rows across several real advances. Treating both repeated offset windows as permanent stall loses row 11. Actual actor/browser/ledger/proofs remain with the consumer. The already running unfollow binding is not part of this repair.

The original guarded DOM advance already observes one exact scope/actor/anchor and the actual scrollTop change. Carry that finite nonnegative `viewportProgress:{from,to}` witness through the original DOM action result, PlatformTargets read result, original proof and compact typed readPeople projection. No new driver, browser read, persistent cursor, scrolling policy, scheduler or actor binding. Publish progress only after the existing fresh destination read agrees on exact route/account and has no warnings. An equal from/to is evidence of stationary advance; absent/malformed/regressive metadata stays unknown. No generic action success flag is progress proof.

Discovery counts stationary *advance attempts*, not each offset page. New people or a proven forward viewport resets that counter. Cached offset 0/5 windows in the same viewport do not consume another stall. Two evidenced stationary advances may stop; unmeasured movement stays unknown and remains bounded by the original maxWindows and night/permit checks. All results keep complete:false, original proof refs, filters, deduplication and requiresReview. Advancing does not fabricate newly observed candidates or full-list coverage.

Propagation: scrollPeopleList → DOMEditing nextPeople value → DOMXBrowser.act → PlatformTargets.readPeople (scope/freshness guards) → GrowthReading original proof/decision → results.readResult whitelist → ReadResult optional numeric progress → FollowDiscovery. Existing native/AX paths without a numeric witness omit it rather than inventing movement. No OperationKind or stored action schema changes.

Design review: passed. Using the original advance witness is smaller and more accurate than another DOM collector, larger jumps, an arbitrary repeat allowance or assuming a successful keyboard call moved the viewport. Required golden path is a root factory + real FileRoundStore + original platform/DOM port synthetic fixture: initial ten rows remain cached through multiple measured advances; later row 11 appears and is retained within maxWindows. Static, unknown/malformed, warning/wrong-route/account and midnight cases remain bounded and partial.

| ID | Required | Status | Evidence |
| --- | --- | --- | --- |
| DP-01 | true | not-run | Original numeric advance reaches compact root read/proof without a parallel driver |
| DP-02 | true | not-run | Cached first ten rows survive multiple genuine viewports and later include row 11 |
| DP-03 | true | not-run | Stationary/unknown/warning/scope/night/maxWindows remain bounded and partial |
| DP-04 | true | not-run | Types/regular tests/Review/pinned complete package and source push; old unfollow binding unaffected |

Unknown/malformed advance evidence breaks a stationary proof streak; it is never treated as zero movement. Offset reads do not independently alter the advance streak. The original window cap and per-read night gate remain the final bound for unknown movement.

## Active acceptance ledger

| ID | Required | Status | Evidence |
| --- | --- | --- | --- |
| FDV-01 | true | passed | Root factory/FileRoundStore/original DOM scroll assembled test: 11 windows, four 616px moves, 15 unique people including row 11; old source stalls at ten |
| FDV-02 | true | passed | Original from/to delta reaches root readPeople; account change rejects the window, malformed/missing movement stays unknown |
| FDV-03 | true | passed | Nine new cases plus original discovery/window/list refusal cases; maxWindows, night boundary and complete:false preserved |
| FDV-04 | true | passed | 1572 regular tests, 118 pinned-package tests, 4 release cases, 19 Skill examples, pushed source 255e74003974 and verified 286-file immutable manifest |

Design review: passed. The minimal chain reuses the original guarded scroll result and original read proof. There is no new driver, extra browser observation, list-completeness inference or running-binding replacement. A missing witness stays unknown; account changes invalidate the original window. The field is additive optional read evidence, not another state owner.

## Validation and implementation Review

`npm run check:local` passed: 1572 regular tests, TypeScript build/CLI/contracts, formatting, maintainability, generated observation and 19 compiled Skill examples. Nine new tests cover cached rows across multiple viewports, the original total read cap, root witness projection, stationary/unknown/malformed movement, actor change, offset-window counting and unknown interruption of a stationary proof streak. The original cached-ten-row root trigger fails before the repair; the unknown-interruption regression also exposed and corrected an interim stale streak.

Findings: none after correction. Review traced scrollPeopleList numeric facts through DOMEditing's original action result, PlatformTargets' fresh same-account window, GrowthReading's original proof and the compact read whitelist into discovery. No extra observation, driver, topology, account policy or ledger state is introduced. Metadata is optional read evidence; absent/invalid evidence does not become zero movement. New DOM rows also reset the streak. Existing target, account, alert, native/DOM scroll, night and total-window boundaries remain. Unfollow source and its already-running bindings are untouched. The full package/manifest and source push remain the final delivery item.

## Delivery and retrospective

Matched runtime source: `255e74003974272d69a863e1477cc1faa365c765`. Complete immutable package: `.local/runtime/follow-discovery-viewport-255e74003974/`; schema-1 SHA-256 manifest: `manifest.json` inside it; validation: `.local/validation/follow-discovery-viewport-255e74003974.json`. All 286 closure files were enumerated/hashed and the package root imported successfully. The pinned package passed 118 assembled cases and all four release/CLI cases, after the 1572-test regular source check and 19 Skill examples. Source branch `codex/guarded-unfollow` is pushed; final source/record synchronization uses ordinary fast-forward main delivery.

`retrospective_decision: updated-original-owners`. The verified increment is distinguishing cached-row pagination from actual viewport movement at the original producer/projection/discovery boundaries. Unknown evidence cannot stand in for a stationary viewport. The original driver, total window cap, night gate, exact scope/actor/refusal rules, local proof owner and partial coverage semantics remain authoritative. No broader workflow instruction or parallel progress state is added. All delegated SDK/source/build acceptance IDs passed; actual new-list-window acceptance remains with the consumer. This new matched build is for independent discovery adoption at a safe read boundary; an already-running unfollow instance is not rebound or modified. npm/website remain for consolidated public release after consumer acceptance.
