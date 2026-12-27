# Original search receipt: recover missing native publication time

flow: bugfix; risk: L3; phase: completed; retrospective_state: recorded. Contract: SEARCH-NATIVE-TIME-1227.

## Reproduction and boundary

An operating receipt identified one own post and its complete body, but only a relative native timestamp was available. The search collector correctly rejected the incomplete source. Its bounded diagnostic retained the exact observed primary URL/ID, author, body length and `missing: ["datetime"]`. Original timeline verification already reads a uniquely observed post's detail to obtain native absolute time; automatic search recovery did not use this capability. A synthetic fixture through the real collector and original verifier reproduces before=false with no detail read. Operating artifacts remain private to the consumer.

Use the same existing readPost dependency once, after a trusted exact search has no complete sources and exactly one diagnostic candidate whose only missing field is datetime. A diagnostic is a navigation witness, never publication evidence. The returned detail must be fresh, same actor, exact observed route/ID, no uncertainty or alerts, and observed no earlier than the search. Its fully observed post then passes the original body/author/new-ID/beforeIds/absolute date/precision/intent-window/asset/reply/quote checks. A failed or still incomplete detail stays unverified; no retry or activation is added. Preserve both search and actual detail provenance. All behavior is internal to the existing root verifier; callers and duty definitions are unchanged.

Adjacent review finding: source projection discarded quote metadata before the verifier could reject it. Preserve the existing observed quoteSource/quoteCards fields so the original quote guard remains effective on both complete search and recovered detail paths.

## Alternatives and review

- ID-only date fallback was rejected. X documents timestamp-bearing IDs ([X IDs](https://docs.x.com/fundamentals/x-ids)); the original layout is public ([IdWorker](https://github.com/twitter-archive/snowflake/blob/b3f6a3c6ca8e1b6847baa6ff42bf72201e2c2231/src/main/scala/com/twitter/service/snowflake/IdWorker.scala)). This repair keeps the existing independent native absolute-date contract and existing ID/date consistency checks.
- Longer waits, repeated searches, refreshing or resubmitting an unknown do not repair the missing search/detail handoff.
- Globally navigating every incomplete source would increase reads. This fallback is restricted to one own candidate after an original submission, only after the existing search. Baseline/prepared/non-original/media/quote cases retain the existing no-search boundary.

Design review: one bounded read of an already-observed exact target; the authoritative detail is revalidated independently. No ledger/schema/actor/approval/activation change, no dependency on a business organization, no generated timestamp or fabricated proof reference. Read errors retain their original message; partial diagnostic fields cannot satisfy receipt checks. Existing canonical-worktree WIP is protected in an isolated source checkout.

## Acceptance

| ID | Required | Evidence | Status |
| --- | --- | --- | --- |
| TIME-01 | true | Same collector/verifier fixture fails before and verifies after one exact detail read | passed |
| TIME-02 | true | Baseline/prepared/foreign/stale/ambiguous/other gaps cause no read; bad details never verify; quote fields survive projection | passed |
| TIME-03 | true | Build, types/contracts, full relevant suite, maintainability and implementation Review | passed |
| TIME-04 | true | Source pushed, immutable SDK adopted through original consumer mechanism, original scheduled input and receipt keep original IDs | passed: original scheduled post entered exact-detail recovery and verified |

Only private/local replay is authorized as an additional test. Live acceptance follows the original natural schedule without new messages, posts or X probes. Installing a candidate is not equivalent to closing natural adoption; absent a recurrence, retain that boundary explicitly.

## Implementation validation

The unchanged baseline fails the first synthetic end-to-end collector/verifier case (false instead of true, zero detail reads). The fix passes87 directed cases and the full1881-case check:local gate, including build, declaration/contracts, generated reader consistency, formatting, Skill budget and maintenance limits. No generated timestamp or altered time/date guard was added.

Implementation Review: a diagnostic only selects an exact observed read target. Page uncertainty, loading/failure, missing observation time, additional matches/gaps, foreign author, beforeIds and multiple candidates stop before the read. The fresh detail independently binds actor, exact URL/ID and observation order, then the same original matcher checks full body, native absolute date/precision, intent window, parent, quote and assets. Wrong data remains unknown. Detail errors are retained and receive no in-call retry. Source projection now preserves observed quote metadata so the existing guard cannot silently disappear. No remaining implementation finding.

The consumer's existing adoption mechanism accepted the immutable SDK after checking its complete manifest and import closure; all43 installed cases passed under its actual Node runtime. Captured operating-boundary replay changes zero detail calls to exactly one original observed target. The offline callback deliberately returns an error, so that replay remains unverified and fabricates no native detail. Four isolated release setup/update/closure tests also passed.

Initial scheduled verification recorded the source identity but stayed unknown on a separate empty search. A later original scheduled publication entered this exact missing-time branch: publicRecovery retains the observed search, exact native detail URL/ID, same actor, observedAt and scopeConfirmed=true; its original public receipt verified the same action. The consumer separately reconciled every currently due original publication to unique public receipts without resubmission. TIME-04 is passed; private operating receipts and identities remain with the consumer. This closes the missing-time handoff contract, not the independently recurring profile-content timeout or search visibility delay. Installing an artifact or a completed programme never replaces a verified public receipt. npm publication is not claimed: registry identity currently returns401; consolidate the verified reader bundle when publisher access is available.

Retrospective: keep diagnostic navigation witnesses separate from publication evidence and reuse the existing exact-detail reader across recovery paths. Preserve quote fields through projection so the original rejection rule remains effective. Readiness observations and normal empty-search messages need their own faithful evidence; neither a search miss nor a technical check permits resubmitting an unknown.
