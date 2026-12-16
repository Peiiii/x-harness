import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
const { readXSurface } = await import(
  process.env.X_READ_SURFACE_TEST_MODULE ?? "../dist/diagnostics.js"
);
import { fixture, NOW } from "./fixtures.mjs";

const reviewed =
  "Specific reviewed description.\n\n项目地址：github.com/example/project";
function observation({
  tail = "ject",
  href = "https://t.co/example",
  hiddenTail = true,
  protocol = "http://",
  surface = false,
  clipped = true,
  ellipsisAriaHidden = true,
  composer = false,
  suffix = "",
  linkTag = "A",
  enclosingHref,
  contextSurface = false,
} = {}) {
  class Element {
    constructor(tagName, children = [], attrs = {}) {
      Object.assign(this, {
        tagName,
        childNodes: children,
        attrs,
        nodeType: 1,
      });
      for (const child of children)
        if (child.nodeType === 1) child.parentElement = this;
    }
    get textContent() {
      return this.childNodes.map((child) => child.textContent).join("");
    }
    getAttribute(key) {
      return this.attrs[key] ?? null;
    }
    getClientRects() {
      return [1];
    }
    closest(selector) {
      for (let node = this; node; node = node.parentElement)
        if (selector === "a" && node.tagName === "A") return node;
      return null;
    }
    querySelectorAll(selector) {
      const descendants = this.childNodes.filter(
        (child) => child.nodeType === 1,
      );
      return descendants.flatMap((child) => [
        ...((selector === "span" ||
          (selector === 'span[aria-hidden="true"]' &&
            child.attrs["aria-hidden"] === "true")) &&
        child.tagName === "SPAN"
          ? [child]
          : []),
        ...child.querySelectorAll(selector),
      ]);
    }
  }
  const text = (value) => ({ nodeType: 3, textContent: value });
  const span = (value, opacity) =>
    new Element("SPAN", [text(value)], { "aria-hidden": "true", opacity });
  const link = new Element(
    linkTag,
    clipped
      ? [
          span(protocol, "0"),
          text("github.com/example/pro"),
          hiddenTail ? span(tail, "0") : text(tail),
          new Element("SPAN", [text("…")], {
            ...(ellipsisAriaHidden ? { "aria-hidden": "true" } : {}),
            opacity: "1",
          }),
        ]
      : [span(protocol, "0"), text("github.com/example/pro" + tail)],
    { href },
  );
  const body = new Element("DIV", [
    text("Specific reviewed description.\n\n项目地址："),
    enclosingHref ? new Element("A", [link], { href: enclosingHref }) : link,
    text(suffix),
  ]);
  const primary = new Element("A", [], { href: "/Pei/status/123" });
  const article = new Element("ARTICLE");
  article.querySelectorAll = (selector) =>
    selector === "time"
      ? [{ getClientRects: () => [1], closest: () => primary }]
      : selector === '[data-testid="tweetText"]'
        ? [body]
        : [];
  const dialog = new Element("DIV");
  body.innerText =
    "Specific reviewed description.\n\n项目地址：\n" +
    protocol +
    "\ngithub.com/example/pro" +
    tail +
    (clipped ? "…" : "") +
    suffix;
  dialog.innerText =
    "Draft\n" + body.innerText + "\n引用 Nested source\n回复 @Peer";
  dialog.querySelectorAll = (selector) =>
    selector === '[data-testid="tweetText"]' ? [body] : [];
  const context = vm.createContext({
    location: { href: "https://x.com/Pei/status/123" },
    getComputedStyle: (el) => ({ opacity: el.attrs.opacity ?? "1" }),
    document: {
      querySelectorAll: (selector) =>
        selector === "article"
          ? [article]
          : selector === '[role="dialog"]' && composer
            ? [dialog]
            : [],
    },
    input: composer
      ? { view: "composer" }
      : {
          view: "posts",
          posts: [{ id: "123", primary: "/Pei/status/123" }],
        },
  });
  vm.runInContext(`var read = ${readXSurface.toString()}`, context);
  const observed = vm.runInContext("read(input)", context);
  if (contextSurface) return observed;
  if (composer) return observed.replyQuotes[0];
  const result = observed.bodies[0];
  return surface ? result : result.body;
}

test("a truncated t.co anchor preserves its observed hidden path tail and excludes only rendering protocol and ellipsis", () => {
  assert.equal(observation(), reviewed);
  assert.equal(
    observation({ tail: "different" }),
    reviewed.replace("project", "prodifferent"),
  );
});
test("ordinary links and authored ellipsis are not rewritten without the observed truncated-link structure", () => {
  assert.equal(
    observation({ href: "https://other.example/link" }),
    reviewed.replace("project", "pro…"),
  );
  assert.equal(observation({ hiddenTail: false }), reviewed + "…");
});
for (const [name, change, status] of [
  ["exact observed URL", {}, "verified"],
  ["different complete path", { tail: "different" }, "unknown"],
  ["different author", { author: "other" }, "unknown"],
  [
    "old publication",
    { datetime: new Date(NOW - 1000).toISOString() },
    "unknown",
  ],
  ["missing reviewed image", { images: [] }, "unknown"],
])
  test(`root recovery keeps ${name} boundary without submission`, async (t) => {
    const f = fixture(t, { planned: [0, 1, 0], actionKinds: ["original"] });
    f.edit((s) => {
      Object.assign(s.actions[0], {
        status: "unknown",
        text: reviewed,
        intentAt: new Date(NOW).toISOString(),
        beforeIds: [],
        assets: [{ path: "/synthetic/image.png", alt: "preview" }],
      });
      s.items.find((i) => i.kind === "original").unknown = 1;
    });
    f.platform.readPost = async () => ({
      posts: [
        {
          id: "123",
          author: "Pei",
          datetime: new Date(NOW).toISOString(),
          body: observation(change),
          images: [{ alt: "preview" }],
          ...Object.fromEntries(
            Object.entries(change).filter(([key]) => key !== "tail"),
          ),
        },
      ],
      alerts: [],
    });
    const result = await f.harness.verifyPublishedPost({
      taskId: "round-1",
      draftPath: f.draft,
      publicURL: "https://x.com/Pei/status/123",
      evidenceRef: f.proof,
    });
    assert.equal(result.status, status);
    assert.equal(f.writes.length, 0);
  });

