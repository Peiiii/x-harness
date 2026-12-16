import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readXSurface } from "../dist/diagnostics.js";

function readArticle(options = {}) {
  const element = (text = "", visible = true, quote = false) => ({
    innerText: text,
    getClientRects: () => (visible ? [1] : []),
    closest: () => (quote ? {} : null),
    querySelectorAll: () => [],
  });
  const title = element(
    options.emptyTitle ? "" : "Synthetic engineering notes",
  );
  const body = element(
    options.emptyBody ? "" : "First paragraph.\n\nSecond paragraph.\n  code();",
  );
  const view = element("", !options.hidden, options.quote);
  view.querySelectorAll = (q) =>
    q === '[data-testid="twitter-article-title"]'
      ? options.missingTitle
        ? []
        : options.duplicateTitle
          ? [title, title]
          : [title]
      : q === '[data-testid="twitterArticleRichTextView"]'
        ? options.missingBody
          ? []
          : options.duplicateBody
            ? [body, body]
            : [body]
        : [];
  const primary = {
    getAttribute: () =>
      options.wrongId ? "/writer/status/999" : "/writer/status/123",
  };
  const article = element();
  article.querySelectorAll = (q) =>
    q === "time"
      ? [{ getClientRects: () => [1], closest: () => primary }]
      : q === '[data-testid="tweetText"]'
        ? options.mixed
          ? [element("Preview")]
          : options.embeddedTexts
            ? [
                {
                  ...element("Embedded tweet"),
                  closest: (selector) =>
                    selector === '[data-testid="twitterArticleRichTextView"]'
                      ? {}
                      : null,
                },
              ]
            : []
        : q === '[data-testid="twitterArticleReadView"]'
          ? options.preview
            ? []
            : options.duplicateView
              ? [view, view]
              : [view]
          : [];
  const context = vm.createContext({
    location: { href: "https://x.com/writer/status/123" },
    document: { querySelectorAll: (q) => (q === "article" ? [article] : []) },
  });
  context.input = {
    view: "posts",
    posts: [{ id: "123", primary: "/writer/status/123" }],
  };
  vm.runInContext(`var read = ${readXSurface.toString()}`, context);
  const post = vm.runInContext("read(input)", context).bodies[0];
  return options.metadata ? post : post.body;
}

test("exact full Article includes title and visible paragraphs/code formatting", () => {
  assert.equal(
    readArticle(),
    "Synthetic engineering notes\n\nFirst paragraph.\n\nSecond paragraph.\n  code();",
  );
});

for (const boundary of [
  "hidden",
  "quote",
  "preview",
  "wrongId",
  "duplicateView",
  "duplicateTitle",
  "duplicateBody",
  "missingTitle",
  "missingBody",
  "emptyTitle",
  "emptyBody",
  "mixed",
]) {
  test(`Article ${boundary} stays unconfirmed`, () =>
    assert.equal(readArticle({ [boundary]: true }), null));
}

test("only a complete exact unquoted Article carries its title into reply binding", () => {
  assert.equal(
    readArticle({ metadata: true }).articleTitle,
    "Synthetic engineering notes",
  );
  for (const boundary of [
    "hidden",
    "quote",
    "preview",
    "wrongId",
    "duplicateView",
    "mixed",
  ])
    assert.equal(
      readArticle({ metadata: true, [boundary]: true }).articleTitle,
      undefined,
    );
});

test("embedded tweet text inside a complete Article does not invalidate its root body or title", () => {
  const post = readArticle({ embeddedTexts: true, metadata: true });
  assert.equal(post.articleTitle, "Synthetic engineering notes");
  assert.match(post.body, /First paragraph/);
});

test("public readPost result preserves the independently observed Article title", async () => {
  const { readResult, source } = await import("../dist/results.js");
  const post = {
    id: "123",
    author: "writer",
    datetime: "2026-01-01T12:00:00Z",
    ...readArticle({ metadata: true }),
  };
  for (const mode of ["decision", "full"]) {
    const result = readResult(
      "readPost",
      {
        status: "observed",
        posts: [post],
        context: [post],
        threadPosts: [post],
      },
      mode,
    );
    assert.equal(result.post.articleTitle, "Synthetic engineering notes");
    assert.equal(result.context[0].articleTitle, result.post.articleTitle);
    assert.equal(result.threadPosts[0].articleTitle, result.post.articleTitle);
  }
  assert.equal(
    source({ ...post, articleTitle: undefined }).articleTitle,
    undefined,
  );
  assert.equal(
    source({ ...post, articleTitle: { unexpected: true } }).articleTitle,
    undefined,
  );
});
