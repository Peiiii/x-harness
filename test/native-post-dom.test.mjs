import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { readPosts } from "../dist/readers-posts.js";
import { readXSurface } from "../dist/browser.js";
import { publicationTime } from "../dist/publication-time.js";
import { DOMNativePostTime } from "../dist/browser-dom-native-time.js";
import { nativePostFixture } from "./native-post-dom-fixture.mjs";
const read = (f) =>
  runInNewContext("(" + readPosts.toString() + ")({})", f.context);
test("new native card binds exact primary/body and requires an observed absolute tooltip", () => {
  const f = nativePostFixture();
  let raw = read(f);
  assert.equal(raw.posts[0].id, f.id);
  assert.equal(raw.posts[0].datetime, null);
  assert.ok(Number.isNaN(publicationTime(raw.posts[0])));
  f.anchor.attrs["data-popup-open"] = "";
  f.context.document.querySelectorAll = ((original) => (css) =>
    css === "[data-base-ui-portal] [data-base-ui-focusable][data-open]"
      ? [f.tooltip]
      : original(css))(
    f.context.document.querySelectorAll.bind(f.context.document),
  );
  raw = read(f);
  assert.equal(raw.posts[0].datetimePrecision, "minute");
  assert.equal(publicationTime(raw.posts[0]), f.stamp.getTime());
  const surface = runInNewContext(
    "(" +
      readXSurface.toString() +
      ')({view:"posts",posts:' +
      JSON.stringify(raw.posts) +
      "})",
    f.context,
  );
  assert.equal(surface.bodies[0].body, f.body.innerText);
  f.tooltip.text = "06:29 · 2026年12月20日";
  assert.ok(Number.isNaN(publicationTime(read(f).posts[0])));
});
test("ambiguous native primary anchors do not choose an arbitrary post", () => {
  const f = nativePostFixture({ duplicate: true, popup: true });
  assert.equal(read(f).posts[0].id, null);
});
test("native absolute-time hydration hovers the exact observed anchor without navigation or clicks", async () => {
  let hovered = 0,
    reads = 0;
  const original = {
    page: "https://x.com/Writer",
    accountHandle: "Writer",
    posts: [
      {
        id: "123",
        primary: "/Writer/status/123",
        nativeTimeAnchor: "synthetic-time",
        datetime: null,
      },
    ],
  };
  const tab = {
    playwright: {
      locator: (selector) => {
        assert.match(selector, /synthetic-time/);
        return {
          filter() {
            return this;
          },
          count: async () => 1,
          hover: async () => {
            hovered++;
          },
        };
      },
      evaluate: async () => {
        reads++;
        return {
          ...original,
          posts: [
            {
              ...original.posts[0],
              datetime: "2026-12-20T06:28:00Z",
              datetimePrecision: "minute",
            },
          ],
        };
      },
    },
  };
  const result = await new DOMNativePostTime(tab, () => {}).hydrate(
    { view: "posts" },
    original,
  );
  assert.equal(hovered, 1);
  assert.equal(reads, 1);
  assert.ok(result.posts[0].datetime);
});
test("legacy cards require no extra hover or observation", async () => {
  const original = { posts: [{ id: "123", datetime: "2026-12-20T06:28:00Z" }] };
  assert.equal(
    await new DOMNativePostTime({}, () => {}).hydrate(
      { view: "posts" },
      original,
    ),
    original,
  );
});

test("native time hydration refuses a changed actor without assigning a date", async () => {
  const post = {
    id: "123",
    primary: "/Writer/status/123",
    nativeTimeAnchor: "synthetic-time",
    datetime: null,
  };
  const result = {
    page: "https://x.com/Writer",
    accountHandle: "Writer",
    posts: [post],
  };
  const tab = {
    playwright: {
      locator: () => ({
        filter() {
          return this;
        },
        count: async () => 1,
        hover: async () => {},
      }),
      evaluate: async () => ({
        ...result,
        accountHandle: "Other",
        posts: [{ ...post, datetime: "2026-12-20T06:28:00Z" }],
      }),
    },
  };
  assert.equal(
    (
      await new DOMNativePostTime(tab, () => {}).hydrate(
        { view: "posts" },
        result,
      )
    ).needsStateCheck,
    true,
  );
  assert.equal(post.datetime, null);
});

test("multiple open timestamp tooltips cannot supply an absolute date", () => {
  const f = nativePostFixture({ popup: true });
  const original = f.context.document.querySelectorAll.bind(f.context.document);
  f.context.document.querySelectorAll = (css) =>
    css === "[data-base-ui-portal] [data-base-ui-focusable][data-open]"
      ? [f.tooltip, f.tooltip]
      : original(css);
  assert.equal(read(f).posts[0].datetime, null);
});

