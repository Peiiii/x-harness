import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readXSurface } from "../dist/diagnostics.js";
import { DOMNavigation } from "../dist/browser-dom-navigation.js";

test("post observation returns the outer quote once and excludes the nested author", () => {
  const selector = '[role="link"][tabindex="0"]';
  const visible = () => [1];
  const outer = {
    innerText: "Outer @source\nOuter body\nInner @nested",
    getClientRects: visible,
    parentElement: { closest: () => null },
  };
  const nested = {
    innerText: "Inner @nested",
    getClientRects: visible,
    parentElement: { closest: (q) => (q === selector ? outer : null) },
  };
  const spans = [
    {
      innerText: "@source",
      getClientRects: visible,
      closest: (q) => (q === selector ? outer : null),
    },
    {
      innerText: "@nested",
      getClientRects: visible,
      closest: (q) => (q === selector ? nested : null),
    },
  ];
  outer.querySelectorAll = (q) => (q === "span" ? spans : []);
  outer.querySelector = (q) =>
    q === "time"
      ? { getAttribute: () => "2026-01-01T00:00:00Z" }
      : { innerText: "Outer body" };
  const primary = { getAttribute: () => "/owner/status/100" };
  const article = {
    getClientRects: visible,
    querySelectorAll: (q) =>
      q === "time"
        ? [{ getClientRects: visible, closest: () => primary }]
        : q === selector
          ? [outer, nested]
          : [],
  };
  const context = vm.createContext({
    location: { href: "https://x.com/owner/status/100" },
    document: { querySelectorAll: (q) => (q === "article" ? [article] : []) },
  });
  context.input = {
    view: "posts",
    posts: [{ id: "100", primary: "/owner/status/100" }],
  };
  vm.runInContext(`var read=${readXSurface.toString()}`, context);
  const result = vm.runInContext("read(input)", context).bodies[0];
  assert.equal(result.quoteCards.length, 1);
  assert.equal(result.quoteCards[0].author, "source");
  assert.equal(result.quoteCards[0].body, "Outer body");
});
function navigationFixture(
  destination = "https://x.com/source/status/200",
  duplicates = 1,
) {
  let url = "https://x.com/owner/status/100";
  const text = "Outer @source with nested content";
  const calls = [];
  const card = {
    innerText: async () => text,
    press: async () => {
      calls.push("activate-outer");
      url = destination;
    },
    locator: () => ({
      filter() {
        return this;
      },
      count: async () => 0,
    }),
  };
  const cards = {
    filter() {
      return this;
    },
    count: async () => duplicates,
    nth: () => card,
  };
  const article = {
    filter() {
      return this;
    },
    locator: () => cards,
  };
  const session = {
    current: {
      query: { view: "posts" },
      result: {
        page: url,
        posts: [
          { id: "100", primary: "/owner/status/100", quoteCards: [{ text }] },
        ],
      },
    },
  };
  const nav = new DOMNavigation({
    session,
    observe: async () => ({}),
    tab: {
      url: async () => url,
      back: async () => {},
      playwright: {
        getByRole: () => article,
        locator: () => ({}),
        expectNavigation: async (fn) => fn(),
      },
    },
  });
  return {
    nav,
    session,
    calls,
    input: { postId: "100", cardText: text, preferClientNavigation: true },
  };
}
test("exact outer quote can reveal its route through client navigation without a guessed permalink", async () => {
  const f = navigationFixture();
  assert.equal(
    (await f.nav.openQuote(f.input)).url,
    "https://x.com/source/status/200",
  );
  assert.equal(
    f.session.quoteClientReturn.source,
    "https://x.com/source/status/200",
  );
  assert.deepEqual(f.calls, ["activate-outer"]);
});
test("ambiguous outer controls and non-post destinations remain rejected", async () => {
  const ambiguous = navigationFixture(undefined, 2);
  await assert.rejects(
    () => ambiguous.nav.openQuote(ambiguous.input),
    /unique-observed-quote-required/,
  );
  assert.deepEqual(ambiguous.calls, []);
  const bad = navigationFixture("https://x.com/home");
  await assert.rejects(
    () => bad.nav.openQuote(bad.input),
    /quote-destination-unconfirmed/,
  );
  assert.equal(bad.session.quoteClientReturn, undefined);
});
