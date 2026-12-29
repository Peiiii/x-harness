import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { scrollThreadPosts } from "../dist/browser-dom-thread-scroll.js";
import { createDOMXBrowser } from "../dist/browser-dom.js";
import { PlatformThreadLikes } from "../dist/platform-thread-likes.js";
const page = "https://x.com/peer/status/100";
const args = {
  page,
  accountHandle: "owner",
  rootId: "100",
  primary: "/peer/status/102",
};
function scene(mode = "valid") {
  const visible = (e) => ({ ...e, getClientRects: () => [{}] });
  const scroller = {
    scrollTop: 0,
    scrollHeight: 2400,
    clientHeight: 500,
    parentElement: null,
  };
  const article = visible({
    parentElement: scroller,
    querySelector: () => (mode === "long-article" ? {} : null),
    getBoundingClientRect: () => ({
      top: mode === "below-fold-comment" ? 1500 : 0,
      bottom: 1800,
    }),
    scrollIntoView: (options) => {
      assert.equal(options.block, "end");
      scroller.scrollTop = 1400;
    },
  });
  const time = visible({
    closest: (q) =>
      q === "article"
        ? article
        : {
            getAttribute: () =>
              mode === "wrong-anchor"
                ? "/peer/status/999"
                : ["long-article", "long-post"].includes(mode)
                  ? "/peer/status/100"
                  : args.primary,
          },
  });
  const profile = visible({
    getAttribute: () => (mode === "wrong-account" ? "/other" : "/owner"),
  });
  const column = visible({
    querySelectorAll: () =>
      mode === "missing-anchor"
        ? []
        : mode === "duplicate-anchor"
          ? [time, time]
          : [time],
  });
  const context = {
    URL,
    location: { href: mode === "wrong-route" ? "https://x.com/home" : page },
    window: { innerHeight: 500 },
    getComputedStyle: () => ({ overflowY: "auto" }),
    document: {
      scrollingElement: scroller,
      querySelectorAll: (q) =>
        q.includes("primaryColumn")
          ? mode === "duplicate-column"
            ? [column, column]
            : [column]
          : q.includes("AppTabBar_Profile_Link")
            ? [profile]
            : q.includes('role="alert"') && mode === "alert"
              ? [visible({})]
              : [],
    },
  };
  if (mode === "stalled")
    Object.defineProperty(scroller, "scrollTop", {
      get: () => 0,
      set: () => {},
    });
  if (mode === "tail") scroller.scrollTop = 1900;
  return {
    scroller,
    run: (fn = scrollThreadPosts, query = args) =>
      runInNewContext(`(${fn.toString()})(args)`, { ...context, args: query }),
  };
}
test("thread DOM background advance moves the original actual scroller without keyboard", () => {
  const f = scene(),
    r = f.run();
  assert.equal(r.advanced, true);
  assert.equal(f.scroller.scrollTop, 400);
  assert.equal(r.viewportProgress.from, 0);
  assert.equal(r.viewportProgress.to, 400);
});
for (const mode of [
  "wrong-route",
  "wrong-account",
  "wrong-anchor",
  "missing-anchor",
  "duplicate-anchor",
  "duplicate-column",
  "alert",
  "stalled",
])
  test(`thread DOM scroll refuses ${mode} without moving the page`, () => {
    const f = scene(mode),
      r = f.run();
    assert.equal(r.advanced, false);
    assert.equal(r.atTail, undefined);
    assert.equal(f.scroller.scrollTop, 0);
  });
test("thread rendered tail remains explicit and does not fabricate a viewport advance", () => {
  const f = scene("tail"),
    r = f.run();
  assert.equal(r.advanced, false);
  assert.equal(r.atTail, true);
  assert.equal(f.scroller.scrollTop, 1900);
});
for (const patch of [
  { rootId: "200" },
  { accountHandle: "" },
  { primary: "/peer/status/102?bad=1" },
])
  test(`thread DOM scroll refuses invalid bound inputs ${JSON.stringify(patch)}`, () => {
    const f = scene(),
      r = f.run(scrollThreadPosts, { ...args, ...patch });
    assert.equal(r.advanced, false);
    assert.equal(f.scroller.scrollTop, 0);
  });
