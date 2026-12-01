/** Bounded scrolling of a freshly confirmed visible person-list anchor; no focus or keyboard. */
export function scrollPeopleList({
  page,
  accountHandle,
  handle,
  reset = false,
}: {
  page: string;
  accountHandle: string;
  handle: string;
  reset?: boolean;
}) {
  const refused = { advanced: false, reason: "people-dom-scroll-unconfirmed" };
  const visible = (e: Element) => e.getClientRects().length > 0;
  if (
    !/^[A-Za-z0-9_]{1,15}$/.test(handle ?? "") ||
    !/^[A-Za-z0-9_]{1,15}$/.test(accountHandle ?? "") ||
    !/^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}\/(?:following|followers|verified_followers)\/?$/.test(
      page ?? "",
    ) ||
    location.href !== page
  )
    return refused;
  const primary = [
    ...document.querySelectorAll('main [data-testid="primaryColumn"]'),
  ].filter(visible);
  if (
    primary.length !== 1 ||
    [...document.querySelectorAll('[role="alert"]')].some(visible)
  )
    return refused;
  const profiles = [
    ...document.querySelectorAll('[data-testid="AppTabBar_Profile_Link"]'),
  ].filter(visible);
  if (
    profiles.length !== 1 ||
    profiles[0].getAttribute("href")?.toLowerCase() !==
      `/${accountHandle.toLowerCase()}`
  )
    return refused;
  const anchors = [...primary[0].querySelectorAll("a[href]")].filter(
    (a) =>
      visible(a) &&
      a.getAttribute("href")?.toLowerCase() === `/${handle.toLowerCase()}` &&
      a.textContent?.trim().toLowerCase() === `@${handle.toLowerCase()}` &&
      a.closest('[data-testid="UserCell"]'),
  );
  if (anchors.length !== 1) return refused;
  let scroller =
    anchors[0].closest('[data-testid="UserCell"]')?.parentElement ?? null;
  while (
    scroller &&
    !(
      scroller.scrollHeight > scroller.clientHeight &&
      scroller.clientHeight > 0 &&
      /^(?:auto|scroll|overlay)$/.test(getComputedStyle(scroller).overflowY)
    )
  )
    scroller = scroller.parentElement;
  scroller ??= document.scrollingElement as HTMLElement | null;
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
  const before = scroller.scrollTop;
  if (reset) {
    scroller.scrollTop = 0;
    return {
      resetConfirmed: scroller.scrollTop <= 3,
      viewportProgress: { from: before, to: scroller.scrollTop },
      reason:
        scroller.scrollTop <= 3 ? undefined : "people-dom-reset-unconfirmed",
    };
  }
  const step = Math.max(
    1,
    Math.floor(Math.min(window.innerHeight, scroller.clientHeight) * 0.8),
  );
  const next = Math.min(
    scroller.scrollHeight - scroller.clientHeight,
    before + step,
  );
  if (next <= before)
    return { advanced: false, reason: "people-dom-scroll-end-or-stalled" };
  scroller.scrollTop = next;
  return {
    advanced: scroller.scrollTop > before,
    viewportProgress: { from: before, to: scroller.scrollTop },
    reason:
      scroller.scrollTop > before
        ? undefined
        : "people-dom-scroll-end-or-stalled",
  };
}
