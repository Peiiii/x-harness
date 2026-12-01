import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createXGrowthHarness } from "../dist/index.js";
import { fixture, NOW } from "./fixtures.mjs";
const query = "AI engineering",
  searchURL = "https://x.com/search?q=" + encodeURIComponent(query);
const post = (id, extra = {}) => ({
  id: String(id),
  author: "peer_" + id,
  datetime: new Date(NOW).toISOString(),
  body: "Observed body " + id,
  primary: "/peer_" + id + "/status/" + id,
  needsExpansion: false,
  missing: [],
  buttons: [],
  ...extra,
});
function setup(
  t,
  { failure = "error: Chrome click target is obscured", rows } = {},
) {
  const f = fixture(t);
  let page = searchURL,
    attempts = 0,
    expanded = false;
  const originals = rows ?? [
    post(1),
    post(2, { body: "Observed partial technical text…", needsExpansion: true }),
    post(3),
  ];
  const chain = (count = 1) => ({
    count: async () => count,
    filter() {
      return this;
    },
    first() {
      return this;
    },
    nth() {
      return this;
    },
    waitFor: async () => {},
    isVisible: async () => true,
    getByRole() {
      return this;
    },
    getByText() {
      return {
        ...this,
        click: async () => {
          attempts++;
          if (failure) throw Error(failure);
          expanded = true;
        },
      };
    },
    locator() {
      return this;
    },
    fill: async () => {},
    press: async () => {},
    click: async () => {},
  });
  const tab = {
    id: "synthetic-search-tab",
    url: async () => page,
    goto: async (url) => {
      page = url;
    },
    playwright: {
      getByRole: () => chain(),
      getByText: () => chain(),
      locator: () => chain(0),
      waitForURL: async () => {},
      waitForLoadState: async () => {},
      evaluate: async (_fn, q) => {
        if (q.view === "navigation")
          return {
            page,
            accountHandle: "Pei",
            needsStateCheck: false,
            alerts: [],
            controls: [],
          };
        let posts = originals;
        if (page !== searchURL || expanded)
          posts = originals.map((p) =>
            p.id === "2"
              ? {
                  ...p,
                  body: "Complete technical body with its verified ending",
                  needsExpansion: false,
                }
              : p,
          );
        if (q.targetId) posts = posts.filter((p) => p.id === q.targetId);
        return {
          page,
          accountHandle: "Pei",
          accountURL: "https://x.com/Pei",
          needsStateCheck: false,
          alerts: [],
          posts,
          firstRenderedId: posts[0]?.id,
          renderedIds: posts.map((p) => p.id),
          renderedArticles: posts.length,
          moreInDOM: false,
        };
      },
    },
  };
  const api = createXGrowthHarness({
    tab,
    ledgerPath: f.ledger,
    proofDirectory: join(f.dir, "proofs"),
    clock: () => NOW,
  });
  return { ...f, api, attempts: () => attempts, originals };
}

test("obscured root search retains original target metadata and honest partial state for same-ID detail recovery", async (t) => {
  const f = setup(t),
    before = (await f.store.load()).state;
  const r = await f.api.searchSources({
    query,
    limit: 3,
    maxPages: 1,
    resume: true,
    mode: "decision",
  });
  assert.equal(r.status, "needsDecision");
  assert.equal(r.fresh, false);
  assert.equal(r.complete, false);
  assert.deepEqual(
    r.sources.map((p) => p.id),
    ["1", "2", "3"],
  );
  const partial = r.sources.find((p) => p.id === "2");
  assert.equal(partial.author, "peer_2");
  assert.equal(partial.url, "https://x.com/peer_2/status/2");
  assert.equal(partial.body, "Observed partial technical text…");
  assert.equal(partial.needsExpansion, true);
  assert.ok(partial.missing.includes("full-body-unconfirmed"));
  assert.ok(partial.missing.includes("source-expansion-obscured"));
  assert.ok(existsSync(partial.evidenceRef));
  assert.equal(r.sourceWindowEvidenceRefs.length, 1);
  const window = JSON.parse(readFileSync(partial.evidenceRef, "utf8"));
  assert.equal(window.observation.page, searchURL);
  assert.equal(window.observation.posts.length, 3);
  assert.match(
    readFileSync(r.evidenceRef, "utf8"),
    /Chrome click target is obscured/,
  );
  assert.equal(f.attempts(), 1);
  const full = await f.api.readPost({
    target: {
      postId: partial.id,
      url: partial.url,
      evidenceRef: partial.evidenceRef,
    },
    mode: "decision",
  });
  assert.equal(full.status, "observed", JSON.stringify(full));
  assert.equal(
    full.post.body,
    "Complete technical body with its verified ending",
  );
  assert.equal(full.post.needsExpansion, false);
  assert.equal(f.attempts(), 1);
  assert.deepEqual((await f.store.load()).state, before);
});

test("normal root expansion remains complete without checkpoint metadata", async (t) => {
  const f = setup(t, { failure: null });
  const r = await f.api.searchSources({
    query,
    limit: 3,
    maxPages: 1,
    resume: true,
    mode: "decision",
  });
  assert.equal(r.status, "observed");
  assert.equal(r.complete, true);
  assert.equal(r.sources[1].needsExpansion, false);
  assert.equal(
    r.sources[1].body,
    "Complete technical body with its verified ending",
  );
  assert.equal(r.sourceWindowEvidenceRefs, undefined);
  assert.equal(f.attempts(), 1);
});

