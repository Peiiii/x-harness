import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { fixture, NOW } from "./fixtures.mjs";
const root =
  process.env.CREATOR_TEST_BASE ?? new URL("../dist/", import.meta.url).href;
const { createXGrowthHarness } = await import(root + "index.js");
const url = "https://x.com/peer";
const body = "Complete original technical detail. ".repeat(50);
function setup(t, { fault, expand = false, timeline = "posts" } = {}) {
  const f = fixture(t);
  let page = url + (timeline === "replies" ? "/with_replies" : ""),
    scrolls = 0,
    clicks = 0,
    expanded = false,
    reads = 0;
  const chain = {
    first() {
      return this;
    },
    filter() {
      return this;
    },
    count: async () => 1,
    getByRole() {
      return this;
    },
    getByText() {
      return this;
    },
    waitFor: async () => {},
    click: async () => {
      clicks++;
      if (fault === "expand-connection")
        throw Error("browser connection interrupted");
      if (fault === "obscured") throw Error("Chrome click target is obscured");
      expanded = true;
    },
  };
  const tab = {
    id: "synthetic-creator",
    url: async () => page,
    goto: async (p) => {
      page = p;
    },
    reload: async () => {},
    playwright: {
      locator: () => chain,
      evaluate: async (fn, q) => {
        if (fn.name === "readProfile")
          return {
            handle: "peer",
            identityConfirmed: fault !== "profile",
            blue: true,
            biography: "AI engineering",
            alerts: [],
          };
        if (fn.name === "readCreatorMeta")
          return { missing: [], totalPostsText: "100 帖子" };
        if (fn.name === "readCreatorPostExtras")
          return [{ id: "10", pinned: true }];
        if (fn.name === "scrollThreadPosts") {
          scrolls++;
          return { advanced: fault !== "scroll" };
        }
        if (fn.name === "readCreatorHasVisiblePosts") return true;
        const bad = scrolls > 0;
        const base = {
          page: bad && fault === "route" ? "https://x.com/other" : page,
          accountHandle: bad && fault === "account" ? "other" : "owner",
          accountURL: "https://x.com/owner",
          needsStateCheck: false,
          alerts: bad && fault === "alert" ? ["refusal"] : [],
        };
        if (q?.view === "navigation")
          return {
            ...base,
            controls: [
              {
                role: "tab",
                href: timeline === "replies" ? "/peer/with_replies" : "/peer",
                label: timeline === "replies" ? "Replies" : "Posts",
                selected: fault !== "tab",
              },
            ],
          };
        reads++;
        if (
          (bad && fault === "connection") ||
          (clicks && fault === "expand-connection")
        )
          throw Error("browser connection interrupted");
        const ids = bad ? ["1", "2", "3"] : ["10", "1", "2"];
        const rows = ids.map((id) => ({
          id,
          author: "peer",
          primary: "/peer/status/" + id,
          body: id === "2" && expand && !expanded ? "Partial…" : body,
          datetime:
            fault === "time"
              ? null
              : new Date(NOW - Number(id) * 1000).toISOString(),
          needsExpansion: id === "2" && expand && !expanded,
          authorIdentity: {
            handle: "peer",
            profileURL: url,
            source: "post-card",
            blue: true,
          },
          missing: [],
        }));
        rows.push({
          id: "99",
          author: "other",
          primary: "/other/status/99",
          body: "foreign",
          datetime: new Date(NOW).toISOString(),
        });
        if (fault === "mismatch")
          rows.find((p) => p.id === "1").primary = "/other/status/1";
        return {
          ...base,
          posts: rows.slice(q.offset, q.offset + q.limit),
          moreInDOM: false,
        };
      },
    },
  };
  return {
    ...f,
    tab,
    api: createXGrowthHarness({
      tab,
      ledgerPath: f.ledger,
      proofDirectory: f.dir,
      clock: () => NOW,
    }),
    counts: () => ({ scrolls, clicks, reads }),
  };
}
for (const timeline of ["posts", "replies"])
  test(`root no-AX creator uses original bounded timeline collector: ${timeline}`, async (t) => {
    const f = setup(t, { timeline }),
      before = (await f.store.load()).state;
    const r = await f.api.readCreator({
      handle: "peer",
      target: 3,
      maxScrolls: 1,
      expand: false,
      timeline,
      navigate: timeline === "replies" ? false : true,
      mode: "decision",
    });
    assert.equal(r.status, "observed", JSON.stringify(r));
    assert.equal(r.complete, true);
    assert.equal(r.pageComplete, false);
    assert.deepEqual(
      r.sources.map((p) => p.id),
      ["1", "2", "3"],
    );
    assert.ok(
      r.sources.every(
        (p) =>
          p.body === body &&
          p.author === "peer" &&
          p.datetime &&
          p.authorIdentity.blue === true,
      ),
    );
    assert.equal(f.counts().scrolls, 1);
    assert.equal(f.counts().clicks, 0);
    const proof = JSON.parse(readFileSync(r.evidenceRef, "utf8"));
    assert.ok(proof.observation.windows.length >= 4);
    assert.deepEqual((await f.store.load()).state, before);
  });
