# Expand observed conversation ancestors before accepting context

Flow: bugfix. Risk: L3. Reproduction: reproduce. Design: required. Plan: one implementation/validation/adoption batch; no separate plan file. Retrospective: completed; scoped learning and natural evidence recorded.

## Problem and scope

An authorized incoming-reply consumer reads an observed reply with `expand`, `includeContext`, and `includeThread`. The target reply is complete and its parent is present, but the parent body is collapsed. `PlatformTargets.handleReadPost` expands only the target, then returns `conversation-context-incomplete` because that parent still needs expansion. Reading the same reply again cannot resolve it. The observed failure is distinct from earlier article-read timing failures.

Synthetic nearest-boundary reproduction uses a complete child, a uniquely identified collapsed parent, and the real `DOMPostExpansion` class. Before the fix the expected complete context fails, with no ancestor expansion. Private operational evidence remains with the consumer; no real actors, IDs, or receipts enter this repository.

The final result is a complete, evidenced context for a qualifying reply, or an honest incomplete result if an ancestor cannot be confirmed/expanded. Existing incoming-reply business judgment and real submission/receipt still decide whether a reply is made. Neither a passing read nor a build proves public delivery.

## Minimal path and choices

Reuse the existing `expandPost` operation. Within the already observed conversation window (at most five posts), inspect only collapsed ancestors preceding the unique target. Confirm an ancestor's exact identity and its link from the next child; when the link is absent, use the existing exact `replyTargetId` observation to confirm it. An explicit conflicting link is not repaired by guesswork. Scope the current observation to that one ancestor before calling the existing native expansion guard, reread readiness, and reread the same conversation window. Each ancestor is attempted at most once, at most four attempts. Keep existing wait/deadline behavior; do not increase timeouts or add retries.

The final existing context checks consume the fresh window and still require complete body/author/time and target-parent evidence. Ordinary complete-context reads and `expand:false` retain their existing calls. Missing expansion capability leaves the old incomplete result. Real expansion failures remain failures through the existing read classification.

Caller-side merging of an old root body into a different live reply observation is rejected: it would create a second context/proof path and introduce freshness/identity ambiguity. Navigating to each ancestor, rereading the whole feed, more pages, a new cache, new API parameters, and per-account patches are unnecessary.

Integrity boundaries: exact route and signed-in actor remain unchanged; unique target and parent IDs, valid author and original primary link are required. Wrong route/account, duplicate IDs, conflicting parent, identity drift or alerts must not lead to a click or to a complete result. A failed or still-collapsed reread cannot become successful merely because an expansion command returned.

## Active acceptance contract CCTX-1229

Parent goal: existing enabled incoming-reply duty can read necessary parent context and continue its original permitted business flow without manual repeated prompting. Current revision: 1. All IDs below are Required.

| ID | Observable result | Status | Evidence |
| --- | --- | --- | --- |
| CCTX-01 | The original collapsed-parent boundary fails before, then accepts the freshly expanded parent through exact native expansion | passed | Original boundary: baseline 0/1; fixed exact native and DOM-snapshot expansion succeeds |
| CCTX-02 | Route/actor/identity/uniqueness/parent conflicts refuse unsafe expansion; failure or remaining collapse stays incomplete | passed | 23-case context matrix: identity, route, actor, parent conflict, capability absence, refusal and stale expansion acknowledgement |
| CCTX-03 | Already complete/no-context/expand-disabled paths add no reads; bounded ancestor work adds no navigation/search/activation/retry loop | passed | Three reads for ordinary complete context, one for opt-out; four ancestors maximum and one attempt each; only expandPost actions |
| CCTX-04 | Public API assembled read and real native expansion cooperate; compiled artifact works on supported Node versions | passed | Public business API + actual DOMPostExpansion class; compiled Node 22 and 25 matrix 23/23 each; release artifact replay still part of CCTX-06 |
| CCTX-05 | Applicable formatting, types, generated/maintainability gates and regression tests pass; implementation Review has no open finding | passed | npm check: 2020/2020, types/CLI/contracts/format/generated/Skill passed; final extra parent-conflict test in 23-case matrix; maintainability passed |
| CCTX-06 | Exact committed source is pushed, built with license/source provenance, installed via original consumer adoption, and actual loaded identity is checked | passed | Source 2ad3d540ce8508b49d6895ec14793c1f4141b0ac pushed to main; committed release build and installed artifact replay 23/23 on Node 22 and 25; 321-file closure checked; original recipe path/hash unchanged; fresh consumer resolver/import reports the exact source and artifact c899ff6db3431fc4243b537239d780ba794607fcbdef7bb35c0afa8d1013ec56 |
| CCTX-07 | Original next natural incoming-reply input reads the previously collapsed parent completely; any public reply is separately verified from original receipt | passed | Original10:20 schedule loaded successor622631c, expanded the exact parent under the child read, returned complete context, and made one publicly verified reply; original consumer proof/usage retained privately |

