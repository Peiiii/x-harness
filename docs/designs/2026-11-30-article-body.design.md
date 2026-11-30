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
