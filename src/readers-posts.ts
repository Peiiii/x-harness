// Preview cards do not establish the full body or publication time.
export function readArticlePreviews({ limit = 20 }: any = {}): any[] {
  if (!Number.isInteger(limit) || limit < 1 || limit > 50)
    throw Error("limit must be 1..50");
  const main = document.querySelector("main");
  const rows = new Map<string, any>();
  const conflicts = new Set<string>();
  for (const anchor of Array.from(
    main?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? [],
  )) {
    if (!anchor.getClientRects().length) continue;
    let primary;
    try {
      const href = anchor.getAttribute("href") ?? "";
      if (!href.startsWith("/") && !/^https:\/\//i.test(href)) continue;
      const url = new URL(href, location.origin);
      if (url.origin !== "https://x.com" || url.origin !== location.origin)
        continue;
      primary = url.pathname;
    } catch {
      continue;
    }
    const match = primary.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/);
    const text = anchor.innerText?.trim() ?? "";
    if (!match || !/^(?:文章|Article)\s*\n/.test(text)) continue;
    const body = text.replace(/^(?:文章|Article)\s*\n/, "").trim();
    if (!body) continue;
    const key = primary.toLowerCase();
    if (rows.has(key) && rows.get(key).body !== body) conflicts.add(key);
    rows.set(key, {
      id: match[2],
      author: match[1],
      primary,
      body,
      datetime: null,
      contentKind: "article",
      needsExpansion: true,
      missing: ["datetime", "full-article-body"],
    });
  }
  return [...rows.values()]
    .filter((row) => !conflicts.has(row.primary.toLowerCase()))
    .slice(0, limit);
}

