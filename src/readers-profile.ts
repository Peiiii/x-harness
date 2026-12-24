import type { BoundaryRecord } from "./boundary.js";

// Profile selectors are the visible controls observed in the live X workflow.
// Missing/ambiguous counters remain unknown; rounded counts carry their precision.
export function readProfile({ handle }: any = {}): any {
  if (!/^[A-Za-z0-9_]{1,15}$/.test(handle ?? ""))
    throw new Error("需要已观察的X handle");
  const visible = (el: any) => el.getClientRects().length > 0;
  const main = document.querySelector("main");
  if (!main)
    return {
      handle,
      blue: null,
      relationship: "unknown",
      inboundRelationship: "unknown",
      alerts: ["missing-main"],
      observedAt: new Date().toISOString(),
    };
  const native = (() => {
    if (main.querySelectorAll('[data-testid="UserName"]').length) return null;
    const outside = (node: any) =>
      visible(node) &&
      !node.closest(
        'article,[role="article"],[role="link"][aria-labelledby],aside',
      );
    const names = Array.from<any>(main.querySelectorAll("h1")).filter(outside);
    const handles = Array.from<any>(
      main.querySelectorAll('span[dir="ltr"]'),
    ).filter(
      (node: any) =>
        outside(node) &&
        node.innerText.trim().toLowerCase() === "@" + handle.toLowerCase(),
    );
    const tabs = Array.from<any>(
      main.querySelectorAll('[role="tablist"]'),
    ).filter(outside);
    if (names.length !== 1 || handles.length !== 1 || tabs.length !== 1)
      return null;
    const route = new URL(location.href);
    if (
      route.origin !== "https://x.com" ||
      route.pathname.replace(/\/$/, "").toLowerCase() !==
        "/" + handle.toLowerCase()
    )
      return null;
    const name = names[0];
    let identity = name.parentElement;
    while (identity && identity !== main && !identity.contains(handles[0]))
      identity = identity.parentElement;
    if (!identity || identity === main) return null;
    const links = Array.from<any>(main.querySelectorAll("a[href]")).filter(
      outside,
    );
    const exactLinks = (suffix: string) =>
      links.filter(
        (node: any) =>
          node.getAttribute("href")?.toLowerCase() ===
          "/" + handle.toLowerCase() + "/" + suffix,
      );
    const photo = exactLinks("photo"),
      outgoing = exactLinks("following"),
      incoming = links.filter((node: any) =>
        new RegExp(
          "^/" + handle + "/(?:followers|verified_followers)$",
          "i",
        ).test(node.getAttribute("href") ?? ""),
      );
    if (photo.length !== 1 || outgoing.length !== 1 || incoming.length !== 1)
      return null;
    let details = identity;
    while (
      details &&
      details !== main &&
      ![photo[0], outgoing[0], incoming[0]].every((node) =>
        details.contains(node),
      )
    )
      details = details.parentElement;
    if (
      !details ||
      details === main ||
      details.querySelector('article,[role="article"],[role="tablist"]')
    )
      return null;
    const controls = Array.from<any>(main.querySelectorAll("button")).filter(
      (button: any) =>
        outside(button) &&
        !button.disabled &&
        (details.contains(button) ||
          Boolean(name.compareDocumentPosition(button) & 4)) &&
        Boolean(button.compareDocumentPosition(tabs[0]) & 4) &&
        new RegExp(
          "^(?:关注|回关|取消关注|正在关注|Follow|Follow back|Following|Unfollow) @" +
            handle +
            "$",
          "i",
        ).test(button.getAttribute("aria-label") ?? ""),
    );
    const alerts = Array.from<any>(document.querySelectorAll('[role="alert"]'))
      .filter(visible)
      .map((node: any) => node.innerText);
    const busy = Array.from<any>(
      details.querySelectorAll('[aria-busy="true"],[role="progressbar"]'),
    ).some(
      (node: any) => visible(node) && !node.closest('[aria-hidden="true"]'),
    );
    const ready = controls.length === 1 && !busy && !alerts.length;
    const label = ready ? controls[0].getAttribute("aria-label") : null;
    const following = /^(?:取消关注|正在关注|Following|Unfollow) @/i.test(
      label ?? "",
    );
    const back = /^(?:回关|Follow back) @/i.test(label ?? "");
    const relationship = !ready
      ? "unknown"
      : following
        ? "following"
        : back
          ? "follows-you"
          : "not-following";
    const badges = Array.from<any>(
      identity.querySelectorAll(
        'svg[aria-label="认证账号"],svg[aria-label="Verified account"]',
      ),
    ).filter(visible);
    const blue =
      badges.length === 1
        ? badges[0].querySelector("use")?.getAttribute("href") ===
          "#icon-verified-premium-color"
        : null;
    const indicator = Array.from<any>(
      identity.querySelectorAll("span,div"),
    ).some(
      (node: any) =>
        visible(node) &&
        /^(?:关注了你|Follows you)$/i.test(node.innerText.trim()),
    );
    const bio = Array.from<any>(
      details.querySelectorAll('div[dir="auto"]'),
    ).filter(
      (node: any) =>
        outside(node) && !identity.contains(node) && !node.contains(name),
    );
    const count = (link: any) => {
      const text = link.innerText.trim(),
        match = text.match(/^([\d,.]+)\s*(万|亿|[KMB])?(?:\s|$)/i);
      const factors: any = { 万: 1e4, 亿: 1e8, K: 1e3, M: 1e6, B: 1e9 };
      return {
        value: match
          ? Number(match[1].replaceAll(",", "")) *
            (factors[match[2]?.toUpperCase()] ?? 1)
          : null,
        precision: match ? (match[2] ? "rounded" : "exact") : "unknown",
        text,
        url: new URL(link.getAttribute("href"), route.origin).href,
      };
    };
    const id = ready ? controls[0].id : null;
    return {
      handle,
      layout: "native-profile",
      identityConfirmed: ready,
      blue,
      relationship,
      inboundRelationship:
        ready && (back || indicator) ? "follows-you" : "unknown",
      relationshipControls: controls.map((node: any) =>
        node.getAttribute("aria-label"),
      ),
      profileIdentity: ready
        ? {
            kind: "profile-url",
            url: "https://x.com/" + handle.toLowerCase(),
            name: name.innerText.trim(),
          }
        : null,
      profileControl:
        ready && /^[A-Za-z0-9_:-]+$/.test(id ?? "")
          ? {
              kind: "native-profile",
              id,
              label,
              operation: following ? "unfollow" : "follow",
            }
          : null,
      biography: bio.length === 1 ? bio[0].innerText : null,
      following: count(outgoing[0]),
      followers: count(incoming[0]),
      alerts,
      observedAt: new Date().toISOString(),
    };
  })();
  if (native) return native;
  const buttons = Array.from<any>(main.querySelectorAll("button")).filter(
    (e: any) =>
      visible(e) && !e.closest('article,[data-testid="UserCell"],aside'),
  );
  const labels = buttons.map(
    (b: any) => b.getAttribute("aria-label") || b.innerText,
  );
  const relationship =
    labels.includes(`正在关注 @${handle}`) ||
    labels.includes(`取消关注 @${handle}`) ||
    labels.includes(`Following @${handle}`) ||
    labels.includes(`Unfollow @${handle}`)
      ? "following"
      : labels.includes(`回关 @${handle}`) ||
          labels.includes(`Follow back @${handle}`)
        ? "follows-you"
        : labels.includes(`关注 @${handle}`) ||
            labels.includes(`Follow @${handle}`)
          ? "not-following"
          : "unknown";
  const badges = buttons
    .filter(
      (b: any) =>
        b.getAttribute("aria-label") === "提供已验证账号的详细信息。" &&
        !b.closest('article,[data-testid="UserCell"],aside'),
    )
    .map((b: any) => b.querySelector("svg"))
    .filter(Boolean);
  const blue =
    badges.length === 1
      ? [
          getComputedStyle(badges[0]).color,
          getComputedStyle(badges[0]).fill,
        ].includes("rgb(29, 155, 240)")
      : null;
  const links = Array.from<any>(main.querySelectorAll("a[href]")).filter(
    visible,
  );
  const counter = (suffixes: any) => {
    const matched = links.filter((a: any) =>
      suffixes.some(
        (s: any) =>
          a.getAttribute("href")?.toLowerCase() ===
          `/${handle}/${s}`.toLowerCase(),
      ),
    );
    const texts = [...new Set(matched.map((a: any) => a.innerText.trim()))];
    if (texts.length !== 1)
      return { value: null, text: texts, precision: "unknown" };
    const match = texts[0].match(/^([\d,.]+)\s*(万|亿|[KMB])?/i);
    const factors: BoundaryRecord = {
      万: 1e4,
      亿: 1e8,
      K: 1e3,
      M: 1e6,
      B: 1e9,
    };
    const value = match
      ? Number(match[1].replaceAll(",", "")) *
        (factors[match[2]?.toUpperCase()] ?? 1)
      : null;
    const hrefs = [...new Set(matched.map((a: any) => a.getAttribute("href")))];
    return {
      value: Number.isFinite(value) ? value : null,
      text: texts[0],
      precision: match?.[2] ? "rounded" : "exact",
      url: hrefs.length === 1 ? "https://x.com" + hrefs[0] : null,
    };
  };
  const profileNames = Array.from(
    main.querySelectorAll('[data-testid="UserName"]'),
  ).filter(
    (e: any) =>
      visible(e) && !e.closest('article,[data-testid="UserCell"],aside'),
  );
  const identityConfirmed =
    profileNames.length === 1 &&
    Array.from(profileNames[0].querySelectorAll("span")).some(
      (e: any) =>
        visible(e) &&
        e.textContent?.trim().toLowerCase() === `@${handle}`.toLowerCase(),
    );
  const indicators = Array.from(
    main.querySelectorAll('[data-testid="userFollowIndicator"]'),
  ).filter(
    (e: any) =>
      visible(e) && !e.closest('article,[data-testid="UserCell"],aside'),
  );
  const following = counter(["following"]),
    followers = counter(["followers", "verified_followers"]);
  const relationshipButtons = buttons.filter((button: any) =>
    new RegExp(
      `^(?:正在关注|取消关注|回关|关注|Following|Unfollow|Follow back|Follow) @${handle}$`,
      "i",
    ).test(button.getAttribute("aria-label") || button.innerText),
  );
  const headerComplete = () => {
    if (
      !identityConfirmed ||
      relationshipButtons.length !== 1 ||
      following.value === null ||
      followers.value === null
    )
      return false;
    const counterLinks = links.filter((a: any) =>
      new RegExp(
        `^/${handle}/(?:following|followers|verified_followers)$`,
        "i",
      ).test(a.getAttribute("href") ?? ""),
    );
    if (counterLinks.length < 2) return false;
    const nodes = [relationshipButtons[0], ...counterLinks];
    let header = profileNames[0] as any;
    while (
      header &&
      header !== main &&
      !nodes.every((node: any) => header.contains(node))
    )
      header = header.parentElement;
    if (
      !header ||
      header === main ||
      header.matches?.('[data-testid="primaryColumn"]') ||
      header.querySelector(
        'article,[data-testid="UserCell"],[role="tablist"],[role="feed"]',
      )
    )
      return false;
    return (
      !header.matches?.('[aria-busy="true"]') &&
      !Array.from(
        header.querySelectorAll('[role="progressbar"],[aria-busy="true"]'),
      ).some(visible)
    );
  };
  const identityReady =
    identityConfirmed &&
    relationshipButtons.length === 1 &&
    relationship !== "unknown" &&
    !Array.from(document.querySelectorAll('[role="alert"]')).some(visible);
  const positiveIndicator =
    indicators.length === 1 &&
    /^(?:关注了你|Follows you)$/i.test(indicators[0].textContent?.trim() ?? "");
  const inboundRelationship =
    !identityReady ||
    indicators.length > 1 ||
    (indicators.length === 1 && !positiveIndicator)
      ? "unknown"
      : positiveIndicator || relationship === "follows-you"
        ? "follows-you"
        : headerComplete()
          ? "not-following-you"
          : "unknown";
  return {
    handle,
    identityConfirmed,
    blue,
    relationship,
    inboundRelationship,
    relationshipControls: labels
      .filter(
        (label: any) =>
          label.includes("@" + handle) || /取消关注|订阅/.test(label),
      )
      .slice(0, 5),
    biography:
      main.querySelector<HTMLElement>('[data-testid="UserDescription"]')
        ?.innerText ?? null,
    following,
    followers,
    alerts: Array.from<any>(
      document.querySelectorAll<HTMLElement>('[role="alert"]'),
    )
      .filter(visible)
      .map((a: any) => a.innerText),
    observedAt: new Date().toISOString(),
  };
}

