# Reach comments after an observed expanded long root

Flow: bugfix. Risk: L2. Reproduction: reproduce. Retrospective: completed; scoped learning and natural acceptance recorded. Plan: one implementation/validation/adoption batch.

## Boundary and evidence

A natural comments read produced three original windows at scroll positions 10, 552 and 1094, all still showing only the same expanded long root. It ended at the original three-page limit without reaching a reader comment observed in an earlier invocation. The current windows do not prove that the old reader comment still exists or remains visible, nor that loading would finish at a particular time. Those facts remain unknown.

The shared deterministic navigation gap is independently reproduced: scrollThreadPosts aligns a long exact root to its footer only when it contains twitterArticleReadView. The same complete expanded root without that Article marker advances one viewport instead. With three pages, a synthetic root longer than those pages hides the comment region. Real DOMPostPagination and PlatformThreadLikes assembly reproduces this boundary for both parsed and rendered-but-unparsed roots. Old behavior fails all three new cases. This is separate from ancestor expansion and from asynchronous page/readiness failures.

## Minimal design and Review

For an exact observed root timestamp and its unique visible article in the existing confirmed thread, align to that root's footer when its bottom lies below the viewport, regardless of the Article product marker. Root text is not a comment candidate, so traversing every body screen wastes the comment budget. Retain the existing route, account, unique primary-column/profile/time, alert, scroller and geometry checks. Other reply anchors and creator profile pagination retain their original behavior. Do not add requests, reads, activation, navigation, waits, timeouts, pages, APIs, policies or fallback selectors.

Change the original condition only. Synthetic geometry establishes the skipped-body behavior; assembled reader tests establish that the same original page budget can reach comments and still exclude unrelated recommendations. The unchanged integrity/refusal matrix covers wrong actor/route, duplicate/missing anchor, unknown root and stalled scrolling. Returning from scroll does not establish complete comment coverage; original pagination boundaries and proof remain authoritative. Scope Review: ready; no new abstraction or per-account patch is justified.

## Active contract LSC-1229

Parent: an enabled incoming-reply consumer can reach the comment region without spending its bounded page budget on its own long root. All IDs are Required.

| ID | Observable result | Status | Evidence |
| --- | --- | --- | --- |
| LSC-01 | Same long-root geometry fails before, then reaches the footer without Article markup | passed | Before 0/3, after 3/3; actual DOM-pagination/reader assembly reaches comments within the original page budget |
| LSC-02 | Exact-root integrity, ordinary replies and profile/AX paths remain unchanged; no extra reads/actions | passed | Shared DOM-thread matrix, native refusal/AX paths and root eligibility guards; existing request budget unchanged |
| LSC-03 | Types, formatting, generated output, applicable shared regressions and implementation Review pass | passed | Full check2024/2024, 74 directed cases and Node25 adjacent matrix passed; formatting/types/generated/Skill/maintainability pass |
| LSC-04 | Committed source pushed, release artifact replayed and adopted through the original consumer, preserving recipe and binding | passed | Source 622631c65aa36e9750fd09af3f7dd982be360940 pushed; committed release 321-file closure and fresh consumer factory import ready; original recipe unchanged; installed artifact Node22/25 each74/74; artifact f2e79ae44babfb28028f623787be24aa062787f19ce4ad0ddd51236b6a27acc1 |
| LSC-05 | Original next natural invocation shows actual loaded identity and comment-region progress; reply decision and public receipt are judged separately | passed | Original10:20 loaded622631c; scroll10→1216.5→1758.5 exposed the prior reader comment within the unchanged three-page budget; complete context and one public reply separately verified |

CCTX-1229 ancestor-read acceptance remains independent and pending until a qualifying natural context read exercises it. A no-candidate partial scan cannot close that contract or prove full business recovery.

## Implementation Review and scoped learning

Only the original root-scroll condition changes; exact identity and live DOM checks remain. The test fixture now distinguishes an expanded ordinary post from an Article while preserving identical geometry, and assembled readers require reaching the actual footer before comments appear. Both parsed and unparsed observed roots pass without changing their page budget. No open findings. Product-specific Article markup was an unnecessary restriction on a generic operation: reaching comments after a confirmed root. Root footer navigation and comment coverage remain different facts.

Installed at 09:29 Shanghai via the original SDK adoption helper. No service/browser restart, session replacement, account change or business wakeup. LSC-05 remains pending at the original next natural invocation, scheduled 10:20. The consumer retains the original private proof windows and artifact replay evidence. Public npm release follows the next related consolidated maintenance batch.

## Natural acceptance closed

The original10:20 invocation actually loaded the installed source/artifact and reached the previously missed reader comment within its unchanged three windows. The page-limit boundary remains partial/scopeComplete=false; this is not a full-comment-coverage claim. The original consumer then verified the direct parent and complete context, submitted once and obtained its original public receipt. No manual X inspection or artificial wakeup was used. LSC-01 through05 pass and this scoped navigation defect is closed. The earlier Article-specific geometry restriction is now covered by both synthetic paired fixtures and this natural ordinary-long-post result.
