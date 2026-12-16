/** Bounded scrolling of an original observed thread timestamp, without focus. */
export function scrollThreadPosts({
  page,
  accountHandle,
  rootId,
  creatorHandle,
  timeline,
  primary,
}: {
  page: string;
  accountHandle: string;
  rootId?: string;
  creatorHandle?: string;
  timeline?: string;
  primary: string;
}) {
  const refused = { advanced: false, reason: "thread-dom-scroll-unconfirmed" };
  const visible = (el: Element) => el.getClientRects().length > 0;
  const profileScope =
    /^[A-Za-z0-9_]{1,15}$/.test(creatorHandle ?? "") &&
    ["posts", "replies"].includes(timeline ?? "");
  const route = profileScope
    ? new RegExp(
        `^https://x\\.com/${creatorHandle}${timeline === "replies" ? "/with_replies" : ""}$`,
        "i",
      ).test(page ?? "")
    : /^\d+$/.test(rootId ?? "") &&
      new RegExp(
        `^https://x\\.com/[A-Za-z0-9_]{1,15}/status/${rootId}/?$`,
      ).test(page ?? "");
  if (
    !/^[A-Za-z0-9_]{1,15}$/.test(accountHandle ?? "") ||
    !route ||
    !/^\/[A-Za-z0-9_]{1,15}\/status\/\d+(?:\/history)?$/.test(primary ?? "") ||
    location.href !== page
  )
    return refused;
  const columns = [
    ...document.querySelectorAll('main [data-testid="primaryColumn"]'),
  ].filter(visible);
  const profiles = [
    ...document.querySelectorAll('[data-testid="AppTabBar_Profile_Link"]'),
  ].filter(visible);
  if (
    columns.length !== 1 ||
    profiles.length !== 1 ||
    profiles[0].getAttribute("href")?.toLowerCase() !==
      `/${accountHandle.toLowerCase()}` ||
    [...document.querySelectorAll('[role="alert"]')].some(visible)
  )
    return refused;
  if (profileScope) {
    const tabs = [...columns[0].querySelectorAll('[role="tab"]')].filter(
      (el) =>
        visible(el) &&
        el.getAttribute("href")?.toLowerCase() ===
          new URL(page).pathname.toLowerCase(),
    );
    if (
      tabs.length !== 1 ||
      tabs[0].getAttribute("aria-selected") !== "true" ||
      !new RegExp(`^/${creatorHandle}/status/\\d+(?:/history)?$`, "i").test(
        primary,
      )
    )
      return refused;
  }
  const times = [...columns[0].querySelectorAll("article time")].filter(
    (time) =>
      visible(time) && time.closest("a")?.getAttribute("href") === primary,
  );
  if (times.length !== 1) return refused;
  let scroller: Element | null =
    times[0].closest("article")?.parentElement ?? null;
  while (
    scroller &&
    !(
      scroller.scrollHeight > scroller.clientHeight &&
      scroller.clientHeight > 0 &&
      /^(?:auto|scroll|overlay)$/.test(getComputedStyle(scroller).overflowY)
    )
  )
    scroller = scroller.parentElement;
  scroller ??= document.scrollingElement;
  if (
    !scroller ||
    !Number.isFinite(scroller.scrollTop) ||
    !Number.isFinite(scroller.scrollHeight) ||
    !Number.isFinite(scroller.clientHeight) ||
    scroller.clientHeight <= 0 ||
    !Number.isFinite(window.innerHeight) ||
    window.innerHeight <= 0
  )
    return refused;
  const from = scroller.scrollTop;
  const article = times[0].closest("article");
  const viewport = Math.min(window.innerHeight, scroller.clientHeight);
  const rect = !profileScope ? article?.getBoundingClientRect?.() : null;
  if (
    article &&
    rect &&
    (rect.top >= viewport ||
      (primary.endsWith(`/status/${rootId}`) &&
        article?.querySelector('[data-testid="twitterArticleReadView"]') &&
        rect.bottom > viewport))
  )
    article.scrollIntoView({
      block: "end",
      inline: "nearest",
      behavior: "instant",
    });
  const to = Math.min(
    scroller.scrollHeight - scroller.clientHeight,
    Math.max(
      scroller.scrollTop,
      from +
        Math.max(
          1,
          Math.floor(Math.min(window.innerHeight, scroller.clientHeight) * 0.8),
        ),
    ),
  );
  if (to <= from) return { advanced: false, atTail: true };
  scroller.scrollTop = to;
  return {
    advanced: scroller.scrollTop > from,
    viewportProgress: { from, to: scroller.scrollTop },
    reason: scroller.scrollTop > from ? undefined : "thread-dom-scroll-stalled",
  };
}