test("detail absolute date permalinks without time-suffix IDs bind the same post and unique body", () => {
  const f = nativePostFixture();
  f.anchor.attrs.id = "arbitrary-detail-timestamp";
  f.anchor.text = "6:28 · 2026年12月20日";
  const raw = read(f);
  assert.equal(raw.posts[0].id, f.id);
  assert.equal(publicationTime(raw.posts[0]), f.stamp.getTime());
  const surface = runInNewContext(
    "(" +
      readXSurface.toString() +
      ')({view:"posts",posts:' +
      JSON.stringify(raw.posts) +
      "})",
    f.context,
  );
  assert.equal(surface.bodies[0].body, f.body.innerText);
});

test("a date permalink embedded in native body text cannot establish primary identity", () => {
  const f = nativePostFixture();
  f.anchor.attrs.id = "arbitrary-detail-timestamp";
  f.anchor.text = "6:28 · 2026年12月20日";
  f.article.children = [f.body];
  f.body.children = [f.anchor];
  f.anchor.parentElement = f.body;
  assert.equal(read(f).posts[0].id, null);
});

test("native detail bodies can use one localized content root without generated text IDs", () => {
  const f = nativePostFixture();
  f.anchor.attrs.id = "detail-date";
  f.anchor.text = "6:28 · 2026年12月20日";
  f.body.attrs = { lang: "zh", dir: "auto" };
  const raw = read(f);
  const surface = runInNewContext(
    "(" +
      readXSurface.toString() +
      ')({view:"posts",posts:' +
      JSON.stringify(raw.posts) +
      "})",
    f.context,
  );
  assert.equal(surface.bodies[0].body, f.body.innerText);
  const second = new f.body.constructor(
    "div",
    { lang: "zh", dir: "auto" },
    "Other content",
  );
  second.parentElement = f.article;
  f.article.children.push(second);
  const ambiguous = runInNewContext(
    "(" +
      readXSurface.toString() +
      ')({view:"posts",posts:' +
      JSON.stringify(raw.posts) +
      "})",
    f.context,
  );
  assert.equal(ambiguous.bodies[0].body, null);
});

test("native displayed text preserves paragraphs while the optional URL representation uses observed destinations", () => {
  const f = nativePostFixture();
  f.anchor.attrs.id = "detail-date";
  f.anchor.text = "6:28 · 2026年12月20日";
  f.body.attrs = { lang: "en", dir: "auto" };
  f.body.nodeType = 1;
  f.body.text = "Visit github.com/example/repo\n\nNext paragraph";
  const link = new f.body.constructor(
    "a",
    { href: "https://github.com/example/repo" },
    "github.com/example/repo",
  );
  link.nodeType = 1;
  link.childNodes = [{ nodeType: 3, textContent: link.text }];
  f.body.childNodes = [
    { nodeType: 3, textContent: "Visit " },
    link,
    { nodeType: 3, textContent: "\n\nNext paragraph" },
  ];
  const raw = read(f);
  const surface = runInNewContext(
    "(" +
      readXSurface.toString() +
      ')({view:"posts",posts:' +
      JSON.stringify(raw.posts) +
      "})",
    f.context,
  );
  assert.equal(surface.bodies[0].body, f.body.text);
  assert.equal(
    surface.bodies[0].bodyWithLinkProtocols,
    "Visit https://github.com/example/repo\n\nNext paragraph",
  );
});

test("a localized quoted body inside another post link cannot become the owning post body", () => {
  const f = nativePostFixture();
  f.anchor.attrs.id = "detail-date";
  f.anchor.text = "6:28 · 2026年12月20日";
  f.body.attrs = { lang: "zh", dir: "auto" };
  const quote = new f.body.constructor("a", { href: "/Other/status/999" }, "", [
    f.body,
  ]);
  quote.parentElement = f.article;
  f.article.children = [f.anchor, quote];
  const raw = read(f);
  const surface = runInNewContext(
    "(" +
      readXSurface.toString() +
      ')({view:"posts",posts:' +
      JSON.stringify(raw.posts) +
      "})",
    f.context,
  );
  assert.equal(surface.bodies[0].body, null);
});

test("native photos retain original ALT and exclude avatars, article covers and quoted media", () => {
  const f = nativePostFixture();
  const N = f.body.constructor;
  const photo = new N("img", {
    alt: "Original complete description",
    src: "https://pbs.twimg.com/media/synthetic.jpg",
  });
  const own = new N("a", { href: "/Writer/status/" + f.id + "/photo/1" }, "", [
    photo,
  ]);
  const quote = new N("a", { href: "/Other/status/999/photo/1" }, "", [
    new N("img", { alt: "Quote", src: "quote" }),
  ]);
  const avatar = new N("a", { href: "/Writer" }, "", [
    new N("img", { alt: "Avatar", src: "avatar" }),
  ]);
  for (const node of [
    own,
    quote,
    avatar,
    new N("img", { alt: "Cover", src: "cover" }),
  ]) {
    node.parentElement = f.article;
    f.article.children.push(node);
  }
  const images = read(f).posts[0].images;
  assert.equal(images.length, 1);
  assert.equal(images[0].alt, "Original complete description");
  assert.equal(images[0].src, "https://pbs.twimg.com/media/synthetic.jpg");
});
