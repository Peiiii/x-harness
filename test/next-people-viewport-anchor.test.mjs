import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { readFileSync } from "node:fs";
import { createXGrowthHarness } from "../dist/index.js";
import { fixture, NOW } from "./fixtures.mjs";
const page = "https://x.com/fixture_source/following";
function setup(t, mode = "lost-tail") {
  const f = fixture(t);
  let reads = 0,
    scrolls = 0,
    keys = 0;
  const selected = [];
  const scroller = {
    scrollTop: 800,
    scrollHeight: 5000,
    clientHeight: 600,
    parentElement: null,
  };
  const visible = (e) => ({ ...e, getClientRects: () => [{}] });
  const cell = visible({ parentElement: scroller });
  const tailAvailable = () => reads < 3 || mode !== "lost-tail";
  const link = (handle) =>
    visible({
      textContent: "@" + handle,
      getAttribute: () => "/" + handle,
      closest: () => cell,
    });
  const locator = (selector) => ({
    filter() {
      return this;
    },
    first() {
      return this;
    },
    waitFor: async () => {},
    press: async () => {
      keys++;
      throw Error("keyboard forbidden");
    },
    count: async () => {
      if (selector.includes("/fixture_tail")) return tailAvailable() ? 1 : 0;
      if (selector.includes("/fixture_view"))
        return mode === "missing-viewport" && reads >= 3
          ? 0
          : mode === "duplicate-viewport" && reads >= 3
            ? 2
            : 1;
      return 1;
    },
  });
  const tab = {
    id: "synthetic-following",
    url: async () => page,
    goto: async () => {},
    playwright: {
      locator,
      waitForURL: async () => {},
      evaluate: async (fn, args) => {
        if (fn.name === "scrollPeopleList") {
          selected.push(args.handle);
          if (!args.reset) scrolls++;
          const primary = visible({
            querySelectorAll: () => [
              link("fixture_view"),
              ...(tailAvailable() ? [link("fixture_tail")] : []),
            ],
          });
          const profile = visible({
            getAttribute: () =>
              !args.reset && mode === "account" ? "/other" : "/fixture_owner",
          });
          const context = {
            location: {
              href:
                !args.reset && mode === "route"
                  ? "https://x.com/other/followers"
                  : page,
            },
            window: { innerHeight: 600 },
            getComputedStyle: () => ({ overflowY: "auto" }),
            document: {
              scrollingElement: scroller,
              querySelectorAll: (q) =>
                q.includes("primaryColumn")
                  ? [primary]
                  : q.includes("AppTabBar_Profile_Link")
                    ? [profile]
                    : q.includes("alert") && !args.reset && mode === "alert"
                      ? [visible({})]
                      : [],
            },
          };
          return runInNewContext(`(${fn.toString()})(args)`, {
            ...context,
            args,
          });
        }
        reads++;
        return {
          page,
          accountHandle: "fixture_owner",
          accountURL: "https://x.com/fixture_owner",
          needsStateCheck: false,
          alerts: [],
          atListStart: scroller.scrollTop === 0,
          atDocumentStart: scroller.scrollTop === 0,
          offset: args.offset,
          renderedPeople: 2,
          moreInDOM: false,
          pageComplete: false,
          scrollAnchor:
            mode === "absent-viewport"
              ? null
              : mode === "invalid-viewport"
                ? { handle: "bad handle" }
                : { handle: "fixture_view", pages: 17 },
          people: [
            {
              handle: "fixture_view",
              blue: true,
              relationship: "not-following",
              biography: "Complete AI practice biography",
            },
            {
              handle: "fixture_tail",
              blue: true,
              relationship: "follows-you",
              biography: "Full retained tail biography",
            },
          ],
        };
      },
    },
  };
  const api = createXGrowthHarness({
    tab,
    ledgerPath: f.ledger,
    proofDirectory: f.dir,
    clock: () => NOW,
  });
  return {
    ...f,
    api,
    scroller,
    selected,
    counts: () => ({ reads, scrolls, keys }),
    args: {
      target: { url: page, evidenceRef: f.proof },
      bulk: true,
      limit: 1000,
      mode: "decision",
    },
  };
}
test("root bulk reset then advance uses the same fresh viewport witness when retained DOM tail is no longer locatable", async (t) => {
  const f = setup(t),
    before = (await f.store.load()).state;
  const initial = await f.api.readPeople({ ...f.args, reset: true });
  assert.equal(initial.status, "observed", JSON.stringify(initial));
  assert.equal(initial.people[1].handle, "fixture_tail");
  const next = await f.api.readPeople({ ...f.args, advance: true });
  assert.equal(next.status, "observed", JSON.stringify(next));
  assert.equal(next.complete, true);
  assert.equal(next.fresh, true);
  assert.equal(next.pageComplete, false);
  assert.deepEqual(f.selected, ["fixture_tail", "fixture_view"]);
  assert.equal(f.scroller.scrollTop, 480);
  assert.equal(next.viewportProgress.to, 480);
  assert.equal(f.counts().keys, 0);
  assert.equal(next.people[0].biography, "Complete AI practice biography");
  assert.equal(next.people[1].relationship, "follows-you");
  assert.ok(readFileSync(initial.evidenceRef, "utf8").includes("fixture_tail"));
  assert.deepEqual((await f.store.load()).state, before);
});
for (const mode of [
  "missing-viewport",
  "duplicate-viewport",
  "account",
  "route",
  "alert",
])
  test(`viewport preference preserves the actual unique/fresh guards: ${mode}`, async (t) => {
    const f = setup(t, mode);
    await f.api.readPeople({ ...f.args, reset: true });
    const r = await f.api.readPeople({ ...f.args, advance: true });
    assert.equal(r.status, "needsDecision", JSON.stringify(r));
    assert.equal(r.complete, false);
    assert.equal(f.scroller.scrollTop, 0);
    assert.equal(f.counts().keys, 0);
    const proof = JSON.parse(readFileSync(r.evidenceRef, "utf8"));
    assert.match(
      proof.diagnostic.error,
      mode.includes("viewport")
        ? /nextPeople: DOM语义控件不唯一 count=/
        : /people-dom-scroll-unconfirmed/,
    );
  });
for (const mode of ["absent-viewport", "invalid-viewport"])
  test(`a snapshot without a usable viewport witness keeps the original exact tail fallback: ${mode}`, async (t) => {
    const f = setup(t, mode);
    await f.api.readPeople({ ...f.args, reset: true });
    const r = await f.api.readPeople({ ...f.args, advance: true });
    assert.equal(r.status, "observed", JSON.stringify(r));
    assert.deepEqual(f.selected, ["fixture_tail", "fixture_tail"]);
    assert.equal(f.scroller.scrollTop, 480);
    assert.equal(f.counts().keys, 0);
  });
