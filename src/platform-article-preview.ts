// An Article dialog shows a different caption from its expanded source body.
// Only a title observed on the exact unquoted Article may use this preview gate.
export function matchesArticleReplyPreview(
  context: string,
  binding: any,
): boolean {
  const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
  if (
    typeof binding?.articleTitle !== "string" ||
    !binding.articleTitle.trim() ||
    !binding.body?.startsWith(binding.articleTitle + "\n\n")
  )
    return false;
  const body = normalize(binding.body);
  return body.length >= 120 && normalize(context).includes(body.slice(0, 120));
}
