# Published URL rendering equivalence

A public post can render a reviewed bare DNS URL as HTTPS and add a root slash before closing punctuation. Whole-body verification previously rejected this display difference, so an already published original stayed unknown. Reproduction uses synthetic text only.

Normalize bare DNS URL authorities to HTTPS and root slashes before closing punctuation for comparison. Keep full-body equality and all existing author, time, original ID, pre-existing ID and media checks. Preserve explicit HTTP versus HTTPS, host, path, query, email addresses and surrounding text. Do not turn partial-prefix candidate discovery into publication proof.

The regression fails on the old build and passes with the change. Three rendering regressions, the publication/reply receipt suites and all 1681 fast tests pass; build/type/maintainability/format checks pass. One initial full run lacked the test-only fake-indexeddb dependency through a stale local symlink; isolated lockfile installation fixed the environment, and the full suite passed. Consumers adopt a verified immutable build and verify the original unknown IDs without submitting again.
