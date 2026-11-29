# nextPeople viewport witness

contract-id: next-people-viewport-20261129; flow: bugfix; risk: L2; retrospective_state: completed.

## Trigger and owner

The caller successfully reads an initial bulk/reset window, then the same root readPeople bulk/advance fails with nextPeople DOM-semantic-uniqueness count=0. The exact error is thrown by DOMEditing's host-side locator/unique check before scrollPeopleList is evaluated. It is not a scroller refusal and does not show the list is exhausted. Two consumer receipts include an already computed viewport scrollAnchor, while the DOM path unconditionally selects the final retained people row. Original platform/account/actor/proofs are not modified here; only the explicitly provided private receipts are read offline, and no private data enters this repository.

The committed 797 runtime was reproduced offline with the same root composition: initial reset observed, next advance needsDecision with exact count=0, reset count one and scroll count zero. A retained tail stops matching its locator while a fresh viewport witness remains unique. This demonstrates the selection defect; it does not establish whether the real tail disappeared through virtualization, CSS or timing. Those historical details remain unproven.

## Minimum design and design Review

Reuse current.result.scrollAnchor.handle in the DOM advance path when it is a syntactically valid original observation, falling back to the existing tail only when no usable viewport witness was observed. This is the same witness already computed by readPeople and used by the AX path. Keep reset and AX selection unchanged. A chosen viewport handle must still pass the original exact locator/unique check and original page-function route/account/primary/alert/UserCell/scroller guards. Do not retry a refused chosen witness through another target, remove uniqueness, infer absence or alter movement/permissions.

The original user path remains readPeople initial bulk/reset, then finite offsets/advance on the same evidenced list; the caller receives observed/fresh/complete for a confirmed bounded window and preserves pageComplete:false and original proof. A missing/ambiguous viewport control or changed live scope still returns needsDecision without scrolling. No new API, parser, driver, state owner, dependency, policy or ledger is added. Existing tail fallback serves hosts/windows with no viewport witness.

Design Review: passed. Removing the locator guard would weaken identity; adding a second collector would duplicate state. Selecting the already-observed viewport witness fixes the missing stable anchor at the original owner while retaining every fresh guard. The exact historical DOM reason for count=0 and actual consumer acceptance remain outside offline proof.

## Active acceptance

| ID | Required | Status | Evidence |
| --- | --- | --- | --- |
| NPV-01 | true | passed | Same root reset→advance old count=0 failure reproduced before any scroll; new viewport witness permits bounded advance |
| NPV-02 | true | passed | Original guarded page function actually moves a synthetic scroller; full bio/relationship and finite proof retained |
| NPV-03 | true | passed | Missing/duplicate chosen viewport and changed account/route/alerts refuse with no movement or fallback |
| NPV-04 | true | passed | Reset/AX unchanged; absent/invalid viewport preserves exact original tail path; 797/e820 and mutation compatibility |
| NPV-05 | true | passed | Types/full checks/independent Review/maintainability, precise push and complete immutable runtime/Skill/validation delivery |

## Independent implementation Review and validation

Separate findings-first review of the original inputs and final diff passed with zero findings. The runtime change is confined to one DOMEditing selection: reset/AX keep the original handle; DOM advance prefers the already-computed fresh viewport witness; absent/invalid witnesses retain the original tail fallback. No scroller code, uniqueness/fresh guard, account/list confirmation, public API, policy or mutation guard changed. Missing/duplicate chosen viewport still refuses and does not fall through to a different candidate. Private original receipt/handle data is excluded from this repository.

The exact old root composition reproduced needsDecision/error nextPeople uniqueness count=0 with one reset and zero advance scrolls. Eight new synthetic regressions cover positive reset→advance with a disappearing tail, actual original page-function scrolling, missing/duplicate chosen controls, changed account/route/alerts, and absent/invalid viewport fallback. Full check:local passed: 1659 regular tests, 20 matched Skill examples, source/CLI/contracts types, generated observation, formatting, 1000/150 maintainability/no runtime cycles. DOMEditing remains 986 lines. Network/journal code is untouched; unrelated network soaks are not required. Actual consumer acceptance and the historical cause of the real zero match remain unverified by this offline delivery.

## Delivery and retrospective

Runtime source commit: `cbad2da59fcfaac73d2e8f417bfbc9bf07935a0f`, based on 1ec70ce (the existing 797 docs closure). The committed-source release builder produced a complete 0.2.76 runtime with matching Skill. All 247 pinned-package and 4 release artifact tests passed. Immutable source package: `.local/runtime/next-people-viewport-cbad2da59fcf/`; independent consumer copy: `x-next-people-viewport-cbad2da59fcf` under its original local runtime root. All 297 files are hash-enumerated, including generated observation, CLI, nested extension manifest, license and package metadata; both root imports passed. Consumer manifest SHA256: `9b341885fabaa502e8e70006e399f6e38dddd45b2c6a1cbb64717819353c431a`. Consumer validation: `x-next-people-viewport-cbad2da59fcf-validation.json`; original validation: `.local/validation/next-people-viewport-cbad2da59fcf.json`. This docs closure intentionally follows the runtime source commit. The private consolidated handoff belongs to the original consumer output owner, not this repository.

Reusable correction: locate the error's exact execution stage before diagnosing scrolling. A host locator count=0 occurs before the page scroller runs and cannot be called a scroll-container failure. Retained DOM tail data is not the best stable viewport witness when the original reader already provides one. Reuse that fresh fact at the original owner and retain all identity/unique/page guards, rather than adding a driver, weakening uniqueness or retrying alternate targets after a refusal. Historical DOM disappearance details remain hypotheses until directly evidenced.

No browser/platform/AX/keyboard/focus operation occurred. Only parent-authorized private receipts were read offline; no private data entered source. No consumer account ledger, actor, permit, original proof, binding or adoption was modified. The old 797 runtime remains. Parent owns safe adoption and actual original-list acceptance; no real acceptance is claimed. No npm/website release was performed. Source changes stayed in the official isolated worktree and precise ordinary main/branch delivery applies; its local availability is retained until the parent receives the independent handoff.
