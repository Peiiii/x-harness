import { setTimeout as delay } from "node:timers/promises";
import type { CuaTab } from "./types.js";

export interface ReplyDeletionTarget {
  account: string;
  id: string;
  text: string;
}

const confirmSelector = '[data-testid="confirmationSheetConfirm"]';
const normalize = (text: string) => text.replace(/\s+/g, " ").trim();

function readPage(target: ReplyDeletionTarget) {
  const path = `/${target.account}/status/${target.id}`.toLowerCase();
  const visible = (node: Element) => node.getClientRects().length > 0;
  const articles = [
    ...document.querySelectorAll('article[data-testid="tweet"]'),
  ];
  const matches = articles.filter((article) =>
    [...article.querySelectorAll("a[href] time")].some(
      (time) =>
        (
          time.closest("a") as HTMLAnchorElement | null
        )?.pathname.toLowerCase() === path,
    ),
  );
  const confirm = [
    ...document.querySelectorAll('[data-testid="confirmationSheetConfirm"]'),
  ].filter(visible);
  const sheet = confirm[0]?.closest(
    '[role="dialog"],[role="alertdialog"],[data-testid="confirmationSheet"]',
  );
  const pageText = document.querySelector("main")?.textContent ?? "";
  return {
    correctPage:
      location.origin === "https://x.com" &&
      location.pathname.toLowerCase() === path,
    account: document
      .querySelector('[data-testid="AppTabBar_Profile_Link"]')
      ?.getAttribute("href")
      ?.toLowerCase(),
    matching: matches.length,
    text:
      (
        matches[0]?.querySelector(
          '[data-testid="tweetText"]',
        ) as HTMLElement | null
      )?.innerText ?? "",
    href: matches[0]?.querySelector("time")?.closest("a")?.getAttribute("href"),
    confirm:
      confirm.length === 1 &&
      !!sheet &&
      /^(?:Delete|删除)$/i.test(confirm[0].textContent?.trim() ?? "") &&
      /(?:Delete (?:post|Tweet)|删除(?:这条|此)?(?:帖子|推文))/i.test(
        sheet.textContent ?? "",
      ),
    missing:
      /(?:This (?:post|Tweet) (?:is unavailable|was deleted)|This page doesn.t exist|此(?:帖子|推文)不可用|(?:此|该)页面不存在|该(?:帖子|推文)已删除)/i.test(
        pageText,
      ),
    blocked:
      /(?:rate limit|too many requests|超出速率限制|请求过多|Something went wrong|出了点问题)/i.test(
        pageText,
      ),
  };
}

export class ReplyDeletion {
  constructor(private tab: CuaTab) {}

  async run(target: ReplyDeletionTarget, beforeConfirm?: () => Promise<void>) {
    if (
      !/^[a-z0-9_]{1,15}$/i.test(target.account) ||
      !/^\d{1,19}$/.test(target.id) ||
      !target.text.trim()
    )
      throw Error("Verified reply ID, author and text are required.");
    const { tab } = this;
    const dom = tab.playwright;
    if (!tab.goto || !dom.locator || !dom.getByRole)
      throw Error("Browser deletion controls unavailable.");
    const url = `https://x.com/${target.account}/status/${target.id}`;
    const account = `/${target.account.toLowerCase()}`;
    await tab.goto(url);
    let state = await dom.evaluate(readPage, target);
    for (
      let index = 0;
      index < 14 && !state.matching && !state.missing && !state.blocked;
      index++
    ) {
      await delay(450);
      state = await dom.evaluate(readPage, target);
    }
    if (!state.correctPage || state.account !== account || state.blocked)
      return "blocked";
    if (!state.matching) return state.missing ? "unavailable" : "not-observed";
    if (
      state.matching !== 1 ||
      !state.href?.startsWith("/") ||
      normalize(state.text) !== normalize(target.text)
    )
      return "mismatch";
    if (!beforeConfirm) return "ready";
    const selector = `article[data-testid="tweet"]:has(a[href=${JSON.stringify(state.href)}] time) [data-testid="caret"]`;
    const menu = dom.locator(selector);
    await menu.waitFor({ state: "visible", timeoutMs: 4500 });
    if ((await menu.count()) !== 1) return "ambiguous-menu-control";
    if ((await dom.locator(confirmSelector).count()) !== 0)
      return "confirmation-already-open";
    await menu.click();
    const item = dom.getByRole("menuitem", { name: /^(?:Delete|删除)$/i });
    await item.waitFor({ state: "visible", timeoutMs: 4500 });
    if ((await item.count()) !== 1) return "ambiguous-delete-item";
    await item.click();
    const confirm = dom.locator(confirmSelector);
    await confirm.waitFor({ state: "visible", timeoutMs: 4500 });
    state = await dom.evaluate(readPage, target);
    if (
      !state.correctPage ||
      state.account !== account ||
      state.blocked ||
      state.matching !== 1 ||
      normalize(state.text) !== normalize(target.text) ||
      !state.confirm ||
      (await confirm.count()) !== 1
    )
      return "ambiguous-confirmation";
    await beforeConfirm();
    try {
      await confirm.click();
      for (let index = 0; index < 12; index++) {
        await delay(500);
        state = await dom.evaluate(readPage, target);
        if (state.blocked) return "unknown";
        if (
          state.correctPage &&
          state.account === account &&
          !state.matching &&
          state.missing
        )
          return "deleted";
      }
      // X can navigate away after confirmation. Re-open the exact permalink.
      await tab.goto(url);
      for (let index = 0; index < 12; index++) {
        await delay(500);
        state = await dom.evaluate(readPage, target);
        if (state.blocked || state.matching) return "unknown";
        if (state.correctPage && state.account === account && state.missing)
          return "deleted";
      }
    } catch {
      return "unknown";
    }
    return "unknown";
  }
}
