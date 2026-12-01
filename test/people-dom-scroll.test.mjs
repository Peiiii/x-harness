import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
const root =
  process.env.HARNESS_TEST_BASE ?? new URL("../dist/", import.meta.url).href;
const { createDOMXBrowser } = await import(root + "browser-dom.js");
const page = "https://x.com/fixture_self/following";
function fixture(mode = "valid") {
  let presses = 0,
    evaluations = 0;
  const scroller = {
    scrollTop: 0,
    scrollHeight: 2000,
    clientHeight: 500,
    parentElement: null,
  };
  const visible = (e) => ({ ...e, getClientRects: () => [{}] });
  const cell = visible({ parentElement: scroller });
  const anchor = visible({
    textContent: "@fixture_a",
    getAttribute: () => "/fixture_a",
    closest: () => cell,
  });
  const profile = visible({
    getAttribute: () => (mode === "wrong-account" ? "/other" : "/fixture_self"),
  });
  const account = visible({
    textContent:
      mode === "ascii-display-name"
        ? "Alice@fixture_self"
        : "Account @fixture_self",
  });
  const primary = visible({
    querySelectorAll: () =>
      mode === "missing-anchor"
        ? []
        : mode === "ambiguous-anchor"
          ? [anchor, anchor]
          : [anchor],
    contains: () => true,
  });
  const document = {
    scrollingElement: scroller,
    querySelectorAll: (s) =>
      s === 'main [data-testid="primaryColumn"]'
        ? [primary]
        : s.includes("AppTabBar_Profile_Link")
          ? [profile]
          : s.includes("AccountSwitcher")
            ? [account]
            : s.includes('role="alert"') && mode === "live-alert"
              ? [visible({ textContent: "refusal" })]
              : [],
  };
  const context = {
    document,
    location: { href: mode === "wrong-route" ? "https://x.com/home" : page },
    window: { innerHeight: 500 },
    getComputedStyle: () => ({ overflowY: "auto" }),
  };
  const link = {
    filter() {
      return this;
    },
    count: async () => (mode === "host-missing-anchor" ? 0 : 1),
    press: async () => {
      presses++;
    },
  };
  const tab = {
    playwright: {
      locator: () => link,
      evaluate: async (fn, args) => {
        if (fn.name === "scrollPeopleList") {
          evaluations++;
          return runInNewContext(`(${fn.toString()})(args)`, {
            ...context,
            args,
          });
        }
        return {
          page,
          accountHandle: "fixture_self",
          needsStateCheck: false,
          alerts: [],
          people: [
            { handle: scroller.scrollTop > 0 ? "fixture_b" : "fixture_a" },
          ],
        };
      },
    },
  };
  return {
    browser: createDOMXBrowser(tab),
    scroller,
    counts: () => ({ presses, evaluations }),
  };
}
test("DOM-only background advance actually moves the confirmed list without keyboard or focus", async () => {
  const f = fixture();
  await f.browser.observe({ view: "people", limit: 5 });
  await f.browser.act({ operation: "nextPeople" });
  const next = await f.browser.observe({ view: "people", limit: 5 });
  assert.equal(next.people[0].handle, "fixture_b");
  assert.ok(f.scroller.scrollTop > 0 && f.scroller.scrollTop <= 500);
  assert.equal(f.counts().presses, 0);
  assert.equal(f.counts().evaluations, 1);
});
for (const mode of [
  "wrong-route",
  "wrong-account",
  "missing-anchor",
  "ambiguous-anchor",
  "host-missing-anchor",
  "live-alert",
]) {
  test(`DOM background scroll refuses ${mode} without moving the page`, async () => {
    const f = fixture(mode);
    await f.browser.observe({ view: "people", limit: 5 });
    await assert.rejects(() => f.browser.act({ operation: "nextPeople" }));
    assert.equal(f.scroller.scrollTop, 0);
    assert.equal(f.counts().presses, 0);
  });
}
test("a saturated DOM list stays bounded and never fabricates an advance", async () => {
  const f = fixture();
  await f.browser.observe({ view: "people", limit: 5 });
  f.scroller.scrollTop = 1500;
  await assert.rejects(() => f.browser.act({ operation: "nextPeople" }));
  assert.equal(f.scroller.scrollTop, 1500);
});

test("background scroll identity uses the exact navigation profile link with an ASCII display name directly joined to its handle", async () => {
  const f = fixture("ascii-display-name");
  await f.browser.observe({ view: "people", limit: 5 });
  await f.browser.act({ operation: "nextPeople" });
  assert.ok(f.scroller.scrollTop > 0);
  assert.equal(f.counts().presses, 0);
});