test("original DOM browser uses the page scroller for no-AX threads while keeping its non-thread keyboard path", async () => {
  const f = scene();
  let presses = 0;
  const link = {
    filter() {
      return this;
    },
    count: async () => 1,
    press: async () => {
      presses++;
    },
  };
  const browser = createDOMXBrowser({
    playwright: {
      locator: () => link,
      evaluate: async (fn, args) => {
        if (fn.name === "scrollThreadPosts") return f.run(fn, args);
        return {
          page,
          accountHandle: "owner",
          alerts: [],
          needsStateCheck: false,
          threadConfirmed: true,
          threadIds: ["100", "102"],
          posts: [
            { id: "102", primary: "/peer/status/102" },
            { id: "999", primary: "/peer/status/999" },
          ],
        };
      },
    },
  });
  await browser.observe({ view: "posts", threadRootId: "100" });
  await browser.act({ operation: "nextPosts" });
  assert.equal(f.scroller.scrollTop, 400);
  assert.equal(presses, 0);
  await browser.observe({ view: "posts" });
  await browser.act({ operation: "nextPosts" });
  assert.equal(presses, 1);
});

test("AX thread hosts keep the original keyboard advance without a DOM scroll", async () => {
  let presses = 0,
    scrolls = 0;
  const link = {
    filter() {
      return this;
    },
    count: async () => 1,
  };
  const browser = createDOMXBrowser({
    getAXState: async () => "unused",
    pressKey: async () => {
      presses++;
    },
    playwright: {
      locator: () => link,
      evaluate: async (fn) => {
        if (fn.name === "scrollThreadPosts") {
          scrolls++;
          throw Error("unexpected DOM advance");
        }
        return {
          page,
          accountHandle: "owner",
          alerts: [],
          needsStateCheck: false,
          threadConfirmed: true,
          threadIds: ["100", "102"],
          posts: [{ id: "102", primary: "/peer/status/102" }],
        };
      },
    },
  });
  await browser.observe({ view: "posts", threadRootId: "100" });
  await browser.act({ operation: "nextPosts" });
  assert.equal(presses, 1);
  assert.equal(scrolls, 0);
});

test("an exact long Article advances to its visible footer without paging through its body", () => {
  const f = scene("long-article");
  const r = f.run(scrollThreadPosts, { ...args, primary: "/peer/status/100" });
  assert.equal(r.advanced, true);
  assert.equal(f.scroller.scrollTop, 1400);
});

test("an exact expanded long post reaches its comment region without an Article marker", () => {
  const f = scene("long-post");
  const r = f.run(scrollThreadPosts, { ...args, primary: "/peer/status/100" });
  assert.equal(r.advanced, true);
  assert.equal(f.scroller.scrollTop, 1400);
});

test("an observed reply below a long root is brought into view before advancing, without keyboard or new reads", () => {
  const f = scene("below-fold-comment"),
    r = f.run();
  assert.equal(r.advanced, true);
  assert.equal(f.scroller.scrollTop, 1400);
  assert.equal(r.viewportProgress.from, 0);
  assert.equal(r.viewportProgress.to, 1400);
});

