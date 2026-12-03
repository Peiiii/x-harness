import test from "node:test";
import assert from "node:assert/strict";
import { DOMSubmission } from "../dist/browser-dom-submission.js";
import { PlatformWriting } from "../dist/platform-writing.js";

function fixture({
  media = true,
  mismatch = false,
  alert = false,
  rebind = true,
  foreignMedia = false,
} = {}) {
  const body =
    "Synthetic long technical post about a local workspace and a reproducible agent experiment. Additional original text.";
  const prefix = body.slice(0, 83);
  let expanded = false,
    text = "",
    submissions = 0,
    expansions = 0;
  const session = {};
  const current = () => ({
    page: "https://x.com/compose/post",
    needsStateCheck: false,
    alerts: alert ? ["Account restricted"] : [],
    editorText: text,
    replyToId: expanded && rebind ? "123" : null,
    accountHandle: "owner",
    replyContexts: ["回复 @peer\n显示更多\n" + (expanded ? body : prefix)],
    replyQuotes: [
      expanded
        ? body
        : (mismatch
            ? "Another completely unrelated long original text."
            : prefix) +
          (media
            ? foreignMedia
              ? "\nhttps://example.com/not-media"
              : media === "bare"
                ? "\npic.x.com/Synthetic123"
                : "\nhttps://\npic.x.com/Synthetic123"
            : ""),
    ],
  });
  const more = {
    click: async () => {
      expanded = true;
      expansions++;
    },
  };
  const dialog = {
    getByRole: () => more,
    filter() {
      return this;
    },
  };
  const writer = new DOMSubmission({
    session,
    observe: async () => current(),
    unique: async (value) => value,
    locator: (role) =>
      role === "dialog" ? dialog : { waitFor: async () => {} },
    tab: {
      url: async () => "https://x.com/compose/post",
      playwright: { getByText: () => ({ waitFor: async () => {} }) },
    },
  });
  const platform = new PlatformWriting({
    observed: async () => current(),
    readPost: async () => ({
      page: "https://x.com/peer/status/123",
      posts: [{ id: "123" }],
      alerts: [],
      needsStateCheck: false,
    }),
    browser: {
      act: async (command) => {
        if (command.operation === "openReply")
          return writer.finishDOMAction(
            command,
            { loc: { click: async () => {} } },
            {},
            {
              page: "https://x.com/peer/status/123",
              posts: [{ body, author: "peer" }],
            },
          );
        if (command.operation === "fillComposer") text = command.text;
        if (command.operation === "submitReply") {
          submissions++;
          return { submitted: true };
        }
      },
    },
  });
  return { platform, counts: () => ({ expansions, submissions }) };
}

test("a rendered media URL on a collapsed reply quote must not prevent read-only expansion and exact rebinding", async () => {
  for (const media of [true, "bare"]) {
    const f = fixture({ media });
    await f.platform.submitReply({
      kind: "reply",
      postId: "123",
      text: "Reviewed reply",
      accountHandle: "owner",
    });
    assert.deepEqual(f.counts(), { expansions: 1, submissions: 1 });
  }
});

test("plain collapsed quotes retain their existing expansion path", async () => {
  const f = fixture({ media: false });
  await f.platform.submitReply({
    kind: "reply",
    postId: "123",
    text: "Reviewed reply",
    accountHandle: "owner",
  });
  assert.deepEqual(f.counts(), { expansions: 1, submissions: 1 });
});

for (const mode of [
  { mismatch: true },
  { alert: true },
  { rebind: false },
  { foreignMedia: true },
])
  test(
    "expansion cannot authorize submission when the original parent or final binding is missing: " +
      JSON.stringify(mode),
    async () => {
      const f = fixture(mode);
      await assert.rejects(() =>
        f.platform.submitReply({
          kind: "reply",
          postId: "123",
          text: "Reviewed reply",
          accountHandle: "owner",
        }),
      );
      assert.equal(f.counts().submissions, 0);
      assert.equal(f.counts().expansions, mode.rebind === false ? 1 : 0);
    },
  );
