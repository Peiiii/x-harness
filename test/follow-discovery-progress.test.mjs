import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { join } from "node:path";
import { createXGrowthHarness } from "../dist/index.js";
import { FollowDiscovery } from "../dist/follow-discovery.js";
import { fixture, NOW } from "./fixtures.mjs";

function cachedList(t, options = {}) {
  const f = fixture(t),
    page = "https://x.com/fixture_seed/following";
  const scroller = {
    scrollTop: 0,
    scrollHeight: 4172,
    clientHeight: 771,
    parentElement: null,
  };
  const visible = (e) => ({ ...e, getClientRects: () => [{}] });
  const loaded = () =>
    Array.from({ length: scroller.scrollTop >= 2400 ? 15 : 10 }, (_, i) => ({
      handle: "peer_" + i,
      url: "https://x.com/peer_" + i,
      blue: true,
      relationship: "not-following",
      biography: "AI developer",
    }));
  const cell = visible({ parentElement: scroller });
  const primary = visible({
    querySelectorAll: () =>
      loaded().map((p) =>
        visible({
          textContent: "@" + p.handle,
          getAttribute: () => "/" + p.handle,
          closest: () => cell,
        }),
      ),
  });
  const own = visible({ getAttribute: () => "/Pei" });
  let scrolls = 0,
    reads = 0;
  const link = {
    filter() {
      return this;
    },
    first() {
      return this;
    },
    count: async () => 1,
    waitFor: async () => {},
    press: async () => {
      throw Error("keyboard-not-allowed");
    },
  };
  const tab = {
    id: "synthetic-discovery-owned-tab",
    url: async () => page,
    goto: async () => {},
    playwright: {
      locator: () => link,
      waitForURL: async () => {},
      evaluate: async (fn, args) => {
        if (fn.name === "scrollPeopleList") {
          scrolls++;
          return runInNewContext(`(${fn.toString()})(args)`, {
            args,
            document: {
              scrollingElement: scroller,
              querySelectorAll: (s) =>
                s === 'main [data-testid="primaryColumn"]'
                  ? [primary]
                  : s.includes("AppTabBar_Profile_Link")
                    ? [own]
                    : [],
            },
            location: { href: page },
            window: { innerHeight: 771 },
            getComputedStyle: () => ({ overflowY: "scroll" }),
          });
        }
        reads++;
        const all = loaded(),
          offset = args.offset ?? 0,
          limit = args.limit ?? 5;
        return {
          page,
          accountHandle: options.swapAccount && scrolls > 0 ? "Other" : "Pei",
          needsStateCheck: false,
          alerts: [],
          people: all.slice(offset, offset + limit),
          offset,
          renderedPeople: all.length,
          moreInDOM: offset + limit < all.length,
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
  return {
    ...f,
    api,
    scroller,
    target: { url: page, evidenceRef: f.proof },
    counts: () => ({ scrolls, reads }),
  };
}

test("root discovery continues through cached ten rows across multiple actual viewports until row eleven loads", async (t) => {
  const f = cachedList(t),
    before = (await f.store.load()).state;
  const r = await f.api.discoverFollowCandidates({
    target: f.target,
    maxWindows: 11,
    requireBlue: true,
    terms: ["AI"],
  });
  assert.equal(r.status, "observed");
  assert.equal(r.reason, "window-budget-exhausted");
  assert.equal(r.observedPeople, 15);
  assert.ok(r.candidates.some((p) => p.handle === "peer_10"));
  assert.equal(r.evidenceRefs.length, 11);
  assert.equal(r.complete, false);
  assert.equal(r.requiresReview, true);
  assert.equal(f.counts().scrolls, 4);
  assert.equal(f.scroller.scrollTop, 2464);
  assert.deepEqual((await f.store.load()).state, before);
});

test("the original maximum windows still bounds cached but moving discovery", async (t) => {
  const f = cachedList(t);
  const r = await f.api.discoverFollowCandidates({
    target: f.target,
    maxWindows: 4,
  });
  assert.equal(r.evidenceRefs.length, 4);
  assert.equal(r.observedPeople, 10);
  assert.equal(r.reason, "window-budget-exhausted");
  assert.equal(r.complete, false);
});

test("readPeople exposes the original guarded scroll delta through its compact root receipt", async (t) => {
  const f = cachedList(t);
  const r = await f.api.readPeople({
    target: f.target,
    advance: true,
    mode: "decision",
  });
  assert.deepEqual(r.viewportProgress, { from: 0, to: 616 });
  assert.equal(r.status, "observed");
  assert.equal(f.counts().scrolls, 1);
});

for (const kind of ["stationary", "unknown", "malformed"]) {
  test(`repeated cached windows retain their real movement certainty: ${kind}`, async () => {
    let reads = 0;
    const x = new FollowDiscovery(
      async (args) => {
        reads++;
        return {
          status: "observed",
          fresh: true,
          evidenceRef: "synthetic-" + reads,
          people: [{ handle: "cached", relationship: "not-following" }],
          moreInDOM: false,
          ...(args.advance && kind !== "unknown"
            ? {
                viewportProgress:
                  kind === "stationary"
                    ? { from: 0, to: 0 }
                    : { from: 0, to: "moved" },
              }
            : {}),
        };
      },
      { clock: () => NOW },
    );
    const r = await x.run({
      target: { url: "https://x.com/seed/following", evidenceRef: "seed" },
      maxWindows: 6,
    });
    assert.equal(reads, kind === "stationary" ? 3 : 6);
    assert.equal(
      r.reason,
      kind === "stationary"
        ? "list-progress-stalled"
        : "window-budget-exhausted",
    );
    assert.equal(r.complete, false);
    assert.equal(r.observedPeople, 1);
  });
}

test("viewport progress cannot survive an account change during the original advance", async (t) => {
  const f = cachedList(t, { swapAccount: true });
  const r = await f.api.readPeople({
    target: f.target,
    advance: true,
    mode: "decision",
  });
  assert.equal(r.status, "needsDecision");
  assert.equal(r.complete, false);
  assert.equal(r.viewportProgress, undefined);
  assert.ok(r.missing.includes("account-changed-during-read"));
});

test("two offset windows of a stationary viewport count as one failed advance", async () => {
  let reads = 0;
  const x = new FollowDiscovery(
    async (args) => {
      reads++;
      const offset = args.offset ?? 0;
      return {
        status: "observed",
        fresh: true,
        evidenceRef: "proof-" + reads,
        offset,
        moreInDOM: offset === 0,
        people: Array.from({ length: 5 }, (_, i) => ({
          handle: "cached_" + (offset + i),
          relationship: "not-following",
        })),
        ...(args.advance ? { viewportProgress: { from: 0, to: 0 } } : {}),
      };
    },
    { clock: () => NOW },
  );
  const r = await x.run({
    target: { url: "https://x.com/seed/following", evidenceRef: "seed" },
    maxWindows: 10,
  });
  assert.equal(reads, 5);
  assert.equal(r.reason, "list-progress-stalled");
  assert.equal(r.observedPeople, 10);
  assert.equal(r.complete, false);
});

test("unknown movement interrupts a consecutive stationary-advance proof streak", async () => {
  let reads = 0;
  const x = new FollowDiscovery(
    async () => {
      reads++;
      return {
        status: "observed",
        fresh: true,
        evidenceRef: "proof-" + reads,
        people: [{ handle: "cached", relationship: "not-following" }],
        moreInDOM: false,
        ...(reads === 2 || reads === 4
          ? { viewportProgress: { from: 0, to: 0 } }
          : {}),
      };
    },
    { clock: () => NOW },
  );
  const r = await x.run({
    target: { url: "https://x.com/seed/following", evidenceRef: "seed" },
    maxWindows: 4,
  });
  assert.equal(reads, 4);
  assert.equal(r.reason, "window-budget-exhausted");
  assert.equal(r.complete, false);
});
