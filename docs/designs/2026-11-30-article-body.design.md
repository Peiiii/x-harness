# Exact visible X Article body

Flow: standard. Task type: feature. Risk: L2 read behavior. Design-document: required; plan: not-required. Retrospective: completed.

## User result and evidence

An operator opens an already observed public post using the existing root readPost({expand:true}). Ordinary posts already return an exact body. An X Article currently confirms public ID, author and time but returns body:null despite a visible full reading view. The operator needs its actual text to decide whether the author is worth reading; a title or card preview cannot satisfy that decision. The consumer retains its original account, actor, action IDs and pending records.

The existing readXSurface supplement in src/browser.ts owns canonical bodies. Extend this owner without a new API, journal, navigation, network extraction or business reader. A targeted live structural diagnostic found twitterArticleReadView, twitter-article-title and twitterArticleRichTextView inside the exact permalink article. Real identifiers and browser proofs remain exclusively in the private consumer.

## Frozen design

After the existing unique permalink-article match, retain ordinary tweetText behavior. With no ordinary text, accept exactly one visible full Article reading view outside quote links, containing exactly one visible nonempty title and rich text body. Return title, a blank line, and rendered rich innerText; this preserves visible block/code formatting. Multiple views, missing title/body, duplicate titles/bodies, quote previews or mixed ordinary/Article text remain null. Never use an article card, whole page text, hidden application data or title-only fallback.

Minimum path: root readPost → existing atomic observation → existing body supplement → same full result/proof → operator reads actual article and makes a separate candidate decision. Existing identity, alert, expansion and absolute-time gates still determine root completeness. No follow permission or approval is inferred from successful reading.

Golden acceptance: replay the formerly failing public target through the adopted root reader, obtain the same ID/author/time plus visible title and full text, then resume ordinary candidate review without modifying any action. Missing or ambiguous structural fixtures must keep body null; existing ordinary-post canonicalization must remain unchanged. AI performs install, validation and adoption; no new manual user step.

## Design review

Passed before implementation. Exact permalink scoping and full-view selectors distinguish a preview from the body; visible rich innerText avoids destroying paragraph/code boundaries. Synthetic positive, hidden, quote, duplicate, mixed and missing cases cover accidental completeness. The change is local and stateless; no abstraction, transport or data migration is justified. Delivery uses a verified local build before the next consolidated npm release. Public source integration and consumer runtime identity must both be verified.

## Design review

Passed before implementation. The exact permalink match remains the boundary; duplicate view/title/body, quote previews, mixed ordinary/article text and missing/empty content must remain unknown. Only observed DOM text is read. No public variant, writable state, navigation or recovery protocol is introduced. The standard path is the smallest existing owner; no parallel reader is needed.

## Validation and implementation review

Local check passed: maintainability, formatting, TypeScript SDK/CLI/contracts, build and generated observation consistency, Skill checks, and 1,672 tests. Thirteen synthetic Article cases cover preserved paragraphs/code plus twelve refusal boundaries. Existing canonical body tests now return only elements matching their requested selector. Source and generated supplement were reviewed together: no identity, time, action, write, recovery or persistent-state gates changed. Findings: none. Live root read and verified consumer adoption remain required for delivery.

## Acceptance and review

Design review: passed, no findings. Scope is one canonical-body owner, exact original permalink binding and existing root read result. No new public method, persisted state, network extraction or account write is needed. Whole-page text would lose authorship boundaries and is rejected. Card-preview text remains insufficient. Mixed ordinary/Article text is ambiguous and stays null.

Implementation review: no findings after source/generated diff and synthetic boundary inspection. Thirteen Article cases cover full text, hidden/quoted/preview/wrong-ID and duplicate/missing/empty/mixed containers. Existing canonical mentions/URL reconstruction stays on its original path. No runtime dependency or credentials are added.

Validation: check:local passed (1,672 tests, maintainability, format, source/CLI/contracts types, build, Skill and generated-observation checks). A background root read of the original visible Article returned fresh:true, complete:true, matching public ID/author/time, title and full rich text. This proves text extraction for the observed full reading view; it does not verify embedded images or the author's technical claims. Consumer verified-build adoption passed through its normal reading factory and the same original root read returned the full body again. Source commit 690ffb4 is on origin/main. No npm or website release is required for this necessary local capability repair under the maintenance cadence.

Delivery: existing root readPost remains the usable entry. No caller migration is needed. A verified local build is installed in the consumer; existing actor, store and original owned background tabs are reused. Existing write bindings are preserved until their next safe boundary. This is a text-read capability result, not a business follow result or a guarantee of access to unavailable/paywalled Articles.

Retrospective decision: no-increment for shared process rules. The existing owner and targeted diagnostics were sufficient; the missing content surface is now covered by synthetic positive and negative regression cases. This capability fact and its limits stay in this design rather than a new global rule. Development result complete; consumer business duty remains open.


