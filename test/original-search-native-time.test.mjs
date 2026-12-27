import test from "node:test";
import assert from "node:assert/strict";
import { OriginalSearchVerification } from "../dist/original-search-verification.js";
import { PlatformCollections } from "../dist/platform-collections.js";
import { source } from "../dist/platform-rules.js";
const now = Date.parse("2026-11-01T10:01:00Z");
const action = {
  kind: "original",
  status: "unknown",
  accountHandle: "writer",
  text: "Exact reviewed original body",
  intentAt: "2026-11-01T10:00:01Z",
  beforeIds: [],
};
const id = (
  ((BigInt(Date.parse("2026-11-01T10:00:22.736Z")) - 1288834974657n) << 22n) +
  12345n
).toString();
const candidate = {
  id,
  author: "writer",
  primary: "/writer/status/" + id,
  nativeTimeAnchor: "observed-time",
  body: action.text,
  datetime: null,
  needsExpansion: false,
  missing: ["datetime"],
};
async function run({
  a = {},
  candidateChange = {},
  metadataChange = {},
  searchChange = {},
  detailChange = {},
  postChange = {},
  error,
  context,
} = {}) {
  let searches = 0,
    details = 0,
    query;
  const frame = () => ({
    page: "https://x.com/search?q=" + encodeURIComponent(query),
    accountHandle: "writer",
    observedAt: "2026-11-01T10:00:59Z",
    renderedArticles: 1,
    matched: 1,
    needsStateCheck: false,
    alerts: [],
    posts: [{ ...candidate, ...candidateChange }],
  });
  const collections = new PlatformCollections({
    ready: async () => frame(),
    observed: async () => frame(),
    browser: { act: () => assert.fail("no submission or UI action") },
    choose: async () => {},
  });
  const verifier = new OriginalSearchVerification(
    async () => {
      throw Error("original receipt timeout");
    },
    async (args) => {
      searches++;
      query = args.query;
      const value = {
        ...(await collections.collectSources({ limit: 1, maxPages: 1 })),
        query,
        ...searchChange,
      };
      if (value.readDiagnostics)
        Object.assign(value.readDiagnostics, metadataChange);
      return value;
    },
    () => now,
    async (target) => {
      details++;
      assert.equal(target.postId, id);
      assert.equal(target.url, "https://x.com" + candidate.primary);
      assert.equal(target.evidenceRef.page, frame().page);
      assert.equal(target.evidenceRef.observedAt, frame().observedAt);
      if (error) throw Error(error);
      return {
        page: target.url,
        accountHandle: "writer",
        fresh: true,
        observedAt: "2026-11-01T10:01:00Z",
        alerts: [],
        posts: [
          {
            ...candidate,
            datetime: "2026-11-01T10:00:00Z",
            datetimePrecision: "minute",
            missing: [],
            ...postChange,
          },
        ],
        ...detailChange,
      };
    },
  );
  try {
    const result = await verifier.verify({ ...action, ...a }, context);
    return { result, searches, details };
  } catch (error) {
    return { result: { verified: false }, searches, details, error };
  }
}
test("missing only native timestamp in exact search reads the one observed detail and verifies the original", async () => {
  const { result, searches, details } = await run();
  assert.equal(result.verified, true);
  assert.equal(result.publicId, id);
  assert.equal(searches, 1);
  assert.equal(details, 1);
  assert.equal(result.page, "https://x.com" + candidate.primary);
  assert.equal(result.publicRecovery.nativeTimeRead.publicId, id);
});
for (const [name, change] of Object.entries({
  before: { a: { beforeIds: [id] } },
  baseline: { context: { phase: "baseline" } },
  prepared: { a: { status: "prepared" } },
  wrongActor: { searchChange: { accountHandle: "other" } },
  staleSearch: { searchChange: { fresh: false } },
  alert: { searchChange: { alerts: ["challenge"] } },
  uncertain: { searchChange: { needsStateCheck: true } },
  wrongRoute: { searchChange: { page: "https://x.com/home" } },
  wrongQuery: { searchChange: { query: "other" } },
  missingSearchObservation: { searchChange: { observedAt: undefined } },
  diagnosticUncertain: { metadataChange: { needsStateCheck: true } },
  diagnosticLoading: { metadataChange: { loading: true } },
  diagnosticFailure: { metadataChange: { loadError: { code: "unavailable" } } },
  diagnosticMoreMatches: { metadataChange: { matched: 2 } },
  pageUnconfirmed: { searchChange: { missing: ["source-page-unconfirmed"] } },
  wrongAuthor: { candidateChange: { author: "other" } },
  foreignPermalink: {
    candidateChange: { primary: "https://other.invalid/writer/status/" + id },
  },
  extraMissing: { candidateChange: { missing: ["datetime", "body"] } },
  needsExpansion: { candidateChange: { needsExpansion: true } },
  emptyBody: { candidateChange: { body: "" } },
  ambiguous: {
    metadataChange: {
      posts: [
        { ...candidate, bodyLength: 20 },
        { ...candidate, bodyLength: 20 },
      ],
    },
  },
  noTimestampGap: { candidateChange: { missing: [] } },
}))
  test("no detail read for " + name, async () => {
    const r = await run(change);
    assert.equal(r.details, 0);
    assert.equal(r.result.verified, false);
  });
for (const [name, change] of Object.entries({
  wrongActor: { detailChange: { accountHandle: "other" } },
  wrongRoute: { detailChange: { page: "https://x.com/home" } },
  stale: { detailChange: { fresh: false } },
  olderObservation: { detailChange: { observedAt: "2026-11-01T10:00:58Z" } },
  noObservation: { detailChange: { observedAt: undefined } },
  uncertain: { detailChange: { needsStateCheck: true } },
  loading: { detailChange: { loading: true } },
  loadError: { detailChange: { loadError: { code: "unavailable" } } },
  alert: { detailChange: { alerts: ["challenge"] } },
  wrongBody: { postChange: { body: "different" } },
  wrongId: { postChange: { id: "123" } },
  missingDate: { postChange: { datetime: null, missing: ["datetime"] } },
  conflictingDate: { postChange: { datetime: "2026-11-01T10:01:00Z" } },
  reply: { postChange: { replyToId: "99" } },
  quote: { postChange: { quoteCards: [{ id: "99" }] } },
  quoteSource: { postChange: { quoteSource: { id: "99" } } },
  missingBody: { postChange: { missing: ["body"] } },
  ambiguousDetail: { detailChange: { posts: [candidate, candidate] } },
}))
  test("detail remains unverified for " + name, async () => {
    const r = await run(change);
    assert.equal(r.details, 1);
    assert.equal(r.result.verified, false);
  });
test("a failed detail read preserves its error and never retries or submits", async () => {
  const r = await run({ error: "native detail timeout" });
  assert.equal(r.result.verified, false);
  assert.equal(r.details, 1);
  assert.match(
    r.result.publicRecovery.nativeTimeReadError,
    /native detail timeout/,
  );
});

test("source projection retains quote evidence for the unchanged original-receipt guard", () => {
  const quoteSource = { id: "123" },
    quoteCards = [{ id: "456" }];
  const result = source(
    { ...candidate, quoteSource, quoteCards },
    "https://x.com/search",
  );
  assert.deepEqual(result.quoteSource, quoteSource);
  assert.deepEqual(result.quoteCards, quoteCards);
});