// Bounded visible person cells for a currently loaded follower/following list.
export function readPeople({
  offset = 0,
  limit = 5,
  bulk = false,
}: any = {}): any {
  if (
    !Number.isInteger(offset) ||
    offset < 0 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > (bulk === true ? 1000 : 5)
  )
    throw new Error("人物窗口须为非负offset及1–5 limit");
  const visible = (el: any) => el.getClientRects().length > 0;
  const suffix = new URL(location.href).pathname
    .split("/")
    .filter(Boolean)
    .at(-1);
  const labelsByList: any = {
    following: ["时间线：正在关注", "Timeline: Following"],
    followers: ["时间线：关注者", "Timeline: Followers"],
    verified_followers: ["时间线：认证关注者", "Timeline: Verified followers"],
  };
  const scopes = Array.from<any>(
    document.querySelectorAll(
      'main [data-testid="primaryColumn"] [aria-label]',
    ),
  ).filter(
    (e: any) =>
      visible(e) &&
      (labelsByList[suffix ?? ""] ?? []).includes(e.getAttribute("aria-label")),
  );
  const nativeScopes = (() => {
    if (!(suffix && labelsByList[suffix])) return [];
    const selected = Array.from<any>(
      document.querySelectorAll(
        'main [role="tab"][aria-selected="true"][href]',
      ),
    ).filter(
      (tab: any) =>
        visible(tab) &&
        new URL(
          tab.getAttribute("href"),
          location.href,
        ).pathname.toLowerCase() ===
          new URL(location.href).pathname.toLowerCase(),
    );
    return selected.length === 1
      ? Array.from<any>(
          document.querySelectorAll("main section[aria-labelledby]"),
        ).filter(
          (section: any) =>
            visible(section) &&
            /^(?:时间线|Timeline)$/i.test(
              section.querySelector("h2")?.innerText.trim() ?? "",
            ),
        )
      : [];
  })();
  const scope =
    scopes.length === 1
      ? scopes[0]
      : scopes.length === 0 && nativeScopes.length === 1
        ? nativeScopes[0]
        : null;
  const cells = Array.from<any>(
    scope
      ? scope.querySelectorAll(
          nativeScopes.includes(scope)
            ? 'ul > li > [role="link"][aria-labelledby]'
            : '[data-testid="UserCell"]',
        )
      : document.querySelectorAll(
          'main [data-testid="primaryColumn"] [data-testid="UserCell"]',
        ),
  ).filter(visible);
  const people = cells.slice(offset, offset + limit).map((cell: any) => {
    const links = Array.from<any>(cell.querySelectorAll("a[href]"))
      .filter(visible)
      .map((a: any) => ({ text: a.innerText, href: a.getAttribute("href") }));
    const buttons = Array.from<any>(cell.querySelectorAll("button"))
      .filter(visible)
      .map((b: any) => ({
        label: b.getAttribute("aria-label") || b.innerText,
        disabled: b.disabled,
      }));
    const handles = [
      ...new Set(
        links
          .map((a: any) => a.href?.match(/^\/([A-Za-z0-9_]{1,15})$/)?.[1])
          .filter(Boolean),
      ),
    ];
    const controlHandles = [
      ...new Set(
        buttons
          .map(
            (b: any) =>
              b.label.match(
                /^(?:正在关注|取消关注|回关|关注) @([A-Za-z0-9_]{1,15})$/,
              )?.[1],
          )
          .filter(Boolean),
      ),
    ];
    const bound =
      controlHandles.length === 1 && handles.includes(controlHandles[0]);
    const handle = bound
      ? String(controlHandles[0])
      : handles.length === 1 && !controlHandles.length
        ? String(handles[0])
        : null;
    const badges = [
      ...new Set(
        Array.from<Element>(
          cell.querySelectorAll(
            'svg[data-testid="icon-verified"],svg[aria-label="认证账号"],svg[aria-label="Verified account"]',
          ),
        ).filter(visible),
      ),
    ];
    const blue =
      badges.length === 1
        ? badges[0].querySelector?.("use")
          ? badges[0].querySelector("use")?.getAttribute("href") ===
            "#icon-verified-premium-color"
          : [
              getComputedStyle(badges[0]).color,
              getComputedStyle(badges[0]).fill,
            ].includes("rgb(29, 155, 240)")
        : null;
    const labels = buttons.map((b: any) => b.label);
    const relationship = !handle
      ? "unknown"
      : labels.includes(`正在关注 @${handle}`) ||
          labels.includes(`取消关注 @${handle}`)
        ? "following"
        : labels.includes(`回关 @${handle}`)
          ? "follows-you"
          : labels.includes(`关注 @${handle}`)
            ? "not-following"
            : "unknown";
    const lines = cell.innerText.split("\n");
    const handleAt = handle
      ? lines.findIndex(
          (line: string) =>
            line.trim().toLowerCase() === `@${handle}`.toLowerCase(),
        )
      : -1;
    const intro = handleAt < 0 ? [] : lines.slice(handleAt + 1);
    while (
      intro.length &&
      [
        "",
        "关注了你",
        "正在关注",
        "回关",
        "关注",
        "Following",
        "Follow",
        "Follows you",
      ].includes(intro[0].trim())
    )
      intro.shift();
    const biography = intro.join("\n").trim() || null;
    return {
      text: cell.innerText,
      links,
      buttons,
      handle,
      url: handle ? "https://x.com/" + handle : null,
      blue,
      relationship,
      followsYou:
        (nativeScopes.includes(scope) &&
          bound &&
          relationship === "follows-you") ||
        Array.from<any>(
          cell.querySelectorAll('[data-testid="userFollowIndicator"]'),
        )
          .filter(visible)
          .some((e: any) =>
            /^(?:关注了你|Follows you)$/i.test(
              e.innerText?.trim() ?? e.textContent?.trim() ?? "",
            ),
          ),
      biography,
    };
  });
  const inViewport = cells.filter((cell: any) => {
    if (typeof cell.getBoundingClientRect !== "function") return false;
    const rect = cell.getBoundingClientRect();
    return rect.top > 100 && rect.bottom < window.innerHeight - 60;
  });
  const anchorCell = inViewport.at(-1);
  const anchorLabels = anchorCell
    ? Array.from<any>(anchorCell.querySelectorAll("button"))
        .filter(visible)
        .map((b: any) => b.getAttribute("aria-label") || b.innerText)
    : [];
  const anchorButton = anchorCell
    ? Array.from<any>(anchorCell.querySelectorAll("button")).find((b: any) =>
        /^(?:正在关注|取消关注|回关|关注) @/.test(
          b.getAttribute("aria-label") || b.innerText,
        ),
      )
    : null;
  const anchorHeight = anchorButton?.getBoundingClientRect?.().height;
  const anchorPages =
    anchorHeight > 0
      ? Math.max(
          1,
          Math.min(20, Math.floor((window.innerHeight - 200) / anchorHeight)),
        )
      : 1;
  const anchorHandles = [
    ...new Set(
      anchorLabels
        .map(
          (label: string) =>
            label.match(
              /^(?:正在关注|取消关注|回关|关注) @([A-Za-z0-9_]{1,15})$/,
            )?.[1],
        )
        .filter(Boolean),
    ),
  ];
  const listStart = () => {
    let scroller = cells[0]?.parentElement ?? null;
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
    const first = cells[0]?.getBoundingClientRect?.();
    return scroller &&
      Number.isFinite(scroller.scrollTop) &&
      first &&
      Number.isFinite(window.innerHeight)
      ? scroller.scrollTop <= 3 &&
          first.top >= 0 &&
          first.bottom > 0 &&
          first.top < window.innerHeight
      : null;
  };
  return {
    page: location.href,
    people,
    listBound: Boolean(scope),
    layout: nativeScopes.includes(scope) ? "native" : "legacy",
    atListStart: listStart(),
    scrollAnchor:
      anchorHandles.length === 1
        ? { handle: anchorHandles[0], pages: anchorPages }
        : null,
    offset,
    renderedPeople: cells.length,
    atDocumentStart:
      typeof document.scrollingElement?.scrollTop === "number"
        ? document.scrollingElement.scrollTop <= 3
        : null,
    atDocumentEnd:
      typeof document.scrollingElement?.scrollTop === "number"
        ? document.scrollingElement.scrollTop +
            document.scrollingElement.clientHeight >=
          document.scrollingElement.scrollHeight - 3
        : null,
    moreInDOM: offset + limit < cells.length,
    pageComplete: false,
    needsStateCheck: !people.length,
    missing: people.length ? [] : ["people-cells-not-found"],
    alerts: Array.from<any>(
      document.querySelectorAll<HTMLElement>('[role="alert"]'),
    )
      .filter(visible)
      .map((a: any) => a.innerText),
    observedAt: new Date().toISOString(),
  };
}

