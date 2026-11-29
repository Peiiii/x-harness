import { CreatorDOMHost } from "./creator-dom-host.js";
import { readProfile } from "./readers-profile.js";
import type { BoundaryRecord } from "./boundary.js";
import type { CreatorOptions } from "./types.js";

// Read-only DOM metadata. Counts retain the platform's displayed precision.
export function readCreatorMeta() {
  const main = document.querySelector("main");
  if (!main)
    return { headerText: null, totalPostsText: null, missing: ["main"] };
  const first = main.querySelector("article");
  const body = main.innerText;
  const boundary = first ? body.indexOf(first.innerText) : -1;
  const headerText = boundary >= 0 ? body.slice(0, boundary) : body;
  return {
    headerText,
    totalPostsText:
      headerText.match(/([\d,.]+\s*(?:万|亿|[KMB])?)\s*帖子/)?.[0] ?? null,
    externalLinks: [
      ...new Set(
        Array.from(main.querySelectorAll<HTMLAnchorElement>("a[href]"))
          .filter((a) => !a.closest("article"))
          .map((a) => a.getAttribute("href"))
          .filter((h) => /^https?:/.test(h ?? "")),
      ),
    ],
    missing: first ? [] : ["timeline-not-loaded"],
  };
}
export function readCreatorPostExtras() {
  return Array.from(document.querySelectorAll<HTMLElement>("article"))
    .filter((a) => a.getClientRects().length)
    .map((a) => {
      const primary = Array.from(a.querySelectorAll("time"))
        .find(
          (t) =>
            t.getClientRects().length > 0 &&
            /\/status\/\d+(?:$|[/?#])/.test(
              t.closest("a")?.getAttribute("href") ?? "",
            ),
        )
        ?.closest("a")
        ?.getAttribute("href");
      const id = primary?.match(/\/status\/(\d+)/)?.[1] ?? null;
      return {
        id,
        metricDescriptions: Array.from(a.querySelectorAll("[aria-label]"))
          .map((e) => e.getAttribute("aria-label"))
          .filter((l) => /回复|喜欢|书签|次观看|次查看/.test(l ?? "")),
        analytics: Array.from(a.querySelectorAll<HTMLAnchorElement>("a[href]"))
          .filter((l) =>
            l.getAttribute("href")?.includes(`/status/${id}/analytics`),
          )
          .map((l) => ({
            label: l.getAttribute("aria-label"),
            text: l.innerText,
          })),
        images: Array.from(a.querySelectorAll("img")).map((i) => ({
          alt: i.getAttribute("alt"),
          src: i.getAttribute("src"),
        })),
        videoElements: a.querySelectorAll("video").length,
        quoted: /\n引用\n/.test(a.innerText),
        pinned: a.innerText.startsWith("已置顶"),
      };
    });
}
function readCreatorHasVisiblePosts() {
  return Array.from(document.querySelectorAll("main article")).some(
    (article) => article.getClientRects().length > 0,
  );
}
type CreatorTrace = <T>(stage: string, run: () => Promise<T>) => Promise<T>;
const untraced: CreatorTrace = (_stage, run) => run();
async function waitForCreatorPosts(
  tab: BoundaryRecord,
  page: string,
  trace: CreatorTrace,
) {
  const deadline = Date.now() + 15000;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await trace("wait-visible-post", () =>
        tab.playwright
          .locator("article")
          .first()
          .waitFor({
            state: "visible",
            timeoutMs: Math.max(1, deadline - Date.now()),
          }),
      );
      return;
    } catch (error: unknown) {
      if (
        !(error instanceof Error) ||
        !/timed out|timeout|deadline exceeded/i.test(error.message)
      )
        throw error;
      const ax =
        typeof tab.getAXState === "function"
          ? await trace("read-fallback-ax", () =>
              tab.getAXState({ emit: false }),
            )
          : null;
      if ((await trace("read-fallback-url", () => tab.url())) !== page)
        throw error;
      if (
        await trace("read-fallback-visible", () =>
          tab.playwright.evaluate(readCreatorHasVisiblePosts),
        )
      )
        return;
      // A visible platform error is a real failure, not a loading state to poll.
      if (
        (typeof ax === "string" &&
          /出错了。请尝试重新加载|something went wrong/i.test(ax)) ||
        attempt === 2 ||
        Date.now() >= deadline
      )
        throw error;
    }
  }
}

