import test from "node:test";
import assert from "node:assert/strict";
import { PlatformWriting } from "../dist/platform-writing.js";
test("relative original candidate permalinks resolve against the observed X page before an absolute-time read", async () => {
  let read;
  const writing = new PlatformWriting({
    readPost: async (target) => {
      read = target;
      return { posts: [] };
    },
  });
  const action = {
    kind: "original",
    accountHandle: "Writer",
    text: "Synthetic exact original body",
    beforeIds: [],
  };
  await writing.readOriginalCandidate(action, {
    page: "https://x.com/Writer",
    posts: [
      {
        id: "123",
        author: "Writer",
        body: action.text,
        primary: "/Writer/status/123",
      },
    ],
  });
  assert.equal(read.url, "https://x.com/Writer/status/123");
  assert.equal(read.postId, "123");
  read = undefined;
  await writing.readOriginalCandidate(action, {
    page: "https://x.com/Writer",
    posts: [
      {
        id: "123",
        author: "Writer",
        body: action.text,
        primary: "/Other/status/123",
      },
    ],
  });
  assert.equal(read, undefined);
});
