# Native image ALT preparation

## Observed incompatibility

The native composer labels crop controls with a filename and exposes a separate Add description control. Its media dialog remains on the composer URL, has an Edit media heading and an explicitly selected ALT tab. Saving replaces Add description with the saved description label; the closing dialog can briefly outlive the save click.

The previous workflow accepted only legacy edit labels and the `/compose/post/media` route. It timed out after uploading instead of preparing ALT. Changing timeouts, dropping media or submitting without ALT is not a repair.

## Boundary

`DOMMediaAlt` owns the shared image-description workflow, extracted from DOMEditing to keep its existing size limit. It prefers the observed native description entry when present, binds the attachment count and index, requires one active media scope/ALT field/save control, checks the complete ALT value, and waits for the media tab to disappear before reading the composer again. Legacy media labels/routes, ordered multiple images and video behavior remain supported. Upload occurs once; this operation never submits a post.

Native media recognition requires the X origin, a unique active dialog, the exact Edit media heading, the ALT tab and its selected state. Arbitrary dialogs, another origin, an inactive ALT tab or ambiguous fields cannot authorize editing. Saved-description labels stay within the observed composer/attachment ordering, rather than matching arbitrary edit buttons.

## Acceptance

- MEDIA-ALT-01: synthetic native filename/direct-description controls and same-route ALT dialog fail before and pass after.
- MEDIA-ALT-02: selected scope, legacy controls, ordered image ALT, closing-dialog and saved-label transitions regress without reupload or submission; types/build/contracts/format and the reader suite pass.
- MEDIA-ALT-03: consumer-owned private draft saves the original complete ALT and reopens with the exact value, without public submission.
- MEDIA-ALT-04: pushed source and complete immutable SDK closure are adopted separately from the browser extension.
- MEDIA-ALT-05: the consumer restores its original scheduler/configuration and verifies the original due image post under its original action ID. Private preparation is not public business acceptance.

Real accounts, files and browser evidence remain consumer-owned. A verified local build unblocks the consumer; public package publication follows the consolidated maintenance release.

## Public photo observation

The original scheduled publication exposed a second compatibility boundary: native photos use exact `/author/status/id/photo/n` links without legacy `tweetPhoto` containers. Public observation now includes only native images linked to the current post's own primary permalink, preserving their complete ALT. Avatars, article covers and other posts' photos remain excluded. The consumer's media-readiness wait must also bind the exact native permalink without requiring a legacy `time` descendant. This does not authorize a resend of an already submitted unknown action; reconciliation keeps the original ID and intent.
