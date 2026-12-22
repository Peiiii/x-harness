import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import * as readers from "../dist/readers-posts.js";
function observe(links) {
  const main = {
    querySelectorAll: () =>
      links.map(([href, text, hidden = false]) => ({
        getAttribute: () => href,
        innerText: text,
        getClientRects: () => (hidden ? [] : [{}]),
      })),
  };
  return JSON.parse(
    JSON.stringify(
      runInNewContext(
        "(" + readers.readArticlePreviews.toString() + ")({limit:20})",
        {
          URL,
          location: { origin: "https://x.com" },
          document: { querySelector: () => main },
        },
      ),
    ),
  );
}
test("visible canonical Article cards are incomplete discovery evidence, not full article bodies", () => {
  const rows = observe([
    ["/builder/status/123", "10小时"],
    ["/builder/status/123", "文章\nA useful title\nVisible summary"],
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].author, "builder");
  assert.equal(rows[0].primary, "/builder/status/123");
  assert.equal(rows[0].body, "A useful title\nVisible summary");
  assert.equal(rows[0].needsExpansion, true);
  assert.equal(rows[0].contentKind, "article");
  assert.equal(rows[0].datetime, null);
});
test("unbound, hidden, cross-origin and ordinary text never become Article previews", () => {
  assert.deepEqual(
    observe([
      ["/builder", "文章\nTitle"],
      ["https://other.test/builder/status/123", "文章\nTitle"],
      ["/builder/status/123", "普通内容"],
      ["/builder/status/124", "文章\nHidden", true],
    ]),
    [],
  );
});
test("ambiguous duplicate Article bodies are not arbitrarily chosen", () => {
  assert.deepEqual(
    observe([
      ["/builder/status/123", "Article\nOne"],
      ["/builder/status/123", "Article\nOther"],
    ]),
    [],
  );
});

test("same-origin absolute Article permalinks retain their canonical identity", () => {
  const rows = observe([
    [
      "https://x.com/builder/status/123?ref=source",
      "Article\nA visible preview",
    ],
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].primary, "/builder/status/123");
  assert.equal(rows[0].needsExpansion, true);
});

test("case-equivalent Article identities are deduplicated and ambiguous relative paths are rejected", () => {
  assert.equal(
    observe([
      ["/Builder/status/123", "Article\nOne"],
      ["/builder/status/123", "Article\nOne"],
    ]).length,
    1,
  );
  assert.deepEqual(observe([["builder/status/123", "Article\nOne"]]), []);
});
