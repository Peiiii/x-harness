# DOM post readiness and accessible role mismatch

flow: bugfix; risk: L2; phase: candidate rejected; retrospective_state: recorded. Contract: DOM-ROLE-1227.

An original publication receipt timed out waiting for an accessible article while its existing same-route account inspection recorded seven DOM articles. The installed locator excludes aria-hidden ancestors from role queries; the DOM reader uses actual article layout. A synthetic layout-visible article under aria-hidden reproduces this discrepancy using the consumer's actual locator code: role isVisible=false, CSS isVisible=true, reader renderedArticles=1. With the same actual locator and SDK navigation, the old SDK times out; the corrected SDK completes without inspection or retry. This fixture is not a claim that the live ancestor's ARIA attribute was captured: its exact role/style flags were absent from the original witness. Preserve that causal limit until original natural acceptance.

DOM read readiness now uses one shared article CSS locator with visible filtering before first/nth, across target/profile, refreshed candidate, ancestor, new-card and thread window waits. Keep exact URL/ID/ancestor/text/exclusion/offset guards, existing timeouts and subsequent author/body/native-time/quote/asset verification. Role-based interaction controls are unchanged. This is not a new publication acceptance condition or a resend. Extend the existing bounded timeout witness with at most eight article role/ARIA/style observations, in its original atomic evaluation only.

Do not increase timeout, close UI/popups, reload repeatedly or manufacture a public probe. The consumer's normal original schedules own live acceptance. Legacy test fixtures expose their already-visible article pool under role queries; a shared test-only adapter adds the corresponding CSS pool while preserving their target, text, exclusion and wait behavior. The new visibility regression uses the actual SDK directly, and the private installed-locator replay is independent of that fixture helper.

| ID | Required | Evidence | Status |
| --- | --- | --- | --- |
| DOM-01 | true | Actual installed locator reproduces role/DOM predicate mismatch; no platform request | passed |
| DOM-02 | true | Same SDK navigation before fails, after succeeds on that fixture; exact target and failure guards regress | passed |
| DOM-03 | true | Build, types/contracts, generated consistency, full1902 tests, formatting, maintainability and Review | passed |
| DOM-04 | true | Immutable installed build used by original scheduled input; public receipt keeps original identity and verifies | failed: same timeout after adoption; actual eight DOM articles had ariaHidden=false and visibility=visible |

Review: no interaction, submission, actor or business policy is added; visible filtering precedes indexing, strict targets still scope their own article. Existing failures keep their original name/code, cause and bounded witness. Offline paused-role coverage is not authorization to resume those duties. A source check or an installed hash alone cannot close DOM-04.

The original natural acceptance falsified ARIA exclusion as the live cause. Revert the CSS-locator candidate and its test-only adapters; keep the bounded role/style witness. Article count alone omitted the actual locator's target/text condition: refreshed-original waits can require the entire reviewed text. Capture the real predicate and bounded raw/normalized text matches in the existing inspection before making another readiness change. The original input/action remains unknown and must not be resubmitted. The offline discrepancy is valid in its synthetic context, but does not justify claiming the operating fault repaired.
