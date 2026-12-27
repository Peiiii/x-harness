import test from "node:test";
import assert from "node:assert/strict";
import { PlatformWriting } from "../dist/platform-writing.js";
import { DOMNavigation } from "../dist/browser-dom-navigation.js";
import { receiptReadinessHint } from "../dist/original-receipt-prefix.js";

const text =
  "A synthetic original opening with enough distinctive words to identify the observed partial card safely.\n\n" +
  "The reviewed complete body continues here. ".repeat(8);
const intentAt = "2026-11-01T10:00:01Z",
  stamp = "2026-11-01T10:00:22.736Z";
const id = (
  ((BigInt(Date.parse(stamp)) - 1288834974657n) << 22n) +
  12345n
).toString();
const action = {
  id: "synthetic-original",
  kind: "original",
  status: "unknown",
  accountHandle: "writer",
  accountURL: "https://x.com/writer",
  accountEvidenceRef: "observed-account",
  text,
  intentAt,
  beforeIds: [],
};
async function run({
  a = {},
  post = {},
  source = {},
  detail = {},
  full = {},
  extra = [],
  context,
  error,
} = {}) {
  const actual = { ...action, ...a };
  const before = JSON.stringify(actual);
  let reads = 0;
  const card = {
    id,
    author: "writer",
    primary: "/writer/status/" + id,
    body: text.slice(0, 110),
    needsExpansion: true,
    missing: ["datetime"],
    ...post,
  };
  const value = {
    page: action.accountURL,
    accountHandle: "writer",
    fresh: true,
    observedAt: "2026-11-01T10:00:30Z",
    posts: [card, ...extra],
    ...source,
  };
  const writing = new PlatformWriting({
    open: async () => value,
    observed: async () => value,
    clock: () => Date.parse("2026-11-01T10:01:00Z"),
    browser: {
      capabilities: () => ["refreshPosts"],
      act: () => assert.fail("no activation or extra refresh"),
    },
    readPost: async (target) => {
      reads++;
      assert.equal(target.postId, id);
      assert.equal(target.url, "https://x.com/writer/status/" + id);
      assert.equal(target.expand, true);
      if (error) throw Error(error);
      return {
        page: target.url,
        accountHandle: "writer",
        fresh: true,
        observedAt: "2026-11-01T10:00:31Z",
        posts: [
          {
            ...card,
            body: text,
            needsExpansion: false,
            missing: [],
            datetime: stamp,
            ...full,
          },
        ],
        ...detail,
      };
    },
  });
  const result = await writing.findSubmission(actual, context);
  assert.equal(JSON.stringify(actual), before);
  return { result, reads };
}
test("one unique own collapsed new original is read through its observed detail, then fully verified", async () => {
  const r = await run();
  assert.equal(r.reads, 1);
  assert.equal(r.result.verified, true);
  assert.equal(r.result.publicId, id);
});
test("a collapsed card with a date still needs its full body", async () => {
  const r = await run({ post: { datetime: stamp } });
  assert.equal(r.reads, 1);
  assert.equal(r.result.verified, true);
});
test("a same-account case variant in the observed detail route retains its identity", async () => {
  const r = await run({
    detail: { page: "https://x.com/WRITER/status/" + id },
  });
  assert.equal(r.reads, 1);
  assert.equal(r.result.verified, true);
});
for (const [name, change] of Object.entries({
  baseline: { context: { phase: "baseline" } },
  prepared: { a: { status: "prepared" } },
  old: { a: { beforeIds: [id] } },
  foreign: { post: { author: "other" } },
  short: { post: { body: "Too short" } },
  noGap: { post: { needsExpansion: false } },
  extraGap: { post: { missing: ["body"] } },
  reply: { post: { replyToId: "99" } },
  quote: { post: { quoteCards: [{ id: "99" }] } },
  stale: { source: { fresh: false } },
  actor: { source: { accountHandle: "other" } },
  noTime: { source: { observedAt: undefined } },
  alert: { source: { alerts: ["challenge"] } },
  uncertain: { source: { needsStateCheck: true } },
  url: { post: { primary: "https://other.invalid/writer/status/" + id } },
  ambiguous: {
    extra: [
      {
        id: "123",
        author: "writer",
        primary: "/writer/status/123",
        body: text.slice(0, 110),
        needsExpansion: true,
        missing: ["datetime"],
      },
    ],
  },
}))
  test(
    "no detail read for untrusted collapsed candidate: " + name,
    async () => {
      const r = await run(change);
      assert.equal(r.reads, 0);
      assert.equal(r.result.verified, false);
    },
  );
