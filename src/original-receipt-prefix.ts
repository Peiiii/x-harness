export const normalizeReceiptText = (value: string) =>
  value.replace(/\s+/g, " ").trim().toLowerCase();

export function hasCollapsedOriginalPrefix(action: any, post: any) {
  if (
    typeof action.text !== "string" ||
    !["intent", "unknown"].includes(action.status) ||
    !Array.isArray(action.beforeIds) ||
    !Number.isFinite(Date.parse(action.intentAt)) ||
    post.needsExpansion !== true ||
    post.replyToId != null ||
    post.missing?.some((name: string) => name !== "datetime")
  )
    return false;
  if (!action.quoteTarget && (post.quoteSource || post.quoteCards?.length))
    return false;
  const expected = normalizeReceiptText(action.text);
  const prefix = Array.from(expected).slice(0, 64).join("");
  return (
    Array.from(prefix).length === 64 &&
    [post.body, post.bodyWithLinkProtocols].some(
      (value) =>
        typeof value === "string" &&
        normalizeReceiptText(value).startsWith(prefix),
    )
  );
}

export function receiptReadinessHint(text: string) {
  const prefix = Array.from(text.trim()).slice(0, 64).join("");
  return new RegExp(
    prefix
      .split(/\s+/)
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("\\s+"),
    "i",
  );
}
