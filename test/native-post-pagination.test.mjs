import test from "node:test";
import assert from "node:assert/strict";
import { DOMPostPagination } from "../dist/browser-dom-post-pagination.js";
test("native pagination uses the exact observed primary ID without requiring a time child", async () => {
  const queries = [],
    keys = [];
  const post = {
    id: "123",
    primary: "/Writer/status/123",
    nativeTimeAnchor: "observed-time",
  };
  const session = {
    current: { query: { view: "posts" }, result: { posts: [post] } },
  };
  const tab = {
    playwright: {
      locator: (selector) => {
        queries.push(selector);
        return { press: async (key) => keys.push(key) };
      },
    },
  };
  await new DOMPostPagination({
    session,
    tab,
    unique: async (value) => value,
  }).nextPosts({});
  assert.deepEqual(queries, [
    'a[id="observed-time"][href="/Writer/status/123"]',
  ]);
  assert.deepEqual(keys, ["PageDown"]);
  assert.equal(session.current, null);
});
