import test from "node:test";
import assert from "node:assert/strict";
import { DOMEditing } from "../dist/browser-dom-editing.js";

function fixture({
  texts = 1,
  sourceId = "123",
  articles = 1,
  primary = "/peer/status/123",
} = {}) {
  const session = {
    current: {
      query: { targetId: "123" },
      result: {
        posts: [
          {
            id: sourceId,
            author: "peer",
            body: "Reviewed source",
            primary,
            buttons: [{ label: "Repost" }],
          },
        ],
      },
    },
  };
  const presses = [];
  const button = {
    count: async () => 1,
    press: async (key) => presses.push(key),
  };
  const text = (n) => ({
    first: () => text(Math.min(n, 1)),
    waitFor: async () => {
      if (n !== 1) throw Error("Chrome page condition timed out");
    },
  });
  const article = { count: async () => articles, getByRole: () => button };
  const adapter = new DOMEditing({
    session,
    unique: async (value) => {
      assert.equal(await value.count(), 1);
      return value;
    },
    locator: () => ({ filter: () => article }),
    tab: {
      playwright: {
        locator: () => ({}),
        getByRole: () => ({ ...button, waitFor: async () => {} }),
        getByTestId: (id) => {
          assert.equal(id, "attachments");
          return {
            getByTestId: (child) => {
              assert.equal(child, "tweetText");
              return text(texts);
            },
          };
        },
      },
    },
    observe: async () => ({}),
  });
  return { adapter, session, presses };
}

for (const texts of [1, 2])
  test(`quote readiness accepts ${texts} rendered text nodes without submitting`, async () => {
    const f = fixture({ texts });
    assert.equal(
      (await f.adapter.openQuoteComposer({ postId: "123" })).completed,
      true,
    );
    assert.deepEqual(f.session.quoteBinding, {
      postId: "123",
      author: "peer",
      body: "Reviewed source",
    });
    assert.deepEqual(f.presses, ["Enter", "Enter"]);
  });

for (const options of [{ texts: 0 }, { sourceId: "124" }, { articles: 2 }])
  test(`missing card or ambiguous source retains refusal ${JSON.stringify(options)}`, async () => {
    const f = fixture(options);
    await assert.rejects(() => f.adapter.openQuoteComposer({ postId: "123" }));
    assert.equal(f.session.quoteBinding, null);
  });

for (const primary of ["/peer/status/123", "/peer/status/123/history"])
  test(`quote readiness preserves edited timestamp support ${primary}`, async () => {
    const f = fixture({ texts: 2, primary });
    await f.adapter.openQuoteComposer({ postId: "123" });
    assert.equal(f.session.quoteBinding.postId, "123");
  });
for (const primary of ["/peer/status/124/history", "/peer/status/123/photo/1"])
  test(`other source and suffix remain refused ${primary}`, async () => {
    const f = fixture({ primary });
    await assert.rejects(() => f.adapter.openQuoteComposer({ postId: "123" }));
    assert.equal(f.session.quoteBinding, null);
  });
