import test from "node:test";
import assert from "node:assert/strict";
import { readArticleReplyWindow } from "../dist/article-reply-receipt.js";
const action = {
  kind: "reply",
  postId: "123",
  url: "https://x.com/Source/status/123",
  accountHandle: "Writer",
  evidenceRef: "original",
  text: "Reviewed reply",
};
const root = {
  id: "123",
  author: "Source",
  articleTitle: "A complete Article",
  needsExpansion: false,
};
const value = {
  page: action.url,
  accountHandle: "Writer",
  fresh: true,
  alerts: [],
  posts: [root],
};
const matches = (p) => p.author === "Writer" && p.body === action.text;
const window = {
  ...value,
  threadConfirmed: true,
  threadIds: ["123", "456"],
  posts: [
    root,
    {
      id: "456",
      author: "Writer",
      body: action.text,
      primary: "/Writer/status/456",
    },
  ],
};
test("a verified source Article uses one bounded thread read and only returns the observed reply candidate", async () => {
  let reads = 0;
  const r = await readArticleReplyWindow(
    action,
    value,
    async (input) => {
      reads++;
      assert.equal(input.target.postId, "123");
      assert.equal(input.maxPages, 3);
      assert.equal(input.timeBudgetMs, 15000);
      return { windows: [window] };
    },
    matches,
  );
  assert.equal(r, window);
  assert.equal(reads, 1);
  assert.equal(r.verified, undefined);
});
for (const [name, change] of [
  ["alert", (v) => (v.alerts = ["HTTP 429"])],
  ["wrong actor", (v) => (v.accountHandle = "Other")],
  ["wrong route", (v) => (v.page = "https://x.com/Other/status/999")],
  ["ordinary post", (v) => delete v.posts[0].articleTitle],
])
  test("does not read comments for " + name, async () => {
    let reads = 0,
      v = structuredClone(value);
    change(v);
    await readArticleReplyWindow(
      action,
      v,
      async () => {
        reads++;
      },
      matches,
    );
    assert.equal(reads, 0);
  });
test("a refusal or lost thread stops verification rather than allowing a refreshed alternate read", async () => {
  for (const result of [
    { alerts: ["HTTP 429"], windows: [] },
    { needsStateCheck: true, windows: [] },
    { windows: [{ ...window, threadConfirmed: false }] },
    { windows: [{ ...window, accountHandle: "Other" }] },
  ]) {
    const r = await readArticleReplyWindow(
      action,
      value,
      async () => result,
      matches,
    );
    assert.equal(r.needsStateCheck, true);
  }
});
