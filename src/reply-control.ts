/** Both toolbars of a long article can expose the same reply action. */
export async function replyControl(article: any, post: any, unique: any) {
  const names = post.buttons.filter(
    (b: any) => /回复|Reply/i.test(b.label) && !b.disabled,
  );
  if (!names.length || new Set(names.map((b: any) => b.label)).size !== 1)
    throw new Error("回复按钮未唯一观察");
  // Counts may change before activation, but the article and wording may not.
  const counted = names[0].label.match(
    /^[\d,.]+(?:[kKmM万亿])?\s+(回复。回复)$/,
  );
  const name = counted
    ? new RegExp(
        `^[\\d,.]+(?:[kKmM万亿])?\\s+${counted[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      )
    : names[0].label;
  const controls = article
    .getByRole("button", { name, exact: true })
    .and(
      article.locator(
        'button:not([data-testid="twitterArticleRichTextView"] button)',
      ),
    );
  if (names.length > 1) {
    const count = await controls.count();
    if (!count || count > names.length) throw new Error("回复控件不唯一");
    return unique(controls.first());
  }
  return unique(controls);
}
