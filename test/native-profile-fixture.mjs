export function nativeProfileFixture(options = {}) {
  const matches = (node, css) =>
    css.split(",").some((part) => {
      const s = part.trim(),
        tag = s.match(/^[a-z0-9]+/i)?.[0];
      if (tag && node.tag !== tag) return false;
      const attrs = [...s.matchAll(/\[([^=\]]+)(?:="([^"]*)")?\]/g)];
      return attrs.every(([, name, value]) =>
        value === undefined
          ? Object.hasOwn(node.attrs, name)
          : node.attrs[name] === value,
      );
    });
  class Node {
    constructor(tag, attrs = {}, text = "", children = []) {
      Object.assign(this, { tag, attrs, text, children });
      for (const n of children) n.parentElement = this;
    }
    get id() {
      return this.attrs.id;
    }
    get disabled() {
      return this.attrs.disabled === true;
    }
    get innerText() {
      return [this.text, ...this.children.map((n) => n.innerText)]
        .filter(Boolean)
        .join("\n");
    }
    get textContent() {
      return this.innerText;
    }
    getAttribute(name) {
      return this.attrs[name] ?? null;
    }
    getClientRects() {
      return this.hidden ? [] : [{}];
    }
    contains(other) {
      let n = other;
      while (n) {
        if (n === this) return true;
        n = n.parentElement;
      }
      return false;
    }
    all() {
      return this.children.flatMap((n) => [n, ...n.all()]);
    }
    querySelectorAll(css) {
      return this.all().filter((n) => matches(n, css));
    }
    querySelector(css) {
      return this.querySelectorAll(css)[0] ?? null;
    }
    closest(css) {
      let n = this;
      while (n) {
        if (matches(n, css)) return n;
        n = n.parentElement;
      }
      return null;
    }
    compareDocumentPosition(other) {
      let root = this;
      while (root.parentElement) root = root.parentElement;
      const all = [root, ...root.all()];
      return all.indexOf(this) < all.indexOf(other) ? 4 : 2;
    }
  }
  const h1 = new Node("h1", { dir: "auto" }, "Builder");
  const handle = new Node("span", { dir: "ltr" }, "@Builder");
  const badge = new Node("svg", { "aria-label": "认证账号" }, "", [
    new Node("use", { href: options.icon ?? "#icon-verified-premium-color" }),
  ]);
  const identity = new Node("div", {}, "", [
    new Node("span", {}, "", [h1, badge]),
    new Node("span", {}, "", [
      handle,
      ...(options.inbound ? [new Node("div", {}, "关注了你")] : []),
    ]),
  ]);
  const photo = new Node("a", { href: "/Builder/photo" }, "photo");
  const following = new Node(
    "a",
    { href: "/Builder/following" },
    "1,091 正在关注",
  );
  const followers = new Node(
    "a",
    { href: "/Builder/verified_followers" },
    "841 关注者",
  );
  const bio = new Node(
    "div",
    { dir: "auto" },
    options.bio ?? "Builds useful software",
  );
  const details = new Node("div", {}, "", [
    photo,
    identity,
    bio,
    following,
    followers,
  ]);
  const control = new Node(
    "button",
    {
      "aria-label": options.label ?? "关注 @Builder",
      id: "base-ui-profile-control",
    },
    "关注",
  );
  const tabs = new Node("div", { role: "tablist" }, "帖子");
  const article = new Node("article", {}, "", [
    new Node("h1", {}, "Other"),
    new Node(
      "button",
      { "aria-label": "关注 @Other", id: "suggested" },
      "关注",
    ),
  ]);
  const frame = new Node("div", {}, "", [details, control, tabs, article]);
  const main = new Node("main", {}, "", [
    new Node("div", {}, "sticky name", [
      new Node("svg", { "aria-label": "认证账号" }, "", [
        new Node("use", { href: "#icon-verified-premium-color" }),
      ]),
    ]),
    frame,
  ]);
  const document = {
    querySelector: (css) => (css === "main" ? main : main.querySelector(css)),
    querySelectorAll: (css) => main.querySelectorAll(css),
  };
  return {
    main,
    h1,
    handle,
    badge,
    photo,
    following,
    followers,
    bio,
    identity,
    control,
    tabs,
    frame,
    Node,
    context: {
      document,
      location: { href: options.url ?? "https://x.com/Builder" },
      getComputedStyle: () => ({
        color: "rgb(29, 155, 240)",
        fill: "rgb(29, 155, 240)",
      }),
    },
  };
}