## 2026-12-16 compact reply Article card

flow: bugfix; risk: L3; stage: completed; retrospective: completed.
A real full Article was read, but its reply card shows only about 98 normalized characters. The existing Article reply matcher requires the first 120 characters, so it refuses before submission despite the original observed title, body and recipient. Independently, the public readPost projection omits the existing typed articleTitle field; preserve the actual observed field instead of inferring a title from the first line of arbitrary text.

Retain the existing 120-character match. For a shorter card require exactly one explicit standalone Article marker, the independently observed exact title, a trailing clipping marker before the recipient line, at least 80 matching normalized characters overall and 40 body characters beyond the title. Compare the entire displayed excerpt as a prefix of the observed full body. Never accept a bare title, caption, ordinary post, ambiguous card, changed excerpt, wrong parent/recipient or async mutation. No new reader, request, timeout, retry policy or expected-text replacement. Design review: approved as a narrow distinct Article surface with preserved identity and submission gates.

ARTICLE-CARD-01: old full-platform synthetic compact-card preparation and public-result title tests fail; new tests pass and reject all listed negatives. ARTICLE-CARD-02: supported hosts, adjacent Article/composer/result cases, types/build/format/generated limits and implementation review pass. ARTICLE-CARD-03: freeze/adopt the tested SDK via the existing owner; the original proven pre-submit action must recover through the natural queue with exact parent-child public proof and readable platform report. No unknown replay or acceptance prompt. Current status: pending.


ARTICLE-CARD-01/02 pass: the old compact-card and result-projection regressions fail as expected; 136 adjacent checks pass on both supported local hosts, all 1780 fast regressions pass, and source/CLI/contracts types, build, focused format, generated consistency and maintainability pass. Implementation review: no open finding; explicit observed title and Article marker, full displayed excerpt comparison, minimum independent body length, actor/parent/recipient and async rechecks retained. Private replay uses the actual title from the saved original full-read proof, not a title inferred from arbitrary source text; old preparation refuses, new isolated preparation submits once. Natural adoption and original public receipt remain pending.


Natural attempt after adopting the compact-card repair passed preparation and invoked submission, but both its original and immediate read-only verification returned a page-limited Article window without a unique public child. This is retained as an unresolved outcome, not a success. The original action is now unknown and must never be requeued or resubmitted.

ARTICLE-CARD-04 (required): a separate synthetic scrolling defect is reproduced: when an already rendered reply below a long root becomes the pagination anchor, the existing root-only jump is bypassed and a small viewport increment may never reach the replies within the three-page read. Bring the exact observed timestamp's article into view when it lies below the current viewport, then continue the same bounded step. Root/account/route/unique-anchor checks and profile-timeline behavior remain; no new request, keyboard focus, page cap or timeout increase. The previous long-root test only covered the root as anchor. The missing fixture must fail at a small increment on the old implementation and pass at the actual anchor on the new one. This is a plausible real recovery explanation, not a captured measurement of the original DOM geometry; actual same-ID read-only public verification is still required.


ARTICLE-CARD-04 software review: the new below-fold observed-reply fixture fails before repair (only a small increment), and passes after the exact anchor is brought into view. Existing long-root, identity/refusal/ambiguity/route checks and profile behavior pass. 154 adjacent cases pass on both supported local hosts; 1781 fast regressions, build/source/CLI/contracts types, focused formatting, generated consistency and maintainability pass. No open implementation finding. The public outcome is still unknown; no additional submission is permitted. Adopt this tested change, then perform one exact-original read-only verification; retain the earlier unsuccessful verification evidence.


Final observed outcome: the original natural submission passed compact-card preparation and posted once. The parent-window read still failed to find a unique public child after the scrolling change; preserve that failure and do not claim the synthetic geometry fix explains the whole live outcome. Maintenance invoked the existing ReplyReceiptRecovery once for this exact original unknown: one bounded author/recipient query yielded two sources and exactly one text/time/before-ID match. The unchanged verifier then read its observed child permalink and confirmed account, full body, absolute publication time and original parent. No resubmission. The next natural dispatcher reconciled that verified original ledger receipt and emitted a healthy report read from the frontend API. Original queue creation time, all previously unknown rows and native mappings were unchanged.

ARTICLE-CARD-01/02 software checks and 03 original public/report acceptance passed, with read-only maintenance assistance explicitly recorded. ARTICLE-CARD-04 reproduced geometry and protected exact-original public verification are evidenced; direct parent-window coverage remains an open limitation, not a promise of automatic first-read success. Private original observation replay uses the independently captured title and retains the failed reads. Retrospective: separate preparation, activation and public receipt; do not turn a passing geometry fixture into a claim of full live causality. Local adoption and source delivery complete; the remaining coverage limitation stays in this owner. Consolidated npm delivery is separate.