for (const mode of ["long-article", "long-post"])
  for (const eligibleRoot of [true, false])
    test(`an observed unparsed ${mode} root can reach comments within its original page budget: ${eligibleRoot}`, async () => {
      const f = scene(mode);
      const link = {
        filter() {
          return this;
        },
        count: async () => 1,
      };
      const browser = createDOMXBrowser({
        playwright: {
          locator: () => link,
          evaluate: async (fn, query) =>
            fn.name === "scrollThreadPosts"
              ? f.run(fn, query)
              : {
                  page,
                  accountHandle: "owner",
                  alerts: [],
                  needsStateCheck: false,
                  threadConfirmed: true,
                  threadRootPresent: true,
                  threadIds:
                    f.scroller.scrollTop >= 1400
                      ? ["102"]
                      : eligibleRoot
                        ? ["100"]
                        : [],
                  renderedIds: ["100"],
                  threadBoundary: f.scroller.scrollTop >= 1400,
                  posts:
                    f.scroller.scrollTop >= 1400
                      ? [
                          {
                            id: "102",
                            primary: "/peer/status/102",
                            author: "peer",
                            body: "Synthetic comment",
                          },
                          {
                            id: "999",
                            primary: "/outside/status/999",
                            author: "outside",
                            body: "Excluded recommendation",
                          },
                        ]
                      : [],
                },
        },
      });
      const reader = new PlatformThreadLikes({
        browser,
        open: (_target, query) => browser.observe(query),
        observed: (query) => browser.observe(query),
        ready: (query) => browser.observe(query),
      });
      const result = await reader.readPostComments({
        target: { postId: "100", url: page, evidenceRef: "fixture-root" },
        maxPages: 3,
        timeBudgetMs: 12000,
      });
      assert.equal(f.scroller.scrollTop, 1400);
      assert.deepEqual(
        result.sources.map((x) => x.id),
        ["102"],
      );
      assert.equal(result.paginationBoundary.pages, 2);
      assert.equal(result.paginationBoundary.kind, "rendered-tail");
      assert.equal(result.paginationBoundary.scopeComplete, false);
      assert.equal(result.complete, true);
    });

for (const patch of [
  { threadRootPresent: false },
  { threadConfirmed: false },
  { renderedIds: ["999"] },
  { renderedIds: [] },
  { page: "https://x.com/peer/status/999" },
  { alerts: ["challenge"] },
  { needsStateCheck: true },
])
  test(`an unparsed root is not a pagination permission: ${JSON.stringify(patch)}`, async () => {
    let scrolls = 0;
    const link = {
      filter() {
        return this;
      },
      count: async () => 1,
    };
    const browser = createDOMXBrowser({
      playwright: {
        locator: () => link,
        evaluate: async (fn) => {
          if (fn.name === "scrollThreadPosts") {
            scrolls++;
            return { advanced: true };
          }
          return {
            page,
            accountHandle: "owner",
            alerts: [],
            needsStateCheck: false,
            threadConfirmed: true,
            threadRootPresent: true,
            threadIds: ["100"],
            renderedIds: ["100"],
            posts: [],
            ...patch,
          };
        },
      },
    });
    await browser.observe({ view: "posts", threadRootId: "100" });
    await assert.rejects(browser.act({ operation: "nextPosts" }));
    assert.equal(scrolls, 0);
  });

for (const mode of [
  "wrong-route",
  "wrong-account",
  "alert",
  "duplicate-column",
  "missing-anchor",
])
  test(`a root excluded from candidates still requires fresh DOM proof: ${mode}`, async () => {
    const f = scene(mode);
    const link = {
      filter() {
        return this;
      },
      count: async () => 1,
    };
    const browser = createDOMXBrowser({
      playwright: {
        locator: () => link,
        evaluate: async (fn, query) =>
          fn.name === "scrollThreadPosts"
            ? f.run(fn, query)
            : {
                page,
                accountHandle: "owner",
                alerts: [],
                needsStateCheck: false,
                threadConfirmed: true,
                threadRootPresent: true,
                threadIds: [],
                renderedIds: ["100"],
                posts: [],
              },
      },
    });
    await browser.observe({ view: "posts", threadRootId: "100" });
    await assert.rejects(
      browser.act({ operation: "nextPosts" }),
      /thread-dom-scroll-unconfirmed/,
    );
    assert.equal(f.scroller.scrollTop, 0);
  });