for (const [name, change, status] of [
  ["observed HTTPS protocol", {}, "verified"],
  ["unclipped HTTPS protocol", { clipped: false }, "verified"],
  [
    "unclipped different protocol",
    { clipped: false, protocol: "http://" },
    "unknown",
  ],
  [
    "unclipped different path",
    { clipped: false, tail: "different" },
    "unknown",
  ],
  [
    "unclipped ordinary anchor",
    { clipped: false, href: "https://other.example/link" },
    "unknown",
  ],
  ["a different protocol", { protocol: "http://" }, "unknown"],
  ["a different path", { tail: "different" }, "unknown"],
  [
    "unproven protocol on an ordinary anchor",
    { href: "https://other.example/link" },
    "unknown",
  ],
])
  test(`explicit URL recovery preserves ${name} without another submission`, async (t) => {
    const f = fixture(t, { planned: [0, 1, 0], actionKinds: ["original"] });
    f.edit((s) => {
      Object.assign(s.actions[0], {
        status: "unknown",
        text: reviewed.replace("github.com", "https://github.com"),
        intentAt: new Date(NOW).toISOString(),
        beforeIds: [],
      });
      s.items.find((i) => i.kind === "original").unknown = 1;
    });
    const observed = observation({
      protocol: "https://",
      ...change,
      surface: true,
    });
    f.platform.readPost = async () => ({
      posts: [
        {
          ...observed,
          id: "123",
          author: "Pei",
          datetime: new Date(NOW).toISOString(),
        },
      ],
      alerts: [],
    });
    const result = await f.harness.verifyPublishedPost({
      taskId: "round-1",
      draftPath: f.draft,
      publicURL: "https://x.com/Pei/status/123",
      evidenceRef: f.proof,
    });
    assert.equal(result.status, status);
    assert.equal(f.writes.length, 0);
  });

for (const protocol of ["http://", "https://"])
  test(
    "observed hidden URL tail survives an unlabelled visible ellipsis: " +
      protocol,
    () => {
      assert.equal(
        observation({ protocol, ellipsisAriaHidden: false }),
        reviewed,
      );
    },
  );

test("reply quote canonicalization retains an external URL between unchanged paragraphs", () => {
  const suffix =
    "\n\nAn independent reviewed paragraph after the same external URL.";
  assert.equal(
    observation({ composer: true, ellipsisAriaHidden: false, suffix }),
    reviewed + suffix,
  );
  assert.equal(
    observation({
      composer: true,
      ellipsisAriaHidden: false,
      suffix,
      tail: "different",
    }),
    reviewed.replace("project", "prodifferent") + suffix,
  );
});

test("unlabelled ellipsis still requires the t.co anchor and hidden complete tail", () => {
  assert.equal(
    observation({
      ellipsisAriaHidden: false,
      href: "https://other.example/link",
    }),
    reviewed.replace("project", "pro…"),
  );
  assert.equal(
    observation({ ellipsisAriaHidden: false, hiddenTail: false }),
    reviewed + "…",
  );
});

for (const ellipsisAriaHidden of [true, false])
  test(
    "inert reply preview preserves an observed clipped URL: labelled=" +
      ellipsisAriaHidden,
    () => {
      const suffix = "\n\nA distinct reviewed sentence after the URL.";
      assert.equal(
        observation({
          composer: true,
          linkTag: "SPAN",
          href: "",
          ellipsisAriaHidden,
          suffix,
        }),
        reviewed + suffix,
      );
    },
  );
test("an inert wrapper inside an unrelated anchor cannot reinterpret its destination", () => {
  assert.equal(
    observation({
      composer: true,
      linkTag: "SPAN",
      href: "",
      enclosingHref: "https://unrelated.example/link",
    }),
    reviewed.replace("project", "pro…"),
  );
});

test("reply dialog uses the same observed decorated URL text as its parent preview", () => {
  const suffix = "\nhttps://x.com/Quoted/status/456";
  const value = observation({ composer: true, contextSurface: true, suffix });
  assert.equal(value.replyQuotes[0], reviewed + suffix);
  assert.equal(
    value.replyContexts[0],
    "Draft\n" + reviewed + suffix + "\n引用 Nested source\n回复 @Peer",
  );
});
test("reply dialog canonicalization retains a changed observed URL and surrounding context", () => {
  const value = observation({
    composer: true,
    contextSurface: true,
    tail: "different",
    suffix: "\nA distinct assertion",
  });
  assert.equal(
    value.replyContexts[0],
    "Draft\n" +
      reviewed.replace("project", "prodifferent") +
      "\nA distinct assertion\n引用 Nested source\n回复 @Peer",
  );
});
