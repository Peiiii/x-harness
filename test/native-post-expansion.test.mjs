import test from "node:test";
import assert from "node:assert/strict";
import { DOMEditing } from "../dist/browser-dom-editing.js";

function fixture({
  cardCount = 1,
  buttonCount = 1,
  postId = "123",
  primary = "/writer/status/123",
  native = true,
} = {}) {
  const effects = [];
  const pattern = /^(显示更多|Show more)$/i;
  const text = {
    count: async () => 2,
    click: async () => effects.push("text"),
  };
  const button = {
    count: async () => buttonCount,
    click: async () => effects.push("button"),
  };
  const card = {
    count: async () => cardCount,
    filter: ({ has, visible }) => {
      assert.equal(visible, true);
      assert.match(has.selector, /href="\/writer\/status\/123"/);
      if (native) assert.match(has.selector, /id="card-123-time"/);
      return card;
    },
    getByRole: (role, { name }) => {
      assert.equal(role, "button");
      assert.equal(name.source, pattern.source);
      return button;
    },
    getByText: () => text,
  };
  const role = {
    count: async () => 2,
    filter: () => role,
    getByText: () => text,
  };
  const current = {
    query: { view: "posts" },
    result: {
      page: "https://x.com/search?q=example",
      accountHandle: "owner",
      posts: [
        {
          id: postId,
          primary,
          nativeTimeAnchor: native ? "card-123-time" : undefined,
          buttons: [{ label: "显示更多", disabled: false }],
          needsExpansion: true,
        },
      ],
    },
  };
  const session = { current };
  const editing = new DOMEditing({
    session,
    tab: {
      playwright: {
        locator: (selector) => (selector === "article" ? card : { selector }),
      },
    },
    locator: () => role,
    unique: async (loc) => {
      const n = await loc.count();
      if (n !== 1) throw Error("DOM语义控件不唯一 count=" + n);
      return loc;
    },
    observe: async () => {},
  });
  return { editing, effects, session };
}
test("native expansion uses the observed exact time anchor and semantic button despite duplicate role/text matches", async () => {
  const f = fixture();
  await f.editing.expandPost({ postId: "123" });
  assert.deepEqual(f.effects, ["button"]);
  assert.equal(f.session.current, null);
});
for (const options of [
  { cardCount: 2 },
  { buttonCount: 2 },
  { buttonCount: 0 },
])
  test(
    "true native card/control ambiguity never clicks " +
      JSON.stringify(options),
    async () => {
      const f = fixture(options);
      await assert.rejects(
        f.editing.expandPost({ postId: "123" }),
        /控件不唯一/,
      );
      assert.deepEqual(f.effects, []);
    },
  );
test("native expansion cannot borrow another post permalink or observed target", async () => {
  const f = fixture({ primary: "/writer/status/999" });
  await assert.rejects(
    f.editing.expandPost({ postId: "123" }),
    /精确原生帖子链接/,
  );
  assert.deepEqual(f.effects, []);
  const g = fixture({ postId: "999" });
  await assert.rejects(g.editing.expandPost({ postId: "123" }), /唯一原帖/);
  assert.deepEqual(g.effects, []);
});