// This ranks observed clues, never a predicted follow-back probability.
export function screenCandidates(
  profiles: any,
  { minRatio = 0.8 }: any = {},
): any {
  if (!Array.isArray(profiles) || !Number.isFinite(minRatio) || minRatio <= 0)
    throw new Error("profiles数组和正minRatio必填");
  const seen = new Set();
  return profiles
    .map((p: any) => {
      const key = String(p.handle ?? "").toLowerCase();
      const duplicate = seen.has(key);
      seen.add(key);
      const following = p.following?.value,
        followers = p.followers?.value;
      const ratio =
        Number.isFinite(following) &&
        Number.isFinite(followers) &&
        followers > 0
          ? following / followers
          : null;
      const clues: any[] = [];
      if (typeof p.mutualEvidence === "string" && p.mutualEvidence.trim())
        clues.push({ kind: "explicit-mutual", evidence: p.mutualEvidence });
      if (ratio !== null && ratio >= minRatio)
        clues.push({
          kind: "following-ratio",
          ratio,
          following: p.following,
          followers: p.followers,
          evidence: "关注/粉丝比例线索，非回关概率",
        });
      const rejected = [
        duplicate && "duplicate",
        p.blue !== true && "blue-unconfirmed",
        p.relationship !== "not-following" && "relationship-ineligible",
        p.alerts?.length && "page-alert",
        !clues.length && "no-followback-clue",
        !/^[A-Za-z0-9_]{1,15}$/.test(p.handle ?? "") && "invalid-handle",
      ].filter(Boolean);
      return { ...p, ratio, clues, eligible: rejected.length === 0, rejected };
    })
    .sort(
      (a: any, b: any) =>
        Number(b.eligible) - Number(a.eligible) ||
        Number(b.clues.some((c: any) => c.kind === "explicit-mutual")) -
          Number(a.clues.some((c: any) => c.kind === "explicit-mutual")),
    );
}
