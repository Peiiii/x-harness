import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readPosts } from "../dist/readers-posts.js";

function observe(withRoot = true) {
  const makeTime = (href) => ({
    getClientRects: () => [1],
    closest: () => ({ getAttribute: () => href }),
    getAttribute: () => "2026-01-01T00:00:00Z",
  });
  const embedded = makeTime("/embedded/status/999"),
    root = makeTime("/writer/status/123");
  const body = { contains: (el) => el === embedded };
  const article = {
    innerText: "Synthetic long article with an embedded post",
    getClientRects: () => [1],
    querySelectorAll: (q) =>
      q === "time"
        ? withRoot
          ? [embedded, root]
          : [embedded]
        : q === '[data-testid="twitterArticleRichTextView"]'
          ? [body]
          : [],
  };
  return vm.runInNewContext(`(${readPosts.toString()})({targetId:"123"})`, {
    document: {
      querySelectorAll: (q) => (q === "article" ? [article] : []),
      scrollingElement: null,
    },
    location: { href: "https://x.com/writer/status/123" },
    getComputedStyle: () => ({}),
  });
}
test("embedded Article timestamps cannot replace the original post's later footer timestamp", () => {
  const value = observe();
  assert.equal(value.posts.length, 1);
  assert.equal(value.posts[0].id, "123");
  assert.equal(value.posts[0].author, "writer");
  assert.equal(value.firstRenderedId, "123");
  assert.deepEqual([...value.renderedIds], ["123"]);
});
test("an embedded timestamp alone cannot establish the original Article identity", () => {
  const value = observe(false);
  assert.equal(value.posts.length, 0);
  assert.equal(value.firstRenderedId, null);
});
