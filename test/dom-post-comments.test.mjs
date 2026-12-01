import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createXGrowthHarness } from "../dist/index.js";
import { createDOMXBrowser } from "../dist/browser-dom.js";
import { fixture, NOW } from "./fixtures.mjs";
const url = "https://x.com/peer/status/100";
const body = "A complete technical comment with original details. ".repeat(40);
function setup(t, { expansion = false, fault } = {}) {
  const f = fixture(t);
  let stage = 0,
    clicks = 0,
    scrolls = 0,
    keys = 0;
  const chain = {
    filter() {
      return this;
    },
    first() {
      return this;
    },
    count: async () => 1,
    waitFor: async () => {},
    getByRole() {
      return this;
    },
    click: async () => {
      clicks++;
      stage++;
    },
    press: async () => {
      keys++;
    },
  };
  const tab = {
    id: "synthetic-dom-thread",
    url: async () => url,
    goto: async () => {},
    playwright: {
      locator: () => chain,
      getByRole: () => chain,
      waitForURL: async () => {},
      evaluate: async (fn, query) => {
        if (fn.name === "scrollThreadPosts") {
          scrolls++;
          if (fault === "scroll")
            return { advanced: false, reason: "thread-dom-scroll-unconfirmed" };
          stage++;
          return { advanced: true };
        }
        const ids = stage === 0 ? ["100", "101", "102"] : ["102", "103"];
        return {
          page:
            stage && fault === "route" ? "https://x.com/other/status/200" : url,
          accountHandle: stage && fault === "account" ? "Other" : "owner",
          accountURL: "https://x.com/owner",
          alerts: stage && fault === "alert" ? ["platform refusal"] : [],
          needsStateCheck: false,
          threadConfirmed: true,
          threadRootPresent: stage === 0,
          threadIds: ids,
          renderedIds: ids,
          threadBoundary: stage > 0,
          threadExpandControls:
            expansion && stage === 0
              ? [{ label: "Show replies", disabled: false }]
              : [],
          posts: [...ids, "999"].map((id) => ({
            id,
            author: "peer",
            primary: "/peer/status/" + id,
            body,
            datetime: new Date(NOW).toISOString(),
            authorIdentity: {
              handle: "peer",
              profileURL: "https://x.com/peer",
              source: "post-card",
              blue: true,
              missing: [],
            },
            needsExpansion: false,
            missing: [],
          })),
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
    tab,
    counts: () => ({ clicks, scrolls, keys }),
    args: {
      target: { postId: "100", url, evidenceRef: f.proof },
      maxPages: 3,
      timeBudgetMs: 45000,
      mode: "decision",
    },
  };
}
for (const expansion of [false, true])
  test(`root DOM-only comments read advances without AX or platform writes, expansion=${expansion}`, async (t) => {
    const f = setup(t, { expansion }),
      before = (await f.store.load()).state;
    const result = await f.api.readPostComments({
      ...f.args,
      processedIds: ["101"],
    });
    assert.equal(result.status, "observed", JSON.stringify(result));
    assert.equal(result.complete, true);
    assert.deepEqual(
      result.sources.map((p) => p.id),
      ["102", "103"],
    );
    assert.ok(
      result.sources.every(
        (p) =>
          p.body === body &&
          p.author === "peer" &&
          p.authorIdentity?.blue === true &&
          p.datetime === new Date(NOW).toISOString(),
      ),
    );
    assert.ok(result.sources.every((p) => p.replyToId == null));
    assert.equal(result.pageComplete, false);
    assert.equal(result.paginationBoundary.scopeComplete, false);
    assert.equal(result.paginationBoundary.kind, "rendered-tail");
    const proof = JSON.parse(readFileSync(result.evidenceRef, "utf8"));
    assert.equal(proof.observation.windows.length, 2);
    assert.deepEqual(f.counts(), {
      clicks: expansion ? 1 : 0,
      scrolls: expansion ? 0 : 1,
      keys: 0,
    });
    assert.deepEqual((await f.store.load()).state, before);
  });
for (const fault of ["route", "account", "alert"])
  test(`DOM comments preserve prior checkpoint and stop on ${fault}`, async (t) => {
    const f = setup(t, { expansion: true, fault });
    const r = await f.api.readPostComments(f.args);
    assert.equal(r.status, "needsDecision", JSON.stringify(r));
    assert.equal(r.complete, false);
    assert.deepEqual(
      r.sources.map((p) => p.id),
      ["101", "102"],
    );
    assert.equal(f.counts().clicks, 1);
    assert.equal(r.paginationBoundary.pages, 2);
  });
test("read-only capability no longer requires native activation but like contract still does", async (t) => {
  const f = setup(t),
    browser = createDOMXBrowser(f.tab);
  assert.deepEqual(browser.capabilities("readPostComments"), []);
  assert.ok(browser.capabilities("likePostAndComments").includes("getAXState"));
  assert.ok(browser.capabilities("likePostAndComments").includes("click"));
});
test("DOM-only page budget returns its original bounded checkpoint without advancing", async (t) => {
  const f = setup(t);
  const r = await f.api.readPostComments({ ...f.args, maxPages: 1 });
  assert.equal(r.status, "observed", JSON.stringify(r));
  assert.equal(r.paginationBoundary.kind, "page-limit");
  assert.equal(r.paginationBoundary.pages, 1);
  assert.equal(r.paginationBoundary.scopeComplete, false);
  assert.deepEqual(f.counts(), { clicks: 0, scrolls: 0, keys: 0 });
});

test("refused DOM viewport advance retains the original captured comment checkpoint", async (t) => {
  const f = setup(t, { fault: "scroll" });
  const r = await f.api.readPostComments(f.args);
  assert.equal(r.status, "needsDecision", JSON.stringify(r));
  assert.equal(r.complete, false);
  assert.deepEqual(
    r.sources.map((p) => p.id),
    ["101", "102"],
  );
  assert.equal(r.paginationBoundary.kind, "read-unconfirmed");
  assert.equal(r.paginationBoundary.pages, 1);
  const proof = JSON.parse(readFileSync(r.evidenceRef, "utf8"));
  assert.equal(proof.observation.windows.length, 2);
  assert.match(
    proof.observation.windows[1].readError,
    /thread-dom-scroll-unconfirmed/,
  );
  assert.deepEqual(f.counts(), { clicks: 0, scrolls: 1, keys: 0 });
});

test("DOM comment capability requires DOM controls but not keyboard support", async (t) => {
  const f = setup(t);
  const control = { count: async () => 1, click: async () => {} };
  f.tab.playwright.locator = () => ({
    filter() {
      return this;
    },
    count: async () => 1,
    first() {
      return this;
    },
    waitFor: async () => {},
    getByRole: () => control,
  });
  const browser = createDOMXBrowser(f.tab);
  assert.deepEqual(browser.capabilities("readPostComments"), []);
  assert.ok(browser.capabilities("likePostAndComments").includes("press"));
  delete f.tab.playwright.evaluate;
  assert.ok(browser.capabilities("readPostComments").includes("evaluate"));
});