Golden chain: existing observed child → same live conversation and actor → exact parent expansion → fresh full context → normal consumer decision → original authorized reply/receipt if qualified. Refusal chain: conflicting/ambiguous parent or account/page drift → no unsafe click → incomplete/failure, preserving original IDs and intent. No manual background probe or artificial wakeup is used to claim natural acceptance.

## Design Review

The change belongs to the existing common `readPost` owner; native expansion already supports an exact parent observed on a child route. No new public abstraction or parallel business state is needed. Conditional clicks require stricter confirmation than list adjacency. Capability absence and still-collapsed output remain incomplete, preserving old callers. The window bounds the new work; readiness uses the existing limits. Synthetic boundary validation, artifact adoption, and original natural business acceptance remain separate. Design ready; implementation may proceed. Public npm release follows the existing maintenance cadence; this blocking consumer may use a verified local build immediately, without claiming that it is an npm release.

## Implementation Review

Common owner only: ancestor work is conditional and uses existing exact single-post observations and native expansion; no new exports, storage or business policy. Explicit parent conflict/absence now cannot be accepted by the includeThread confirmation branch. Both native-time-anchor and ordinary DOM-snapshot controls are assembled in tests. Remaining collapse and changed route/actor return incomplete; actual expansion errors are persisted by the existing public read error path. Ordinary complete context keeps its three observations. Each additional ancestor is bounded by the original five-post window and existing readiness limits. No findings after the fault matrix and final diff review.

Software validation does not close CCTX-07. The real X interaction is reserved for the original natural invocation; no manual browser or public-action probe was used.

## Delivery and scoped learning

The fixed source was installed through the existing consumer adoption path at 08:43 Shanghai, 2026-12-29. Server, node, browser extension, session/native bindings, account and business definitions were unchanged. Private artifact validation and loaded identity are retained by the consumer under its dated conversation-context-recovery evidence directory. No npm publication is claimed; the next relevant consolidated release remains the release owner.

A context-complete reader must handle the completeness of each verified ancestor, not just the requested target. A nonempty parent ID is insufficient to establish an exact parent relation. Both conclusions are now covered at the shared reader boundary with the real native expansion class and public API/proof path. The original external conversation has not yet been exercised by the next natural invocation; CCTX-07 and parent business acceptance remain open.

09:20 natural follow-up: the original consumer actually loaded source2ad3d54 and its matching artifact, but the partial comments scan exposed no candidate, so no ancestor-context request exercised CCTX-07. It remains not-run. A separately reproduced root-scroll restriction is fixed by [LSC-1229](2026-12-29-long-post-comment-scroll.design.md); its installed successor622631c retains this context implementation and replays all23 context cases as part of its74-case artifact matrix. Do not infer a public reply or context acceptance from either install or no-candidate scan.

## Natural acceptance closed

At the original10:20 schedule, the consumer loaded successor622631c and its verified artifact. The same previously incomplete child/parent context became complete after an observed expandPost in that exact child-read call. A single submitReply produced a new own reply with matching text, original parent, native timestamp and public receipt. No inspection probe, artificial input, session replacement or repeated submission was used. CCTX-01 through07 are passed; this scoped reader fix is closed. The partial comment coverage is not generalized to complete coverage. An independent consumer stale-input bookkeeping defect was found during the audit and separately addressed by the consumer/control owners; original evidence is preserved. Other historical read timing failures remain outside this proven fix.