for (const fault of [
  "profile",
  "tab",
  "route",
  "account",
  "alert",
  "connection",
  "scroll",
  "time",
  "mismatch",
])
  test(`DOM creator retains honest partial evidence on ${fault}`, async (t) => {
    const f = setup(t, { fault });
    const r = await f.api.readCreator({
      handle: "peer",
      target: 3,
      maxScrolls: 1,
      expand: false,
      mode: "decision",
    });
    assert.equal(r.complete, false, JSON.stringify(r));
    assert.ok(r.missing.length > 0);
    if (!["profile", "tab"].includes(fault)) assert.ok(r.sources.length > 0);
    assert.ok(
      !r.sources.some(
        (p) => p.author !== "peer" || p.id === "99" || p.id === "10",
      ),
    );
    if (fault === "alert") {
      assert.ok(r.missing.includes("platform-alert"));
      assert.deepEqual(
        JSON.parse(readFileSync(r.evidenceRef, "utf8")).observation.alerts,
        ["refusal"],
      );
    }
    if (fault === "connection")
      assert.equal(r.diagnostic.category, "browser-connection");
    assert.ok(f.counts().scrolls <= 1);
    assert.equal(f.counts().clicks, 0);
  });
for (const fault of [undefined, "obscured", "expand-connection"])
  test(`DOM creator exact ordinary expansion keeps partial truth: ${fault ?? "success"}`, async (t) => {
    const f = setup(t, { fault, expand: true });
    const r = await f.api.readCreator({
      handle: "peer",
      target: 2,
      maxScrolls: 1,
      expand: true,
      mode: "decision",
    });
    assert.equal(f.counts().clicks, 1);
    assert.equal(r.complete, !fault, JSON.stringify(r));
    assert.equal(r.sources[1].needsExpansion, !!fault);
    if (fault) {
      assert.equal(r.sources[1].body, "Partial…");
      assert.ok(r.missing.includes("creator-expansion-unconfirmed"));
      assert.equal(f.counts().scrolls, 0);
      if (fault === "expand-connection")
        assert.equal(r.diagnostic.category, "browser-connection");
    }
  });
test("creator maxScrolls zero preserves captured target evidence without paging", async (t) => {
  const f = setup(t);
  const r = await f.api.readCreator({
    handle: "peer",
    target: 3,
    maxScrolls: 0,
    expand: false,
    mode: "decision",
  });
  assert.equal(r.complete, false);
  assert.equal(f.counts().scrolls, 0);
  assert.deepEqual(
    r.sources.map((p) => p.id),
    ["1", "2"],
  );
});

