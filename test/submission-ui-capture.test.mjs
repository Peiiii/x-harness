import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import {
  readSubmissionUISurface,
  captureSubmissionUI,
} from "../dist/submission-ui-capture.js";
import { createDOMSubmission } from "../dist/browser-dom-submission.js";
import { atomicObservationCode } from "../dist/browser.js";
import { nativePostFixture } from "./native-post-dom-fixture.mjs";

const submitted = {
  page: "https://x.com/home",
  accountHandle: "writer",
  editorText: "Reviewed original",
};
const surface = {
  notices: [
    {
      text: "Your post was sent.",
      links: [{ path: "/writer/status/123", label: "View" }],
    },
  ],
};
function element(text, href, properties = {}) {
  return {
    innerText: text,
    getClientRects: () => [1],
    closest: () => null,
    getAttribute: () => href,
    querySelectorAll: () => [],
    ...properties,
  };
}
function raw({ roots = [], posts = [] } = {}) {
  return runInNewContext("(" + readSubmissionUISurface.toString() + ")()", {
    document: {
      readyState: "complete",
      querySelectorAll: (css) => (css === "article a[href]" ? posts : roots),
    },
    getComputedStyle: (node) => ({ visibility: node.visibility ?? "visible" }),
  });
}
test("bounded visible original-page notice and exact status links exclude drafts and unrelated URLs", () => {
  const links = [
    element("View", "/writer/status/123"),
    element("secret", "https://other.test/private?q=secret"),
  ];
  const root = element("sent", null, { querySelectorAll: () => links });
  const r = raw({ roots: [root], posts: [...links, ...links] });
  assert.equal(r.notices.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(r.notices[0].links)), [
    { path: "/writer/status/123", label: "View" },
  ]);
  assert.deepEqual(Array.from(r.renderedPostIds), ["123"]);
  assert.ok(!JSON.stringify(r).includes("secret"));
});
for (const [name, props] of Object.entries({
  hidden: { getClientRects: () => [] },
  ariaHidden: { closest: () => ({}) },
  invisible: { visibility: "hidden" },
}))
  test("does not capture " + name + " notice", () => {
    assert.equal(
      raw({ roots: [element("private", null, props)] }).notices.length,
      0,
    );
  });
test("bounded diagnostics never serialize editor contents or arbitrarily many notices", () => {
  const r = raw({
    roots: Array.from({ length: 100 }, () => element("x".repeat(10000))),
  });
  assert.equal(r.notices.length, 4);
  assert.ok(r.notices.every((n) => n.text.length === 240));
  assert.equal(r.truncated, true);
});
test("a notice containing an editor is excluded without reading its text", () => {
  const node = element("", null, { querySelector: () => ({}) });
  Object.defineProperty(node, "innerText", {
    get: () => {
      throw Error("must not read draft");
    },
  });
  assert.equal(raw({ roots: [node] }).notices.length, 0);
});
for (const href of [
  "/writer/status/123?private=yes",
  "https://other.test/writer/status/123",
  "javascript:alert(1)",
  "/writer/status/0",
  "/writer/status/123/history",
]) {
  test("does not retain noncanonical link " + href, () => {
    const r = raw({
      roots: [
        element("View", null, {
          querySelectorAll: () => [element("View", href)],
        }),
      ],
    });
    assert.equal(r.notices[0].links.length, 0);
  });
}
test("atomic account read requests the witness only explicitly", () => {
  const f = nativePostFixture();
  const read = (query) =>
    runInNewContext(
      "(" + atomicObservationCode + ")(" + JSON.stringify(query) + ")",
      f.context,
    );
  assert.equal(read({ view: "account" }).submissionSurface, undefined);
  assert.equal(
    read({ view: "account", submissionSurface: true }).submissionSurface
      .readyState,
    f.context.document.readyState,
  );
});
test("same-page same-account capture is exactly one read and no UI or network action", async () => {
  let calls = 0;
  const r = await captureSubmissionUI(
    {
      playwright: {
        evaluate: async (_code, query, options) => {
          calls++;
          assert.deepEqual(query, { view: "account", submissionSurface: true });
          assert.equal(options.timeoutMs, 1500);
          return { ...submitted, submissionSurface: surface };
        },
      },
    },
    "reader",
    submitted,
  );
  assert.equal(calls, 1);
  assert.equal(r.status, "captured");
  assert.equal(r.surface, surface);
  assert.equal(r.verified, undefined);
  assert.match(r.boundary, /no acceptance, absence or resubmission/);
});
for (const changed of [
  { accountHandle: "other" },
  { page: "https://x.com/other" },
  { page: "https://other.test" },
]) {
  test("changed original page or account cannot expose foreign UI", async () => {
    const r = await captureSubmissionUI(
      {
        playwright: {
          evaluate: async () => ({
            ...submitted,
            ...changed,
            submissionSurface: { private: "foreign" },
          }),
        },
      },
      "reader",
      submitted,
    );
    assert.notEqual(r.status, "captured");
    assert.ok(!JSON.stringify(r).includes("foreign"));
  });
}
test("stalled read is bounded and cannot block or activate anything", async () => {
  const started = Date.now();
  const r = await captureSubmissionUI(
    { playwright: { evaluate: () => new Promise(() => {}) } },
    "reader",
    submitted,
    15,
  );
  assert.equal(r.status, "unavailable");
  assert.ok(Date.now() - started < 500);
});
test("original submit captures after one activation and editor clear without marking success", async () => {
  let clicks = 0,
    reads = 0,
    cleared = false;
  const finish = createDOMSubmission({
    session: {},
    readDOM: "reader",
    tab: {
      playwright: {
        evaluate: async () => {
          assert.equal(cleared, true);
          reads++;
          return { ...submitted, submissionSurface: surface };
        },
      },
    },
  });
  const r = await finish(
    { operation: "submitPost" },
    {
      loc: {
        click: async () => {
          clicks++;
        },
      },
      submittedEditor: {
        waitFor: async () => {
          cleared = true;
        },
      },
    },
    { view: "composer" },
    submitted,
  );
  assert.equal(clicks, 1);
  assert.equal(reads, 1);
  assert.equal(r.submissionDiagnostic.ui.status, "captured");
  assert.equal(r.submissionDiagnostic.ui.surface, surface);
  assert.equal(r.verified, undefined);
  assert.equal(r.submissionDiagnostic.transport.status, "not-collected");
});
test("read failure after activation does not retry submission or throw", async () => {
  let clicks = 0;
  const finish = createDOMSubmission({
    session: {},
    readDOM: "reader",
    tab: {
      playwright: {
        evaluate: async () => {
          throw Error("unavailable");
        },
      },
    },
  });
  const r = await finish(
    { operation: "submitPost" },
    {
      loc: {
        click: async () => {
          clicks++;
        },
      },
      submittedEditor: { waitFor: async () => {} },
    },
    { view: "composer" },
    submitted,
  );
  assert.equal(clicks, 1);
  assert.equal(r.submissionDiagnostic.ui.status, "unavailable");
});
