import type { DOMDependencies } from "./browser-dom-dependencies.js";

export class DOMPostExpansion {
  constructor(
    private deps: Pick<
      DOMDependencies,
      "session" | "tab" | "locator" | "unique"
    >,
  ) {}
  run = async (command: any) => {
    const { session, tab, locator, unique } = this.deps;

    const { query, result } = session.current;
    if (
      query.view !== "posts" ||
      result.posts?.length !== 1 ||
      result.posts[0].id !== command.postId
    )
      throw new Error("展开需唯一原帖");
    const post = result.posts[0],
      primary = post.primary;
    const native =
      typeof post.nativeTimeAnchor === "string" &&
      post.nativeTimeAnchor.endsWith("-time");
    if (
      native &&
      !new RegExp(
        "^/[A-Za-z0-9_]{1,15}/status/" + command.postId + "$",
        "i",
      ).test(primary ?? "")
    )
      throw new Error("展开缺精确原生帖子链接");
    const root = native
      ? tab.playwright.locator("article")
      : locator("article");
    const anchor = native
      ? `a[id=${JSON.stringify(post.nativeTimeAnchor)}][href=${JSON.stringify(primary)}]`
      : `a[href=${JSON.stringify(primary)}]`;
    const article = await unique(
      root.filter({
        has: tab.playwright.locator(anchor),
        visible: true,
      }),
    );
    const pattern = /^(显示更多|Show more)$/i;
    const semanticButton = (post.buttons ?? []).some((button: any) =>
      pattern.test(button.label ?? ""),
    );
    const control =
      semanticButton && typeof article.getByRole === "function"
        ? article.getByRole("button", { name: pattern, exact: true })
        : article.getByText(pattern);
    session.current = null;
    await (await unique(control)).click();
    return { completed: true };
  };
}
