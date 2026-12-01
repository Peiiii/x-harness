import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { readFileSync } from "node:fs";
import { fixture, NOW } from "./fixtures.mjs";
const root =
  process.env.PEOPLE_TEST_BASE ?? new URL("../dist/", import.meta.url).href;
const { createXGrowthHarness } = await import(root + "index.js");
const page = "https://x.com/fixture_list/verified_followers";
function setup(t, mode = "valid") {
  const f = fixture(t);
  let reset = false,
    evaluations = 0,
    mutations = 0,
    keys = 0;
  let top = 1200;
  const scroller = {
    clientHeight: 600,
    scrollHeight: 6000,
    parentElement: null,
    get scrollTop() {
      return top;
    },
    set scrollTop(value) {
      mutations++;
      if (mode !== "stalled") top = value;
      reset = value === 0;
    },
  };
  const visible = (e) => ({ ...e, getClientRects: () => [{}] });
  const profile = visible({
    innerText: "Profile",
    getAttribute: (q) =>
      q === "href"
        ? mode === "changed-account" && reset
          ? "/other"
          : "/fixture_self"
        : q === "aria-label"
          ? "Profile"
          : null,
  });
  const cells = () =>
    Array.from({ length: 10 }, (_, i) => {
      const index =
          (mode === "stale" && reset ? 12 : Math.floor(top / 100)) + i,
        handle = "person" + index;
      const cell = visible({
        parentElement: scroller,
        innerText: `Display\n@${handle}\n回关\nComplete AI biography ${index}`,
        getBoundingClientRect: () => ({
          top: 200 + i * 100 + (mode === "stale" && reset ? 1200 : 0),
          bottom: 280 + i * 100 + (mode === "stale" && reset ? 1200 : 0),
        }),
        querySelectorAll: (q) =>
          q === "a[href]"
            ? links
            : q === "button"
              ? [button]
              : q.startsWith("svg")
                ? [badge]
                : [],
      });
      const links = [
        visible({
          innerText: "Display",
          textContent: "Display",
          getAttribute: () => "/" + handle,
          closest: () => cell,
        }),
        visible({
          innerText: "@" + handle,
          textContent: "@" + handle,
          getAttribute: () => "/" + handle,
          closest: () => cell,
        }),
      ];
      const button = visible({
        innerText: "回关 @" + handle,
        getAttribute: () => "回关 @" + handle,
        getBoundingClientRect: () => ({ height: 40 }),
      });
      const badge = visible({});
      return cell;
    });
  const scope = visible({
    getAttribute: () => "Timeline: Verified followers",
    querySelectorAll: (q) => (q.includes("UserCell") ? cells() : []),
  });
  const primary = visible({
    querySelectorAll: (q) =>
      q === "a[href]"
        ? mode === "anchor"
          ? []
          : cells().flatMap((c) => c.querySelectorAll(q))
        : [],
  });
  let duringReset = false;
  const context = () => ({
    URL,
    location: {
      href:
        (duringReset && mode === "route") || (reset && mode === "changed-route")
          ? "https://x.com/other/followers"
          : page,
    },
    window: { innerHeight: 600 },
    getComputedStyle: () => ({
      overflowY: "auto",
      color: "rgb(29, 155, 240)",
      fill: "rgb(29, 155, 240)",
    }),
    document: {
      scrollingElement: { scrollTop: 0, clientHeight: 600, scrollHeight: 6000 },
      querySelectorAll: (q) =>
        q === 'main [data-testid="primaryColumn"]'
          ? [primary]
          : q.includes("[aria-label]")
            ? [scope]
            : q === "a[href]"
              ? [profile]
              : q.includes("AppTabBar_Profile_Link")
                ? [profile]
                : q.includes('role="alert"')
                  ? mode === "alert"
                    ? [visible({ innerText: "real refusal" })]
                    : []
                  : q.includes("UserCell")
                    ? cells()
                    : [],
    },
  });
  const chain = {
    filter() {
      return this;
    },
    first() {
      return this;
    },
    count: async () => 1,
    waitFor: async () => {},
    press: async () => {
      keys++;
      throw Error("keyboard forbidden");
    },
  };
  const tab = {
    id: "synthetic-people",
    url: async () => page,
    goto: async () => {
      throw Error("unexpected navigation");
    },
    playwright: {
      locator: () => chain,
      waitForURL: async () => {},
      evaluate: async (fn, args) => {
        evaluations++;
        duringReset = fn.name === "scrollPeopleList" && args.reset === true;
        if (mode === "refresh" && reset && fn.name !== "scrollPeopleList")
          throw Error("browser connection interrupted");
        const result = runInNewContext(`(${fn.toString()})(args)`, {
          ...context(),
          args,
        });
        duringReset = false;
        return result;
      },
    },
  };
  return {
    ...f,
    api: createXGrowthHarness({
      tab,
      ledgerPath: f.ledger,
      proofDirectory: f.dir,
      clock: () => NOW,
    }),
    args: {
      target: { url: page, evidenceRef: f.proof },
      bulk: true,
      limit: 1000,
      reset: true,
      mode: "decision",
    },
    position: () => top,
    counts: () => ({ evaluations, mutations, keys }),
  };
}
test("root DOM-only bulk reset uses the original parser and confirms actual nested-list head before offsets/advance", async (t) => {
  const f = setup(t),
    before = (await f.store.load()).state;
  const r = await f.api.readPeople({ ...f.args, offset: 5 });
  assert.equal(r.status, "observed", JSON.stringify(r));
  assert.equal(r.fresh, true);
  assert.equal(r.complete, true);
  assert.equal(r.pageComplete, false);
  assert.equal(r.people.length, 10);
  assert.equal(r.people[0].handle, "person0");
  assert.equal(r.people[0].relationship, "follows-you");
  assert.equal(r.people[0].blue, true);
  assert.match(r.people[0].biography, /Complete AI biography 0/);
  assert.equal(r.offset, 0);
  assert.equal(f.position(), 0);
  assert.equal(f.counts().mutations, 1);
  assert.equal(f.counts().keys, 0);
  const proof = JSON.parse(readFileSync(r.evidenceRef, "utf8"));
  assert.equal(proof.observation.atListStart, true);
  assert.equal(proof.observation.atDocumentStart, true);
  const offset = await f.api.readPeople({
    ...f.args,
    reset: false,
    bulk: false,
    limit: 5,
    offset: 5,
  });
  assert.equal(offset.people[0].handle, "person5");
  assert.equal(offset.offset, 5);
  assert.equal(f.counts().mutations, 1);
  const advanced = await f.api.readPeople({
    ...f.args,
    reset: false,
    advance: true,
  });
  assert.equal(advanced.status, "observed", JSON.stringify(advanced));
  assert.equal(advanced.people[0].handle, "person4");
  assert.equal(advanced.viewportProgress.to, 480);
  assert.equal(f.counts().keys, 0);
  assert.deepEqual((await f.store.load()).state, before);
});
for (const mode of [
  "stale",
  "stalled",
  "route",
  "anchor",
  "changed-account",
  "changed-route",
  "refresh",
  "alert",
])
  test(`DOM bulk reset refuses ${mode} and preserves original finite evidence`, async (t) => {
    const f = setup(t, mode),
      r = await f.api.readPeople(f.args);
    assert.equal(r.status, "needsDecision", JSON.stringify(r));
    assert.equal(r.complete, false);
    assert.ok(r.people.length > 0);
    assert.equal(r.pageComplete, false);
    assert.equal(f.counts().keys, 0);
    assert.ok(f.counts().mutations <= 1);
    if (["stale", "stalled"].includes(mode))
      assert.ok(
        r.missing.includes("people-list-start-unconfirmed") ||
          r.missing.includes("people-list-reset-unconfirmed"),
      );
    if (mode === "changed-account") {
      assert.ok(r.missing.includes("account-changed-during-read"));
      assert.equal(r.people[0].handle, "person12");
    }
    if (mode === "changed-route") {
      assert.ok(r.missing.includes("target-page-mismatch"));
      assert.equal(r.people[0].handle, "person12");
    }
    if (mode === "refresh")
      assert.equal(r.diagnostic.category, "browser-connection");
    assert.ok(readFileSync(r.evidenceRef, "utf8").includes("person"));
  });
test("DOM bulk without reset stays a finite current window and ordinary limit still rejects six", async (t) => {
  const f = setup(t),
    r = await f.api.readPeople({ ...f.args, reset: false });
  assert.equal(r.complete, true);
  assert.equal(r.people[0].handle, "person12");
  assert.equal(r.pageComplete, false);
  assert.equal(f.counts().mutations, 0);
  const invalid = await f.api.readPeople({
    ...f.args,
    bulk: false,
    reset: false,
    limit: 6,
  });
  assert.equal(invalid.status, "needsDecision");
});

test("reset dominates an out-of-range caller offset and still reads only the confirmed head", async (t) => {
  const f = setup(t);
  const r = await f.api.readPeople({ ...f.args, offset: 1500 });
  assert.equal(r.status, "observed", JSON.stringify(r));
  assert.equal(r.offset, 0);
  assert.equal(r.people[0].handle, "person0");
  assert.equal(f.counts().mutations, 1);
  assert.equal(f.counts().keys, 0);
});