function scrollScene(mode = "posts") {
  const visible = (e) => ({ ...e, getClientRects: () => [{}] });
  const page =
    "https://x.com/peer" + (mode === "replies" ? "/with_replies" : "");
  const scroller = {
    scrollTop: 0,
    scrollHeight: 3000,
    clientHeight: 600,
    parentElement: null,
  };
  const article = visible({ parentElement: scroller });
  const time = visible({
    closest: (q) =>
      q === "article" ? article : { getAttribute: () => "/peer/status/1" },
  });
  const tab = visible({
    getAttribute: (q) =>
      q === "href"
        ? new URL(page).pathname
        : q === "aria-selected"
          ? mode === "wrong-tab"
            ? "false"
            : "true"
          : null,
  });
  const profile = visible({
    getAttribute: () => (mode === "wrong-account" ? "/other" : "/owner"),
  });
  const column = visible({
    querySelectorAll: (q) =>
      q.includes("tab") ? [tab] : mode === "no-anchor" ? [] : [time],
  });
  const context = {
    URL,
    location: { href: mode === "wrong-route" ? "https://x.com/home" : page },
    window: { innerHeight: 600 },
    getComputedStyle: () => ({ overflowY: "auto" }),
    document: {
      scrollingElement: scroller,
      querySelectorAll: (q) =>
        q.includes("primaryColumn")
          ? [column]
          : q.includes("AppTabBar_Profile_Link")
            ? [profile]
            : q.includes("alert") && mode === "alert"
              ? [visible({})]
              : [],
    },
  };
  return {
    scroller,
    context,
    args: {
      page,
      accountHandle: "owner",
      creatorHandle: "peer",
      timeline: mode === "replies" ? "replies" : "posts",
      primary: "/peer/status/1",
    },
  };
}
for (const mode of [
  "posts",
  "replies",
  "wrong-tab",
  "wrong-account",
  "wrong-route",
  "no-anchor",
  "alert",
])
  test(`shared DOM post viewport guard supports only the exact creator timeline: ${mode}`, async () => {
    const { scrollThreadPosts } = await import(
      root + "browser-dom-thread-scroll.js"
    );
    const f = scrollScene(mode);
    const r = runInNewContext(`(${scrollThreadPosts.toString()})(args)`, {
      ...f.context,
      args: f.args,
    });
    const safe = ["posts", "replies"].includes(mode);
    assert.equal(r.advanced, safe);
    assert.equal(f.scroller.scrollTop, safe ? 480 : 0);
  });

test("DOM creator metadata interruption preserves an earlier complete observed window", async (t) => {
  const f = setup(t);
  const original = f.tab.playwright.evaluate;
  let extras = 0;
  f.tab.playwright.evaluate = async (fn, args) => {
    if (fn.name === "readCreatorPostExtras" && ++extras === 2)
      throw Error("browser connection interrupted");
    return original(fn, args);
  };
  const r = await f.api.readCreator({
    handle: "peer",
    target: 3,
    maxScrolls: 1,
    expand: false,
    mode: "decision",
  });
  assert.equal(r.complete, false);
  assert.deepEqual(
    r.sources.map((p) => p.id),
    ["1", "2"],
  );
  assert.ok(r.missing.includes("creator-read-unconfirmed"));
});
test("DOM creator late content after one locator timeout uses DOM evidence without AX", async (t) => {
  const f = setup(t);
  let waits = 0;
  const original = f.tab.playwright.locator;
  f.tab.playwright.locator = (s) => ({
    ...original(s),
    waitFor: async () => {
      if (++waits === 1) throw Error("locator timed out");
    },
  });
  const r = await f.api.readCreator({
    handle: "peer",
    target: 2,
    maxScrolls: 0,
    expand: false,
    mode: "decision",
  });
  assert.equal(r.status, "observed", JSON.stringify(r));
  assert.equal(r.complete, true);
  assert.equal(waits, 1);
});
