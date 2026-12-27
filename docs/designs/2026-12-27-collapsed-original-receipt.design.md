# Collapsed original receipts and independent reader freshness

flow: bugfix; risk: L3; phase: validation; retrospective_state: recorded. Contract: FOLD-RECEIPT-1227.

## Observed cause

An original normal receipt waited for492 reviewed characters while the same account's actual card displayed194 characters and needsExpansion=true. The reviewed prefix matched the observed new own post; its full raw/normalized text could not match in the collapsed layout. Original candidate discovery also required the entire body and no expansion before it would read the observed detail. These two conditions excluded a valid collapsed candidate before full verification could happen. A different first-submission receipt still showed the preceding timeline after a client tab round trip; its independent read session lacked the submitting instance's in-memory reload ticket. Original action/input/intent identity stays with the consumer, never a new submission.

## Decision and boundaries

- Display readiness uses an escaped, whitespace-flexible64-codepoint reviewed opening hint. This is a signal only, never publication evidence.
- Existing original candidate discovery additionally permits exactly one own new ID whose collapsed body has at least64 normalized reviewed-prefix codepoints, on a fresh same-account observed page with finite observation time and only an absolute-time gap. This path requires an existing intent/unknown action and beforeIds. Use only its observed exact own permalink, once, through existing readPost with expansion. Revalidate fresh detail route/actor/observation order/ID, then the unchanged complete-body/native-time/asset/quote guards. Unexpected plain-original replies/quotes are rejected. No short, ambiguous, old, foreign or incomplete witness is chosen.
- An original receipt's same-account profile, just observed as a post view with explicit no-unsaved-editor evidence, may reload once before waiting for its short opening. This replaces the stale client-only round trip in that bounded path. No draft content is retained: the existing atomic post read reports a dirty-editor/media boolean. Pending edits block original refresh. All other navigation retains existing guards and behavior; no timeout extension, retry loop, user tab focus or permission change.

The ARIA/CSS candidate was rejected after live evidence failed it; see dom-post-readiness design. Do not conflate that synthetic discrepancy with this observed full-text/collapse condition.

## Acceptance

| ID | Required | Evidence | Status |
| --- | --- | --- | --- |
| FOLD-01 | true | Original natural locator492/card194/needsExpansion/prefix witness retained privately | passed |
| FOLD-02 | true | Immutable baseline fails both collapsed verification and clean independent-reader refresh; corrected real owners pass | passed |
| FOLD-03 | true | Wrong body/ID/actor/route/time/freshness/reply/quote, ambiguity and dirty-editor cases fail without submission | passed |
| FOLD-04 | true | Full1940 build/types/contracts/maintenance/generated/format checks and implementation Review | passed |
| FOLD-05 | true | Original scheduled recoveries actually loaded the pushed immutable SDK; both original unknown IDs/intents verified from full details without resend or search fallback | passed |
| FOLD-06 | true | Original natural new publication uses refreshed reader and completes public receipt in the same normal delivery | passed; later natural run |

Review: the partial prefix chooses a read target only. Detail scope and complete verification are independently required. One targeted expansion/read is bounded; failures do not grant another submission. Clean-profile reload has explicit current-account/current-page/observed-post/dirty-editor checks. Interactions and paused duties are unchanged. Packaging, installation and natural evidence are separate gates; offline pass is not business completion.

## Natural acceptance result

Both original scheduled recoveries loaded the immutable corrected SDK and verified complete own details while preserving their original IDs, intents and activations, without search fallback or resubmission. The next natural new publication did execute the bounded clean-profile reload and short hint, but its subsequent original profile inspection still contained only preceding posts; exact search also had no result. The initial public receipt remains unconfirmed. This fails FOLD-06: the refresh change does not guarantee immediate new-post visibility. It does not invalidate the separately observed collapsed-card repair, prove a platform rejection or permit a resend. Preserve the original action and next authorized scheduled verification; capture further provenance only through its normal operation. The remaining boundary is immediate post-activation visibility, not the already-fixed collapsed full-text predicate.

## Later natural acceptance

The installed successor includes the unchanged bounded hint/reload/expanded-detail logic and the later cooperative original deadline guard. A real new original publication completed full own-actor/body/new-ID/native-time/plain-original verification during its first normal scheduled delivery through the existing exact-search recovery; source/artifact identity was captured by the original usage log. A different new original first returned unknown and then settled through its original allowed later scheduled read, preserving its intent and activation without resubmission. These are observed acceptance cases, not synthetic messages or public test actions.

FOLD-06 now passes the stated same-delivery gate. Earlier failed observations remain valid, and success through exact search does not show that the profile exposed the new post immediately. Variable profile/search visibility and older interrupted unknowns remain separate residual boundaries. Full private proofs, scheduling inputs and timing stay with the consumer's runtime owner; do not publish account-specific operating data in this reusable SDK.