test("unrelated expansion transport failures retain original diagnostic behavior", async (t) => {
  const f = setup(t, { failure: "connection lost while expanding" });
  const r = await f.api.searchSources({
    query,
    limit: 3,
    maxPages: 1,
    resume: true,
    mode: "decision",
  });
  assert.equal(r.status, "needsDecision");
  assert.equal(r.sources, undefined);
  assert.equal(r.sourceWindowEvidenceRefs, undefined);
  assert.equal(f.attempts(), 1);
});

test("checkpoint rejects mismatched targets and preserves processed source filters", async (t) => {
  const f = setup(t, {
    rows: [
      post(1),
      post(2, { needsExpansion: true }),
      post(3, { primary: "/wrong/status/3" }),
      post(4, { primary: "https://example.com/peer_4/status/4" }),
      post(5, { author: "invalid-handle" }),
    ],
  });
  const r = await f.api.searchSources({
    query,
    processedIds: ["1"],
    limit: 3,
    maxPages: 1,
    resume: true,
    mode: "decision",
  });
  assert.equal(r.status, "needsDecision");
  assert.deepEqual(
    r.sources.map((p) => p.id),
    ["2"],
  );
  assert.equal(
    JSON.parse(readFileSync(r.sourceWindowEvidenceRefs[0], "utf8")).observation
      .posts.length,
    5,
  );
});

test("assembled multi-window search retains each original proof when later expansion is obscured", async (t) => {
  const { createBusinessHarness, createXPlatform } =
    await import("../dist/diagnostics.js");
  const f = fixture(t);
  let window = 0,
    expansions = 0;
  const windows = [
    [1, 2, 3, 4, 5].map((id) => post(id)),
    [post(6, { needsExpansion: true }), post(7)],
  ];
  const browser = {
    observe: async ({ targetId, offset = 0 }) => {
      const posts = targetId
        ? windows[window].filter((p) => p.id === targetId)
        : windows[window].slice(offset, offset + 5);
      return {
        page: searchURL,
        accountHandle: "Pei",
        accountURL: "https://x.com/Pei",
        posts,
        firstRenderedId: windows[window][0].id,
        renderedIds: windows[window].map((p) => p.id),
        renderedArticles: windows[window].length,
        moreInDOM: false,
        needsStateCheck: false,
        alerts: [],
      };
    },
    act: async ({ operation }) => {
      if (operation === "nextPosts") window = 1;
      if (operation === "expandPost") {
        expansions++;
        throw Error("Chrome click target is obscured");
      }
    },
    capabilities: () => [],
  };
  const api = createBusinessHarness({
    platform: createXPlatform(browser, { clock: () => NOW }),
    store: f.store,
    clock: () => NOW,
  });
  const result = await api.searchSources({
    query,
    processedIds: ["1", "2", "3", "4"],
    limit: 3,
    maxPages: 2,
    resume: true,
    mode: "decision",
  });
  assert.equal(result.status, "needsDecision", JSON.stringify(result));
  assert.equal(result.complete, false);
  assert.deepEqual(
    result.sources.map((p) => p.id),
    ["5", "6", "7"],
  );
  assert.equal(result.sourceWindowEvidenceRefs.length, 2);
  const proofs = result.sourceWindowEvidenceRefs.map((ref) =>
    JSON.parse(readFileSync(ref, "utf8")),
  );
  assert.deepEqual(
    proofs.map((p) => p.observation.posts.map((row) => row.id)),
    [
      ["1", "2", "3", "4", "5"],
      ["6", "7"],
    ],
  );
  assert.equal(
    result.sources[0].evidenceRef,
    result.sourceWindowEvidenceRefs[0],
  );
  assert.equal(
    result.sources[1].evidenceRef,
    result.sourceWindowEvidenceRefs[1],
  );
  assert.equal(result.sources[1].needsExpansion, true);
  assert.equal(expansions, 1);
});

test("checkpoint persistence excludes unsafe windows, filtered authors and conflicting identities", async (t) => {
  const { SourceExpansionCheckpointError } =
    await import("../dist/source-expansion-checkpoint.js");
  const f = fixture(t);
  const frame = (posts, extra = {}) => ({
    page: searchURL,
    accountHandle: "Pei",
    fresh: true,
    needsStateCheck: false,
    alerts: [],
    observedAt: new Date(NOW).toISOString(),
    posts,
    ...extra,
  });
  const error = new SourceExpansionCheckpointError(
    Error("Chrome click target is obscured"),
    {
      query,
      processedIds: ["1"],
      excludedHandles: ["peer_2"],
      windows: [
        frame([post(1), post(2), post(3), post(4)]),
        frame([
          post(3, { author: "someone", primary: "/someone/status/3" }),
          post(5),
        ]),
        frame([post(6)], { alerts: ["blocked"] }),
        frame([post(7)], { accountHandle: "Other" }),
        frame([post(8)], { page: "https://x.com/home" }),
      ],
    },
    "4",
  );
  const result = await error.persist(
    f.store,
    "searchSources",
    new Date(NOW).toISOString(),
  );
  assert.deepEqual(result.ids, ["4", "5"]);
  assert.equal(result.sourceWindowEvidenceRefs.length, 2);
  assert.equal(result.sources[0].needsExpansion, true);
});