for (const [name, change] of Object.entries({
  body: { full: { body: "Wrong body" } },
  id: { full: { id: "123" } },
  actor: { detail: { accountHandle: "other" } },
  route: { detail: { page: "https://x.com/home" } },
  stale: { detail: { fresh: false } },
  older: { detail: { observedAt: "2026-11-01T10:00:29Z" } },
  missingTime: { detail: { observedAt: undefined } },
  alert: { detail: { alerts: ["challenge"] } },
  uncertain: { detail: { needsStateCheck: true } },
  partial: { full: { needsExpansion: true } },
  date: { full: { datetime: "2026-11-01T09:00:00Z" } },
  reply: { full: { replyToId: "99" } },
  quote: { full: { quoteCards: [{ id: "99" }] } },
  quoteSource: { full: { quoteSource: { id: "99" } } },
}))
  test("detail does not verify for " + name, async () => {
    const r = await run(change);
    assert.equal(r.reads, 1);
    assert.equal(r.result.verified, false);
  });
test("a failed original detail read never retries or submits", async () => {
  await assert.rejects(run({ error: "detail timeout" }), /detail timeout/);
});

test("a clean same-account original profile uses one real reload and a short display hint", async () => {
  let reloads = 0,
    waits = 0;
  const session = {
    current: {
      query: { view: "posts" },
      result: {
        page: action.accountURL,
        accountHandle: "writer",
        hasUnsavedEditor: false,
        posts: [],
      },
    },
  };
  const cards = {
    filter(q) {
      assert.ok(q.hasText instanceof RegExp);
      assert.ok(q.hasText.test(text.slice(0, 110)));
      return this;
    },
    first() {
      return this;
    },
    waitFor: async () => {
      waits++;
    },
  };
  const nav = new DOMNavigation({
    session,
    observe: async () => assert.fail("no extra inspection"),
    tab: {
      url: async () => action.accountURL,
      reload: async () => {
        reloads++;
      },
      playwright: {
        getByRole: (role) => {
          assert.equal(role, "article");
          return cards;
        },
        locator: () => assert.fail("no cached tab round trip"),
      },
    },
  });
  await nav.refreshPosts({
    url: action.accountURL,
    evidenceRef: "original-owned-profile",
    expectedText: text,
  });
  assert.equal(reloads, 1);
  assert.equal(waits, 1);
});
test("a pending editor blocks original receipt refresh without discarding it", async () => {
  let reloads = 0;
  const nav = new DOMNavigation({
    session: { current: { result: { hasUnsavedEditor: true } } },
    observe: async () => ({}),
    tab: {
      url: async () => action.accountURL,
      reload: async () => {
        reloads++;
      },
    },
  });
  await assert.rejects(
    nav.refreshPosts({
      url: action.accountURL,
      evidenceRef: "original",
      expectedText: text,
    }),
    /unsaved-editor/,
  );
  assert.equal(reloads, 0);
});
test("display hints quote metacharacters and normalize whitespace without requiring a folded tail", () => {
  const hint = receiptReadinessHint(
    "Synthetic [literal] (opening).\n\n" + "Long continuation ".repeat(20),
  );
  assert.ok(
    hint.test(
      "Synthetic [literal] (opening).\nLong continuation Long continuation Long continuation",
    ),
  );
  assert.equal(hint.test("Synthetic literal opening Long continuation"), false);
});