// Self-contained, read-only DOM function for cua_repl's documented evaluate.
export function readPosts({
  offset = 0,
  limit = 5,
  targetId = "",
  threadRootId = "",
  bulk = false,
}: any = {}): any {
  if (
    !Number.isInteger(offset) ||
    offset < 0 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > (threadRootId ? 1000 : bulk === true ? 50 : 5)
  )
    throw new Error("offset>=0；limit为1～5");
  if (threadRootId && !/^\d+$/.test(threadRootId))
    throw new Error("threadRootId必须是数字公开ID");
  if (targetId && !/^\d+$/.test(targetId))
    throw new Error("targetId必须是数字公开ID");
  const visible = (el: any) => el.getClientRects().length > 0;
  const outsideBody = (a: any, el: any) =>
    !Array.from<any>([
      ...a.querySelectorAll('[data-testid="twitterArticleRichTextView"]'),
      ...a.querySelectorAll('[id$="-text"]'),
    ]).some((body) => body.contains(el));
  const primaryTime = (a: any) =>
    Array.from<any>(a.querySelectorAll("time")).find(
      (t: any) =>
        visible(t) &&
        outsideBody(a, t) &&
        /\/status\/\d+(?:$|[/?#])/.test(
          t.closest("a")?.getAttribute("href") ?? "",
        ),
    ) ??
    (() => {
      const links = Array.from<any>(
        a.querySelectorAll('a[id$="-time"][href]'),
      ).filter(
        (link: any) =>
          visible(link) &&
          outsideBody(a, link) &&
          /^\/\w{1,15}\/status\/\d+$/.test(link.getAttribute("href") ?? ""),
      );
      if (links.length) return links.length === 1 ? links[0] : null;
      const absolute = Array.from<any>(a.querySelectorAll("a[href]")).filter(
        (link: any) =>
          visible(link) &&
          outsideBody(a, link) &&
          /^\/\w{1,15}\/status\/\d+$/.test(link.getAttribute("href") ?? "") &&
          /^\d{1,2}:\d{2}\s*·\s*\d{4}年\d{1,2}月\d{1,2}日$/.test(
            link.innerText.trim(),
          ),
      );
      return absolute.length === 1 ? absolute[0] : null;
    })();
  const nativeDate = (anchor: any) => {
    const absolute = (text: string) => {
      const m = text
        ?.trim()
        .match(/^(\d{1,2}):(\d{2})\s*·\s*(\d{4})年(\d{1,2})月(\d{1,2})日$/);
      if (
        !m ||
        +m[1] > 23 ||
        +m[2] > 59 ||
        +m[4] < 1 ||
        +m[4] > 12 ||
        +m[5] < 1 ||
        +m[5] > 31
      )
        return null;
      const at = new Date(+m[3], +m[4] - 1, +m[5], +m[1], +m[2]);
      return at.getFullYear() === +m[3] &&
        at.getMonth() === +m[4] - 1 &&
        at.getDate() === +m[5]
        ? at.toISOString()
        : null;
    };
    const direct = absolute(anchor?.innerText);
    if (direct) return direct;
    if (!anchor?.id?.endsWith("-time")) return null;
    const opened = Array.from<any>(
      document.querySelectorAll('a[id$="-time"][data-popup-open]'),
    ).filter(visible);
    if (opened.length !== 1 || opened[0] !== anchor) return null;
    const dates = Array.from<any>(
      document.querySelectorAll(
        "[data-base-ui-portal] [data-base-ui-focusable][data-open]",
      ),
    )
      .filter(visible)
      .map((node) => absolute(node.innerText))
      .filter(Boolean);
    return dates.length === 1 ? dates[0] : null;
  };
  const timeId = (time: any) =>
    time
      ?.closest("a")
      ?.getAttribute("href")
      ?.match(/\/status\/(\d+)/)?.[1] ?? null;
  const all = Array.from<any>(
    document.querySelectorAll<HTMLElement>("article"),
  ).filter(visible);
  const firstTime = all[0] && primaryTime(all[0]);
  const candidates = targetId
    ? all.filter((a: any) => {
        const primary = primaryTime(a)?.closest("a")?.getAttribute("href");
        return (
          primary && new RegExp(`/status/${targetId}(?:$|[/?#])`).test(primary)
        );
      })
    : all;
  const posts = candidates.slice(offset, offset + limit).map((a: any) => {
    const time = primaryTime(a);
    const primary = time?.closest("a")?.getAttribute("href") ?? null;
    const links = [
      ...new Set(
        Array.from<any>(a.querySelectorAll("a[href]"))
          .filter(visible)
          .map((l: any) => l.getAttribute("href")),
      ),
    ];
    const buttons = Array.from<any>(a.querySelectorAll("button"))
      .filter((b) => visible(b) && outsideBody(a, b))
      .map((b: any) => ({
        label: b.getAttribute("aria-label") || b.innerText,
        disabled: b.hasAttribute("disabled"),
      }));
    const text = a.innerText;
    const nativeTimestamp = nativeDate(time);
    const datetime = time?.getAttribute("datetime") ?? nativeTimestamp;
    const id = primary?.match(/\/status\/(\d+)/)?.[1] ?? null;
    const author = primary?.match(/\/([^/]+)\/status\//)?.[1] ?? null;
    const headers = Array.from<any>(
      a.querySelectorAll('[data-testid="User-Name"]'),
    )
      .filter(visible)
      .filter((header: any) =>
        Array.from<any>(header.querySelectorAll("a[href]")).some(
          (link: any) =>
            visible(link) &&
            link.getAttribute("href")?.toLowerCase() ===
              `/${author}`.toLowerCase(),
        ),
      );
    const header = headers.length === 1 ? headers[0] : null;
    const badges = header
      ? Array.from<any>(
          header.querySelectorAll('svg[data-testid="icon-verified"]'),
        )
          .filter(visible)
          .filter((badge: any) => {
            const style = getComputedStyle(badge);
            return style.visibility !== "hidden" && style.opacity !== "0";
          })
          .filter((badge: any) =>
            /^(?:认证账号|Verified account)$/i.test(
              badge.getAttribute("aria-label") ?? "",
            ),
          )
      : [];
    const blue =
      badges.length === 1 &&
      [
        getComputedStyle(badges[0]).color,
        getComputedStyle(badges[0]).fill,
      ].includes("rgb(29, 155, 240)")
        ? true
        : null;
    const names = header
      ? Array.from<any>(header.querySelectorAll("a[href]"))
          .filter(
            (link: any) =>
              visible(link) &&
              link.getAttribute("href")?.toLowerCase() ===
                `/${author}`.toLowerCase(),
          )
          .map((link: any) => link.innerText?.trim())
          .filter((name: any) => name && !name.startsWith("@"))
      : [];
    const authorIdentity = author
      ? {
          handle: author,
          profileURL: `https://x.com/${author}`,
          name: names.length === 1 ? names[0] : null,
          source: "post-card",
          blue,
          missing: !header
            ? ["unique-author-header-unconfirmed"]
            : blue !== true
              ? ["blue-check-unconfirmed"]
              : [],
        }
      : undefined;
    // Native photos bind to this post's exact media permalink; avatars,
    // article covers and quoted-post photos cannot establish uploaded media.
    const nativeImages = Array.from<any>(a.querySelectorAll("img")).filter(
      (img: any) => {
        const href = img.closest("a[href]")?.getAttribute("href");
        return (
          primary &&
          new RegExp("^" + primary + "/photo/[1-4]$").test(href ?? "")
        );
      },
    );
    const images = [
      ...new Set<any>([
        ...Array.from<any>(
          a.querySelectorAll('[data-testid="tweetPhoto"] img'),
        ),
        ...nativeImages,
      ]),
    ]
      .filter(visible)
      .map((img: any) => ({
        alt: img.getAttribute("alt"),
        src: img.getAttribute("src"),
      }));
    const media = Array.from<any>(
      a.querySelectorAll('[data-testid="videoPlayer"],video'),
    )
      .filter(visible)
      .map((el: any) => ({
        kind: "video",
        label: el.getAttribute("aria-label"),
        poster: el.getAttribute("poster"),
        requiresViewing: true,
      }));
    return {
      id,
      author,
      authorIdentity,
      datetime,
      ...(nativeTimestamp ? { datetimePrecision: "minute" } : {}),
      ...(time?.id?.endsWith("-time") ? { nativeTimeAnchor: time.id } : {}),
      primary,
      text,
      links,
      buttons,
      // View/quote counts may be visible links rather than buttons; collect in this same read.
      metrics: [
        ...buttons,
        ...Array.from<any>(
          a.querySelectorAll('a[href$="/analytics"],a[href$="/quotes"]'),
        )
          .filter(visible)
          .map((link: any) => ({
            label:
              link.getAttribute("aria-label") ||
              `${link.getAttribute("href").endsWith("/analytics") ? "观看" : "引用"} ${link.innerText}`,
          })),
      ],
      images,
      media,
      needsExpansion: /显示更多|Show more/i.test(text),
      missing: [
        !id && "id",
        !author && "author",
        !datetime && "datetime",
        !text && "text",
      ].filter(Boolean),
    };
  });
  // Preserve a bounded selector witness when the current UI cannot bind a primary.
  const unrecognizedCards = () =>
    all.slice(0, 2).map((article: any) => ({
      links: Array.from<any>(article.querySelectorAll("a[href]"))
        .filter(visible)
        .filter((node) => /\/status\//.test(node.getAttribute("href") ?? ""))
        .slice(0, 12)
        .map((node) => ({
          id: node.id,
          href: node.getAttribute("href"),
          text: node.innerText?.slice(0, 120),
        })),
      dates: Array.from<any>(article.querySelectorAll("a,span,div,time,button"))
        .filter(visible)
        .filter((node) => {
          const text = node.innerText?.trim() ?? "";
          return text.length < 150 && /\d{1,2}:\d{2}.*\d{4}年/.test(text);
        })
        .slice(-3)
        .map((node) => ({
          tag: node.tagName,
          id: node.id,
          text: node.innerText,
          html: node.outerHTML?.slice(0, 1800),
        })),
      root: { tag: article.tagName, role: article.getAttribute?.("role") },
    }));
  const versionLinks = Array.from<any>(
    document.querySelectorAll<HTMLElement>("a[href]"),
  )
    .filter(visible)
    .filter((a: any) =>
      /最新版本|查看最新帖子|Latest version|View latest/i.test(a.innerText),
    )
    .slice(0, 5)
    .map((a: any) => ({ label: a.innerText, href: a.getAttribute("href") }));
  const emptyEvidence =
    all.length === 0
      ? [
          ...new Set(
            Array.from<any>(document.querySelectorAll<HTMLElement>("main span"))
              .filter(visible)
              .map((e: any) => e.innerText?.trim())
              .filter(
                (text: any) =>
                  text &&
                  text.length <= 400 &&
                  !text.includes("\n") &&
                  /^(?:没有.*结果|未找到.*结果|No results for)/i.test(text),
              ),
          ),
        ].slice(0, 2)
      : [];
  const columns = all.length
    ? []
    : Array.from<any>(
        document.querySelectorAll('main [data-testid="primaryColumn"]'),
      ).filter(visible);
  const primary = columns.length === 1 ? columns[0] : null;
  const retry = primary
    ? Array.from<any>(primary.querySelectorAll("button")).filter(
        (button: any) =>
          visible(button) &&
          /^(?:重试|Retry|Try again)$/i.test(button.innerText.trim()) &&
          /^(?:出错了。请尝试重新加载。|Something went wrong\. Try reloading\.)\s*(?:重试|Retry|Try again)$/i.test(
            button.parentElement?.innerText.trim() ?? "",
          ),
      )
    : [];
  const postSurface = () => {
    const mains = Array.from<any>(document.querySelectorAll("main")).filter(
      visible,
    );
    const main = mains.length === 1 ? mains[0] : null;
    const editor =
      main?.querySelectorAll(
        '[contenteditable="true"],textarea,input,[role="textbox"]',
      ).length > 0;
    const text: string[] = [];
    let visited = 0,
      length = 0;
    const excluded =
      'script,style,template,[hidden],[aria-hidden="true"],[contenteditable="true"],textarea,input,[role="textbox"]';
    const collect = (node: any) => {
      if (++visited > 300 || length >= 640) return;
      if (node.nodeType === 3) {
        const parent = node.parentElement;
        if (!parent || !visible(parent) || parent.closest(excluded)) return;
        if (typeof getComputedStyle === "function") {
          const style = getComputedStyle(parent);
          if (style.visibility === "hidden" || style.opacity === "0") return;
        }
        const value = node.textContent?.trim().slice(0, 640 - length);
        if (value) {
          text.push(value);
          length += value.length + 1;
        }
        return;
      }
      if (node.nodeType === 1 && (!visible(node) || node.closest(excluded)))
        return;
      for (const child of node.childNodes ?? []) {
        if (visited >= 300 || length >= 640) break;
        collect(child);
      }
    };
    if (main) collect(main);
    return {
      documentTitle: String(document.title ?? "").slice(0, 160),
      readyState: document.readyState,
      visibleMainCount: mains.length,
      visibleRoleArticles: Array.from<any>(
        document.querySelectorAll('[role="article"]'),
      ).filter(visible).length,
      ...(editor ? { editorTextOmitted: true } : {}),
      ...(main ? { mainText: text.join("\n").slice(0, 640) } : {}),
    };
  };
  const surface = !all.length && !emptyEvidence.length ? postSurface() : null;
  if (
    surface?.visibleMainCount === 1 &&
    surface.visibleRoleArticles === 0 &&
    surface.readyState === "complete" &&
    typeof location !== "undefined" &&
    typeof URL === "function"
  ) {
    try {
      const route = new URL(location.href);
      const query = route.searchParams.get("q");
      const label = `没有找到“${query}”的结果`;
      if (
        route.origin === "https://x.com" &&
        route.pathname === "/search" &&
        query &&
        label.length <= 400 &&
        surface.mainText?.split("\n").filter((line) => line.trim() === label)
          .length === 1
      )
        emptyEvidence.push(label);
    } catch {
      /* An invalid route cannot establish an empty result. */
    }
  }
  return {
    ...(surface && !emptyEvidence.length ? { postSurface: surface } : {}),
    ...(retry.length === 1
      ? {
          loadError: {
            code: "timeline-load-error",
            retryLabel: retry[0].innerText.trim(),
          },
        }
      : {}),
    ...(all.length && !posts.some((post: any) => post.id)
      ? { unrecognizedPostCards: unrecognizedCards() }
      : {}),
    firstRenderedId: timeId(firstTime),
    renderedArticles: all.length,
    renderedIds: all.map((a) => timeId(primaryTime(a))).filter(Boolean),
    viewportScrollTop: document.scrollingElement?.scrollTop,
    atRenderedTail:
      Boolean(document.scrollingElement) &&
      document.scrollingElement!.scrollTop +
        document.scrollingElement!.clientHeight >=
        document.scrollingElement!.scrollHeight - 2,
    loading: Array.from(document.querySelectorAll('[role="progressbar"]')).some(
      (el: any) =>
        visible(el) &&
        getComputedStyle(el).visibility !== "hidden" &&
        getComputedStyle(el).opacity !== "0" &&
        !el.closest('[aria-hidden="true"]'),
    ),
    matched: candidates.length,
    offset,
    moreInDOM: candidates.length > offset + posts.length,
    pageComplete: false,
    needsStateCheck: all.length === 0 && emptyEvidence.length === 0,
    posts,
    versionLinks,
    emptyEvidence,
    alerts: Array.from<any>(
      document.querySelectorAll<HTMLElement>('[role="alert"]'),
    )
      .filter(visible)
      .map((e: any) => e.innerText),
  };
}

export function changes(
  result: any,
  cache: any,
  page: any,
  fresh: any = false,
): any {
  const unchangedIds: any[] = [];
  const posts = result.posts.filter((post: any) => {
    if (!post.id) return true;
    const key = `${page}|${post.id}`;
    const value = JSON.stringify(post);
    const changed = cache[key] !== value;
    cache[key] = value;
    if (!fresh && !changed) unchangedIds.push(post.id);
    return fresh || changed;
  });
  const outputChars = JSON.stringify({ ...result, posts, unchangedIds }).length;
  const optimizationHint =
    outputChars > 8000
      ? posts.length > 1
        ? "缩小读取窗口或按已观察ID定向读取；保留完整正文"
        : "单篇证据本身长，保留全文，不截断"
      : null;
  return {
    ...result,
    posts,
    unchanged: result.posts.length - posts.length,
    unchangedIds,
    fresh,
    outputChars,
    optimizationHint,
  };
}
