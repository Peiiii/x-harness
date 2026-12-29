import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createPlatformTargets } from "../dist/platform-targets.js";
import { createBusinessHarness } from "../dist/diagnostics.js";
import { fixture, NOW } from "./fixtures.mjs";
import { DOMPostExpansion } from "../dist/browser-dom-post-expansion.js";

function scenario(options = {}) {
  const page = "https://x.com/Reader/status/102";
  const calls = [];
  let expanded = Boolean(options.alreadyExpanded);
  const session = {};
  const root = {
    id: "101",
    author: "Writer",
    primary: "/Writer/status/101",
    nativeTimeAnchor: options.nonNative ? undefined : "post-101-time",
    datetime: "2026-01-01T00:00:00Z",
    buttons: [{ label: "Show more" }],
  };
  const child = {
    id: "102",
    author: "Reader",
    primary: "/Reader/status/102",
    datetime: "2026-01-01T00:01:00Z",
    body: "Was it recovered?",
    replyToId: options.wrongParent
      ? "103"
      : options.unknownParent
        ? undefined
        : "101",
    needsExpansion: false,
  };
  const observe = async (query) => {
    calls.push({ read: query });
    const parent = {
      ...root,
      body: expanded
        ? "The complete original story and its evidence."
        : "The original story…",
      needsExpansion: !expanded,
    };
    const currentChild = {
      ...child,
      ...(options.parentDrift && expanded ? { replyToId: "999" } : {}),
      ...(options.unknownParent &&
      query.replyTargetId &&
      !options.unconfirmedParent
        ? { replyToId: query.replyTargetId }
        : {}),
    };
    const all = [
      parent,
      ...(options.duplicateParent ? [parent] : []),
      currentChild,
    ];
    const posts = query.targetId
      ? all.filter((p) => p.id === query.targetId)
      : all;
    const result = {
      page: options.wrongRoute ? "https://x.com/Other/status/999" : page,
      accountHandle: "Owner",
      posts,
      alerts: [],
      ...options.observation,
    };
    options.transform?.(query, result, { expanded });
    session.current = { query, result };
    return structuredClone(result);
  };
  const control = {
    click: async () => {
      if (!options.stillCollapsed) expanded = true;
      calls.push({ click: "parent" });
    },
  };
  const article = { getByRole: () => control, getByText: () => control };
  const native = new DOMPostExpansion({
    session,
    tab: {
      playwright: {
        locator: (css) => ({
          css,
          filter: ({ has }) => {
            assert.ok(has.css.includes(root.primary));
            return article;
          },
        }),
      },
    },
    locator: () => ({
      filter: ({ has }) => {
        assert.ok(has.css.includes(root.primary));
        return article;
      },
    }),
    unique: async (x) => x,
  });
  const platform = createPlatformTargets({
    open: async () => observe({ view: "posts", targetId: "102" }),
    observed: observe,
    ready: observe,
    browser: options.noExpansionCapability
      ? {}
      : {
          act: async (command) => {
            calls.push(command);
            if (options.expandError) throw Error(options.expandError);
            return native.run(command);
          },
        },
  });
  return {
    platform,
    calls,
    target: {
      postId: "102",
      url: page,
      expand: true,
      includeContext: true,
      includeThread: true,
    },
  };
}

test("a collapsed observed ancestor is expanded through its exact native post before context is accepted", async () => {
  const f = scenario();
  const out = await f.platform.readPost(f.target);
  assert.equal(out.complete, true);
  assert.equal(
    out.context[0].body,
    "The complete original story and its evidence.",
  );
  assert.equal(out.context[0].needsExpansion, false);
  assert.equal(out.posts[0].replyToId, "101");
  assert.deepEqual(
    f.calls.filter((c) => c.operation),
    [{ operation: "expandPost", postId: "101" }],
  );
  assert.equal(f.calls.filter((c) => c.click).length, 1);
});

for (const [name, options] of [
  ["wrong route", { wrongRoute: true }],
  ["wrong parent", { wrongParent: true }],
  ["duplicate parent", { duplicateParent: true }],
  ["missing relationship", { unknownParent: true, unconfirmedParent: true }],
  ["missing capability", { noExpansionCapability: true }],
  [
    "changed actor",
    {
      transform: (q, r) => {
        if (q.targetId === "101") r.accountHandle = "Other";
      },
    },
  ],
  [
    "changed parent identity",
    {
      transform: (q, r) => {
        if (q.targetId === "101") r.posts[0].author = "Other";
      },
    },
  ],
  ["initial uncertain state", { observation: { needsStateCheck: true } }],
  ["initial alert", { observation: { alerts: ["account-check"] } }],
])
  test(`collapsed context refuses unsafe expansion: ${name}`, async () => {
    const f = scenario(options);
    const out = await f.platform.readPost(f.target);
    assert.equal(out.complete, false);
    assert.equal(f.calls.filter((c) => c.operation).length, 0);
  });

test("an unassigned parent relation is confirmed by the existing exact parent observation", async () => {
  const f = scenario({ unknownParent: true });
  const out = await f.platform.readPost(f.target);
  assert.equal(out.complete, true);
  assert.ok(
    f.calls.some(
      (c) => c.read?.targetId === "102" && c.read?.replyTargetId === "101",
    ),
  );
  assert.equal(f.calls.filter((c) => c.operation).length, 1);
});

