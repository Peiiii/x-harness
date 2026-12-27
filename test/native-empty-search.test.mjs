import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { readPosts } from "../dist/readers-posts.js";
import { PlatformObservation } from "../dist/platform-observation.js";
import { PlatformCollections } from "../dist/platform-collections.js";
import { OriginalSearchVerification } from "../dist/original-search-verification.js";
import { emptySearch } from "../dist/platform-rules.js";
import { atomicObservationCode } from "../dist/browser.js";
import { nativePostFixture } from "./native-post-dom-fixture.mjs";

const query = 'from:writer "Exact body" since:2026-11-01';
const message = `没有找到“${query}”的结果`;
const page = "https://x.com/search?q=" + encodeURIComponent(query);
test("post observations retain only a dirty-editor boolean for safe receipt reload", () => {
  const f = nativePostFixture();
  const original = f.context.document.querySelectorAll.bind(f.context.document);
  f.context.document.querySelectorAll = (css) =>
    css === 'textarea,[contenteditable="true"],input[type="file"]'
      ? [{ value: "private unsent draft" }]
      : original(css);
  const value = runInNewContext(
    `(${atomicObservationCode})({view:"posts",limit:1})`,
    f.context,
  );
  assert.equal(value.hasUnsavedEditor, true);
  assert.ok(!JSON.stringify(value).includes("private unsent draft"));
});
test("an existing account readiness inspection captures bounded metadata without a second request or body disclosure", () => {
  const f = nativePostFixture();
  const ordinary = runInNewContext(
    `(${atomicObservationCode})({view:"account"})`,
    f.context,
  );
  assert.equal(ordinary.readinessSurface, undefined);
  const diagnostic = runInNewContext(
    `(${atomicObservationCode})({view:"account",readinessSurface:true})`,
    f.context,
  );
  assert.equal(diagnostic.readinessSurface.renderedArticles, 1);
  assert.equal(diagnostic.posts, undefined);
  assert.ok(!JSON.stringify(diagnostic).includes(f.body.innerText));
});
test("a timed-out text predicate retains raw versus normalized matches and expansion evidence", () => {
  const f = nativePostFixture();
  const expected = f.body.innerText;
  f.body.text = expected.replaceAll("\n\n", "\n");
  f.article.text = "Show more";
  const diagnostic = runInNewContext(
    `(${atomicObservationCode})(${JSON.stringify({ view: "account", readinessSurface: true, readinessLocator: { css: "article", hasText: { text: expected }, index: 0 } })})`,
    f.context,
  );
  const row = diagnostic.readinessSurface.candidates[0];
  assert.equal(row.rawTextMatch, false);
  assert.equal(row.normalizedTextMatch, true);
  assert.equal(row.needsExpansion, true);
  assert.equal(row.id, f.id);
  assert.ok(row.textPrefix.length <= 120);
});
function read({
  text = message,
  url = page,
  mains = 1,
  hidden = false,
  roleArticles = 0,
  editor = false,
} = {}) {
  const main = {
    nodeType: 1,
    getClientRects: () => (hidden ? [] : [{}]),
    closest: () => (editor ? {} : null),
    querySelectorAll: () => [],
  };
  main.childNodes = [{ nodeType: 3, textContent: text, parentElement: main }];
  const document = {
    title: "Search",
    readyState: "complete",
    scrollingElement: null,
    querySelectorAll: (css) =>
      css === "main"
        ? Array(mains).fill(main)
        : css === '[role="article"]'
          ? Array(roleArticles).fill(main)
          : [],
  };
  return {
    ...runInNewContext(`(${readPosts.toString()})({})`, {
      document,
      URL,
      location: new URL(url),
    }),
    page: url,
    fresh: true,
    accountHandle: "writer",
    observedAt: "2026-11-01T10:01:00Z",
  };
}
test("the observed exact native no-results line ends readiness after one read without a UI wait", async () => {
  const value = read({
    text: "Search timeline\n" + message + "\nSearch settings",
  });
  assert.deepEqual(Array.from(value.emptyEvidence), [message]);
  assert.equal(value.needsStateCheck, false);
  let reads = 0,
    waits = 0;
  const browser = {
    observe: async () => {
      reads++;
      return value;
    },
    act: async () => {
      waits++;
    },
  };
  const observation = new PlatformObservation({ browser, clock: () => 0 });
  const collections = new PlatformCollections({
    browser,
    ready: observation.ready,
    observed: observation.observed,
    choose: observation.choose,
  });
  const result = await collections.collectSources({ limit: 1, maxPages: 1 });
  assert.equal(reads, 1);
  assert.equal(waits, 0);
  assert.equal(result.complete, true);
  assert.ok(result.missing.includes("source-results-empty"));
});
for (const [name, args] of Object.entries({
  wrongQuery: { text: "没有找到“another query”的结果" },
  home: { url: "https://x.com/home" },
  foreign: {
    url: "https://other.invalid/search?q=" + encodeURIComponent(query),
  },
  hidden: { hidden: true },
  ambiguousMain: { mains: 2 },
  roleArticle: { roleArticles: 1 },
  editor: { editor: true },
  partial: { text: message.slice(0, -3) },
  mentioned: { text: "Someone said " + message },
}))
  test("native empty evidence is not inferred for " + name, () => {
    const value = read(args);
    assert.equal(value.emptyEvidence.length, 0);
    assert.equal(value.needsStateCheck, true);
  });
test("loading, alerts and account uncertainty keep the existing empty-search guard", () => {
  const value = read();
  assert.equal(emptySearch(value), true);
  for (const change of [
    { loading: true },
    { alerts: ["challenge"] },
    { loadError: {} },
    { accountHandle: null },
  ])
    assert.equal(emptySearch({ ...value, ...change }), false);
});
test("an empty search never proves non-publication or permits resubmission", async () => {
  const verifier = new OriginalSearchVerification(
    async () => {
      throw Error("receipt timeout");
    },
    async () => ({ ...read(), query }),
    () => Date.parse("2026-11-01T10:01:00Z"),
  );
  const result = await verifier.verify({
    kind: "original",
    status: "unknown",
    accountHandle: "writer",
    text: "Exact body",
    intentAt: "2026-11-01T10:00:00Z",
    beforeIds: [],
  });
  assert.equal(result.verified, false);
  assert.equal(result.publicId, null);
});
for (const failSearch of [false, true])
  test(
    "the original bounded timeout inspection survives search fallback: " +
      failSearch,
    async () => {
      const diagnostic = {
        page: "https://x.com/writer",
        capturedAt: "2026-11-01T10:00:59Z",
        readinessSurface: {
          renderedArticles: 0,
          postSurface: { mainText: "Observed timeline message" },
        },
      };
      const verifier = new OriginalSearchVerification(
        async () => {
          throw Object.assign(Error("receipt timeout"), {
            readinessObservation: diagnostic,
          });
        },
        async () => {
          if (failSearch) throw Error("search timeout");
          return { ...read(), query };
        },
        () => Date.parse("2026-11-01T10:01:00Z"),
      );
      const result = await verifier.verify({
        kind: "original",
        status: "unknown",
        accountHandle: "writer",
        text: "Exact body",
        intentAt: "2026-11-01T10:00:00Z",
        beforeIds: [],
      });
      assert.equal(result.verified, false);
      assert.deepEqual(result.publicRecovery.originalReadiness, diagnostic);
    },
  );
