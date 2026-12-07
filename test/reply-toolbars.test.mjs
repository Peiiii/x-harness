import test from "node:test";
import assert from "node:assert/strict";
import { DOMEditing } from "../dist/browser-dom-editing.js";

function fixture(
  labels,
  { live = labels.length, articles = 1, primary = "/peer/status/123" } = {},
) {
  const button = { first: () => button, count: async () => 1 };
  const controls = { count: async () => live, first: () => button };
  const article = { count: async () => articles, getByRole: () => controls };
  const adapter = new DOMEditing({
    session: {
      current: {
        query: { targetId: "123" },
        result: {
          posts: [
            {
              primary,
              buttons: labels.map((label) => ({ label, disabled: false })),
            },
          ],
        },
      },
    },
    unique: async (value) => {
      assert.equal(await value.count(), 1, "scope remains unique");
      return value;
    },
    locator: () => ({ filter: () => article }),
    tab: { playwright: { locator: () => ({}) } },
    observe: async () => ({}),
  });
  return { adapter, button };
}

test("identical reply toolbars in one exact article select one observed control", async () => {
  for (const live of [1, 2]) {
    const { adapter, button } = fixture(["32 回复。回复", "32 回复。回复"], {
      live,
    });
    assert.equal((await adapter.openReply({ postId: "123" })).loc, button);
  }
});

test("different reply controls, another article and newly added controls stay rejected", async () => {
  for (const [labels, options] of [
    [["32 回复。回复", "Reply"], {}],
    [["32 回复。回复", "32 回复。回复"], { live: 3 }],
    [["32 回复。回复", "32 回复。回复"], { articles: 2 }],
    [["32 回复。回复", "32 回复。回复"], { primary: "/peer/status/124" }],
  ]) {
    await assert.rejects(() =>
      fixture(labels, options).adapter.openReply({ postId: "123" }),
    );
  }
});