for (const [name, options] of [
  ["still collapsed", { stillCollapsed: true }],
  ["parent changed after expansion", { parentDrift: true }],
  [
    "actor changed after expansion",
    {
      transform: (q, r, { expanded }) => {
        if (expanded) r.accountHandle = "Other";
      },
    },
  ],
  [
    "route changed after expansion",
    {
      transform: (q, r, { expanded }) => {
        if (expanded) r.page = "https://x.com/Other/status/999";
      },
    },
  ],
])
  test(`expansion acknowledgement is not proof of complete context: ${name}`, async () => {
    const f = scenario(options);
    const out = await f.platform.readPost(f.target);
    assert.equal(out.complete, false);
    assert.equal(f.calls.filter((c) => c.operation).length, 1);
  });

test("already complete context retains its ordinary three-read path", async () => {
  const f = scenario({ alreadyExpanded: true });
  const out = await f.platform.readPost(f.target);
  assert.equal(out.complete, true);
  assert.equal(f.calls.filter((c) => c.read).length, 3);
  assert.equal(f.calls.filter((c) => c.operation).length, 0);
});

for (const target of [
  { expand: false },
  { includeContext: false, includeThread: false },
])
  test(`context expansion is opt-in through the existing flags: ${JSON.stringify(target)}`, async () => {
    const f = scenario();
    await f.platform.readPost({ ...f.target, ...target });
    assert.equal(f.calls.filter((c) => c.read).length, 1);
    assert.equal(f.calls.filter((c) => c.operation).length, 0);
  });

test("public business read accepts exact expanded context and persists it in its own proof", async (t) => {
  const f = scenario(),
    state = fixture(t);
  const api = createBusinessHarness({
    store: state.store,
    clock: () => NOW,
    platform: {
      preflight: () => ({ covered: true }),
      readPost: f.platform.readPost,
      captureProof: ({ observation }) => ({ observation }),
    },
  });
  const out = await api.readPost({
    target: { ...f.target, evidenceRef: state.proof },
    includeContext: true,
    includeThread: true,
    mode: "decision",
  });
  assert.equal(out.status, "observed");
  assert.equal(out.complete, true);
  assert.equal(out.context[0].needsExpansion, false);
  assert.ok(out.evidenceRef);
});

test("public business read preserves a failed expansion instead of submitting or retrying", async (t) => {
  const f = scenario({ expandError: "Owned tab is selected by the user" }),
    state = fixture(t);
  const api = createBusinessHarness({
    store: state.store,
    clock: () => NOW,
    platform: {
      preflight: () => ({ covered: true }),
      readPost: f.platform.readPost,
      captureProof: ({ observation }) => ({ observation }),
    },
  });
  const out = await api.readPost({
    target: { ...f.target, evidenceRef: state.proof },
    includeContext: true,
    includeThread: true,
    mode: "decision",
  });
  assert.equal(out.status, "needsDecision");
  assert.equal(out.complete, false);
  assert.match(
    JSON.parse(readFileSync(out.evidenceRef, "utf8")).diagnostic.error,
    /selected by the user/,
  );
  assert.ok(out.evidenceRef);
  assert.equal(f.calls.filter((c) => c.operation).length, 1);
});

test("at most the four ancestors in the original five-post window are expanded, once each", async () => {
  const expanded = new Set(),
    calls = [],
    page = "https://x.com/Writer/status/105";
  let current;
  const observe = async (q) => {
    const posts = Array.from({ length: 5 }, (_, i) => ({
      id: String(101 + i),
      author: "Writer",
      primary: `/Writer/status/${101 + i}`,
      body: "body",
      datetime: "2026-01-01T00:00:00Z",
      replyToId: i ? String(100 + i) : undefined,
      needsExpansion: i < 4 && !expanded.has(String(101 + i)),
    }));
    current = {
      q,
      posts: q.targetId ? posts.filter((p) => p.id === q.targetId) : posts,
    };
    return { page, accountHandle: "Owner", posts: current.posts, alerts: [] };
  };
  const platform = createPlatformTargets({
    open: async () => observe({ targetId: "105" }),
    observed: observe,
    ready: observe,
    browser: {
      act: async (c) => {
        assert.equal(c.operation, "expandPost");
        assert.equal(current.posts.length, 1);
        assert.equal(current.q.targetId, c.postId);
        calls.push(c.postId);
        expanded.add(c.postId);
      },
    },
  });
  const out = await platform.readPost({
    postId: "105",
    url: page,
    expand: true,
    includeContext: true,
    includeThread: true,
  });
  assert.equal(out.complete, true);
  assert.deepEqual(calls, ["104", "103", "102", "101"]);
});

test("the DOM snapshot expansion branch also scopes a parent on the child route", async () => {
  const f = scenario({ nonNative: true });
  const out = await f.platform.readPost(f.target);
  assert.equal(out.complete, true);
  assert.equal(out.context[0].needsExpansion, false);
  assert.equal(f.calls.filter((c) => c.click).length, 1);
});

test("even complete bodies cannot establish a conversation with a conflicting direct parent", async () => {
  const f = scenario({ alreadyExpanded: true, wrongParent: true });
  const out = await f.platform.readPost(f.target);
  assert.equal(out.complete, false);
  assert.ok(out.missing.includes("conversation-parent-unconfirmed"));
  assert.equal(f.calls.filter((c) => c.operation).length, 0);
});
