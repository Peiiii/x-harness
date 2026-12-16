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
  if (body.length < 120) return false;
  if (normalize(context).includes(body.slice(0, 120))) return true;
  const cards = [
    ...context.matchAll(/(?:^|\n)[ \t]*(?:文章|Article)[ \t]*\n/g),
  ];
  if (cards.length !== 1) return false;
  const card = context.slice(cards[0].index! + cards[0][0].length);
  const recipient = card.search(/\n(?:回复|Replying to)\s+@/i);
  if (recipient < 0) return false;
  const excerpt = normalize(card.slice(0, recipient));
  if (!/(?:…|\.{3})$/.test(excerpt)) return false;
  const prefix = excerpt.replace(/(?:…|\.{3})$/, "").trimEnd();
  return (
    prefix.length >= 80 &&
    prefix.length - normalize(binding.articleTitle).length >= 40 &&
    body.startsWith(prefix)
  );
}
