import { sameHandle, xURL } from "./platform-rules.js";

/** A bounded original-page witness; neither a send notice nor its link proves publication. */
export function readSubmissionUISurface() {
  const visible = (node: any) =>
    node.getClientRects().length > 0 &&
    !node.closest('[aria-hidden="true"]') &&
    !node.closest('textarea,input,[contenteditable="true"]') &&
    getComputedStyle(node).visibility !== "hidden";
  const roots = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[role="alert"],[role="status"],[data-testid="toast"]',
    ),
  ).slice(0, 12);
  const notices = roots
    .filter(
      (node) =>
        visible(node) &&
        !node.querySelector?.('textarea,input,[contenteditable="true"]'),
    )
    .slice(0, 4)
    .map((node) => ({
      text: node.innerText.slice(0, 240),
      links: Array.from(node.querySelectorAll<HTMLAnchorElement>("a[href]"))
        .slice(0, 8)
        .filter(visible)
        .flatMap((link) => {
          const href = link.getAttribute("href") ?? "";
          const match = href.match(
            /^(?:https:\/\/x\.com)?(\/[A-Za-z0-9_]{1,15}\/status\/[1-9]\d{0,19})$/,
          );
          return match
            ? [{ path: match[1], label: link.innerText.slice(0, 32) }]
            : [];
        }),
    }));
  return {
    readyState: document.readyState,
    notices,
    truncated: roots.length > 4,
    renderedPostIds: Array.from(document.querySelectorAll("article a[href]"))
      .slice(0, 100)
      .filter(visible)
      .flatMap(
        (node) =>
          node
            .getAttribute("href")
            ?.match(/^\/[A-Za-z0-9_]{1,15}\/status\/([1-9]\d{0,19})$/)?.[1] ??
          [],
      )
      .filter((id, index, ids) => ids.indexOf(id) === index)
      .slice(0, 8),
  };
}

export async function captureSubmissionUI(
  tab: any,
  readDOM: any,
  submitted: any,
  timeoutMs = 1500,
) {
  const capturedAt = new Date().toISOString();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const value: any = await Promise.race([
      tab.playwright.evaluate(
        readDOM,
        { view: "account", submissionSurface: true },
        { timeoutMs },
      ),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(Error("submission-ui-capture-timeout")),
          timeoutMs,
        );
      }),
    ]);
    if (
      !sameHandle(value.accountHandle, submitted.accountHandle) ||
      xURL(value.page).href !== xURL(submitted.page).href
    )
      return { status: "context-changed", capturedAt };
    return {
      status: value.submissionSurface ? "captured" : "unavailable",
      capturedAt,
      observedAt: new Date().toISOString(),
      page: value.page,
      accountHandle: value.accountHandle,
      ...(value.submissionSurface ? { surface: value.submissionSurface } : {}),
      boundary:
        "Original-page UI only; no acceptance, absence or resubmission inferred.",
    };
  } catch {
    return { status: "unavailable", capturedAt };
  } finally {
    clearTimeout(timer);
  }
}
