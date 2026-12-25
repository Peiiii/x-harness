import test from "node:test";
import assert from "node:assert/strict";
import { PlatformCollections } from "../dist/platform-collections.js";
import { OriginalSearchVerification } from "../dist/original-search-verification.js";

const action = {
  kind: "original",
  status: "unknown",
  accountHandle: "owner",
  text: "Exact reviewed body",
  intentAt: "2026-12-20T01:00:00Z",
  beforeIds: [],
};
async function receipt({ complete = false, state = false } = {}) {
  let reads = 0,
    query;
  const observation = () => ({
    page: "https://x.com/search?q=" + encodeURIComponent(query),
    accountHandle: "owner",
    observedAt: "2026-12-20T02:00:00Z",
    renderedArticles: 12,
    matched: 12,
    loading: false,
    needsStateCheck: state,
    alerts: [],
    posts: Array.from({ length: complete ? 1 : 12 }, (_, i) => ({
      id: String(123 + i),
      author: "owner",
      primary: "/owner/status/" + (123 + i),
      datetime: "2026-12-20T01:01:00Z",
      body: complete ? action.text : "",
      missing: complete ? [] : ["body"],
      needsExpansion: false,
    })),
    unrecognizedPostCards: Array.from({ length: 8 }, () => ({
      root: { tag: "ARTICLE", role: "none" },
    })),
  });
  const collections = new PlatformCollections({
    ready: async () => {
      reads++;
      return observation();
    },
    observed: () => assert.fail("no extra observation"),
    browser: { act: () => assert.fail("no extra navigation/action") },
    choose: async () => {},
  });
  const verifier = new OriginalSearchVerification(
    async () => {
      throw Error("original receipt timeout");
    },
    async (args) => {
      query = args.query;
      return {
        ...(await collections.collectSources({
          limit: complete ? 1 : 5,
          maxPages: 1,
        })),
        query,
      };
    },
    () => Date.parse("2026-12-20T02:00:01Z"),
  );
  return { value: await verifier.verify(action), reads };
}
test("original receipt preserves incomplete search reasons and bounded last-read facts without another read", async () => {
  const { value, reads } = await receipt();
  assert.equal(value.verified, false);
  assert.equal(value.publicId, null);
  assert.equal(reads, 1);
  assert.ok(
    value.publicRecovery.searchMissing.includes("incomplete-source:123"),
  );
  assert.equal(value.readDiagnostics.renderedArticles, 12);
  assert.equal(value.readDiagnostics.posts.length, 5);
  assert.equal(value.readDiagnostics.posts[0].bodyLength, 0);
  assert.deepEqual(value.readDiagnostics.posts[0].missing, ["body"]);
  assert.equal(value.readDiagnostics.unrecognizedPostCards.length, 2);
  assert.equal(value.readDiagnostics.posts[0].body, undefined);
});
test("successful exact search receipts remain compact and keep their original verification gates", async () => {
  const { value, reads } = await receipt({ complete: true });
  assert.equal(value.verified, true);
  assert.equal(value.publicId, "123");
  assert.equal(reads, 1);
  assert.equal(value.readDiagnostics, undefined);
  assert.equal(value.publicRecovery.searchMissing, undefined);
});
test("search page uncertainty retains its original cause and cannot become a public receipt", async () => {
  const { value, reads } = await receipt({ complete: true, state: true });
  assert.equal(value.verified, false);
  assert.equal(reads, 1);
  assert.ok(
    value.publicRecovery.searchMissing.includes("source-page-unconfirmed"),
  );
  assert.equal(value.needsStateCheck, true);
});

test("receipt search uses a complete opening phrase and still verifies the full approved body", async () => {
  const text =
    "A short familiar opening sentence.\n\n" + "longword ".repeat(20) + "Token";
  let query;
  const verify = new OriginalSearchVerification(
    async () => {
      throw Error("receipt timeout");
    },
    async (args) => {
      query = args.query;
      return {
        page: "https://x.com/search?q=" + encodeURIComponent(query),
        query,
        fresh: true,
        accountHandle: "owner",
        alerts: [],
        sources: [
          {
            id: "222",
            url: "https://x.com/owner/status/222",
            author: "owner",
            body: "A short familiar opening sentence.",
            datetime: "2026-12-20T01:01:00Z",
          },
        ],
      };
    },
    () => Date.parse("2026-12-20T02:00:00Z"),
  );
  const result = await verify.verify({ ...action, text });
  assert.equal(
    query,
    'from:owner "A short familiar opening sentence." since:2026-12-20',
  );
  assert.equal(result.verified, false);
  assert.equal(result.publicId, null);
});

test("a bounded query never ends with half an ASCII token", async () => {
  const text =
    "word ".repeat(11) + "ExtraLongAsciiTokenThatCrossesTheQueryBoundary";
  let query;
  const verify = new OriginalSearchVerification(
    async () => {
      throw Error("receipt timeout");
    },
    async (args) => {
      query = args.query;
      return {
        page: "https://x.com/search?q=" + encodeURIComponent(query),
        query,
        fresh: true,
        accountHandle: "owner",
        sources: [],
      };
    },
    () => Date.parse("2026-12-20T02:00:00Z"),
  );
  await verify.verify({ ...action, text });
  assert.equal(
    query,
    'from:owner "' + "word ".repeat(11).trim() + '" since:2026-12-20',
  );
});
