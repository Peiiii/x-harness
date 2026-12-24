export function nativePostFixture({ popup = false, duplicate = false } = {}) {
  const stamp = new Date(2026, 11, 20, 6, 28);
  const id = (
    ((BigInt(stamp.getTime()) - 1288834974657n) << 22n) +
    123n
  ).toString();
  const all = (n) => n.children.flatMap((c) => [c, ...all(c)]);
  const match = (n, css) =>
    css.split(",").some((part) => {
      const s = part.trim();
      if (
        [
          "article",
          "time",
          "button",
          "video",
          "main",
          "span",
          "a",
          "img",
        ].includes(s)
      )
        return n.tag === s;
      if (s === 'a[href*="/status/"]')
        return n.tag === "a" && n.attrs.href?.includes("/status/");
      if (s === "a[href]") return n.tag === "a" && n.attrs.href;
      if (s === 'a[id$="-time"][href]')
        return n.tag === "a" && n.attrs.id?.endsWith("-time") && n.attrs.href;
      if (s === 'a[id$="-time"][data-popup-open]')
        return (
          n.tag === "a" &&
          n.attrs.id?.endsWith("-time") &&
          n.hasAttribute("data-popup-open")
        );
      if (s === '[lang][dir="auto"]')
        return Boolean(n.attrs.lang) && n.attrs.dir === "auto";
      if (s === '[id$="-text"]') return n.attrs.id?.endsWith("-text");
      const a = s.match(/^\[([^=]+)="([^"]+)"\]$/);
      return !!a && n.attrs[a[1]] === a[2];
    });
  class N {
    constructor(tag, attrs = {}, text = "", children = []) {
      Object.assign(this, {
        tag,
        tagName: tag.toUpperCase(),
        attrs,
        text,
        children,
      });
      for (const c of children) c.parentElement = this;
    }
    contains(other) {
      let node = other;
      while (node) {
        if (node === this) return true;
        node = node.parentElement;
      }
      return false;
    }
    get id() {
      return this.attrs.id;
    }
    get innerText() {
      return [this.text, ...this.children.map((c) => c.innerText)]
        .filter(Boolean)
        .join("\n");
    }
    getAttribute(k) {
      return this.attrs[k] ?? null;
    }
    hasAttribute(k) {
      return k in this.attrs;
    }
    getClientRects() {
      return [{}];
    }
    closest(css) {
      let n = this;
      while (n) {
        if (match(n, css)) return n;
        n = n.parentElement;
      }
      return null;
    }
    querySelectorAll(css) {
      return all(this).filter((n) => match(n, css));
    }
    querySelector(css) {
      return this.querySelectorAll(css)[0] ?? null;
    }
  }
  const anchor = new N(
    "a",
    {
      id: "synthetic-time",
      href: "/Writer/status/" + id,
      ...(popup ? { "data-popup-open": "" } : {}),
    },
    "7分钟",
  );
  const body = new N(
    "span",
    { id: "synthetic-text" },
    "Synthetic full body\n\nSecond paragraph.",
  );
  const article = new N("article", { role: "none" }, "", [anchor, body]);
  if (duplicate)
    article.children.push(
      new N("a", { id: "other-time", href: "/Other/status/999" }, "8分钟"),
    );
  const profile = new N(
    "a",
    { href: "/Writer", "aria-label": "个人资料" },
    "Profile",
  );
  const tooltip = new N("div", {}, "06:28 · 2026年12月20日");
  const document = {
    querySelectorAll(css) {
      if (css === "article") return [article];
      if (css === "a[href]") return [profile, ...article.querySelectorAll(css)];
      if (css === 'a[id$="-time"][data-popup-open]')
        return article.querySelectorAll(css);
      if (css === "[data-base-ui-portal] [data-base-ui-focusable][data-open]")
        return popup ? [tooltip] : [];
      return [];
    },
    scrollingElement: null,
  };
  const context = {
    document,
    location: {
      href: "https://x.com/Writer/status/" + id,
      pathname: "/Writer/status/" + id,
    },
    getComputedStyle: () => ({ visibility: "visible", opacity: "1" }),
  };
  return { context, id, anchor, body, article, tooltip, stamp };
}