export async function collectCreatorDOM(
  tab: BoundaryRecord,
  handle: string,
  {
    target = 10,
    maxScrolls = 18,
    navigate = true,
    expand = true,
    timeline = "posts",
  }: Omit<CreatorOptions, "handle" | "mode"> = {},
  trace: CreatorTrace = untraced,
): Promise<BoundaryRecord> {
  if (
    !["posts", "replies"].includes(timeline) ||
    (timeline === "replies" && navigate) ||
    !/^[A-Za-z0-9_]{1,15}$/.test(handle) ||
    !Number.isInteger(target) ||
    target < 1 ||
    target > 50 ||
    !Number.isInteger(maxScrolls) ||
    maxScrolls < 0 ||
    maxScrolls > 50
  )
    throw Error("Invalid creator collection input");
  const url = `https://x.com/${handle}`;
  if (navigate) {
    if ((await trace("read-initial-url", () => tab.url())) === url)
      await trace("reload-profile", () => tab.reload());
    else await trace("navigate-profile", () => tab.goto(url));
  }
  const current = new URL(await trace("read-current-url", () => tab.url()));
  if (
    current.origin !== "https://x.com" ||
    current.pathname.toLowerCase() !==
      "/" +
        handle.toLowerCase() +
        (timeline === "replies" ? "/with_replies" : "")
  )
    throw Error("creator-url-mismatch");
  const host = new CreatorDOMHost(tab, current.href, handle, timeline, trace);
  await host.sync("read-initial-ax");
  await waitForCreatorPosts(tab, current.href, trace);
  const profile = await trace<BoundaryRecord>("read-profile", () =>
    tab.playwright.evaluate(readProfile, { handle }),
  );
  const meta = await trace("read-profile-meta", () =>
    tab.playwright.evaluate(readCreatorMeta),
  );
  const posts = new Map<string, BoundaryRecord>();
  if (!host.profileConfirmed(profile))
    return {
      profile,
      meta,
      posts: [],
      complete: false,
      missing: host.missing,
      ...host.evidence(),
    };
  const windowSize = Math.max(5, target);
  let scrolls = 0;
  let stagnant = 0;
  for (;;) {
    if (!host.domOnly) await host.expand(expand);
    let expanded = false;
    const extraRows = await host.extras(readCreatorPostExtras);
    if (!extraRows) break;
    const extras = new Map<string, BoundaryRecord>(
      extraRows.map((p) => [p.id, p]),
    );
    const before = posts.size;
    for (let offset = 0; ; offset += windowSize) {
      const read = await host.read({
        view: "posts",
        offset,
        limit: windowSize,
        bulk: true,
      });
      if (read.alerts?.length || read.needsStateCheck)
        return {
          profile,
          meta,
          posts: [...posts.values()],
          complete: false,
          alerts: read.alerts,
          missing: read.missing ?? host.missing,
          ...host.evidence(),
          scrolls,
          observedAt: new Date().toISOString(),
        };
      for (const post of read.posts) {
        const extra = extras.get(post.id) ?? {};
        if (
          post.author?.toLowerCase() === handle.toLowerCase() &&
          host.valid(post) &&
          !extra.pinned &&
          !/^(.*转帖了|.*已转帖)/.test(
            (post.text ?? post.body ?? "").split("\n")[0],
          )
        )
          posts.set(post.id, { ...post, ...extra, images: post.images });
      }
      if (host.domOnly && expand && !expanded) {
        expanded = true;
        await host.expand(true);
        offset -= windowSize;
        continue;
      }
      if (!read.moreInDOM || posts.size >= target) break;
      if (offset >= 245) break;
      /* finite safety bound for unusual retained DOM */
    }
    if (posts.size >= target || scrolls >= maxScrolls || stagnant >= 6) break;
    stagnant = posts.size === before ? stagnant + 1 : 0;
    if (!(await host.scroll())) break;
    scrolls++;
  }
  const selected = [...posts.values()]
    .sort((a, b) => (b.datetime ?? "").localeCompare(a.datetime ?? ""))
    .slice(0, target);
  const missing = [
    ...host.missing,
    ...new Set(
      selected.flatMap((p) =>
        [
          !p.datetime ||
          (host.domOnly && !Number.isFinite(Date.parse(p.datetime)))
            ? "absolute-time-missing"
            : null,
          p.needsExpansion ? "post-needs-expansion" : null,
          !p.body ? "post-body-missing" : null,
        ].filter(Boolean),
      ),
    ),
  ];
  if (posts.size < target) missing.push("creator-target-not-reached");
  return {
    profile,
    meta,
    ...host.evidence(),
    posts: selected,
    complete: missing.length === 0,
    missing,
    scrolls,
    observedAt: new Date().toISOString(),
  };
}
