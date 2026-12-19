import test from "node:test";
import assert from "node:assert/strict";
import { composerFixture } from "./composer-scope-fixture.mjs";

for (const nested of [false, true])
  test(`one active modal ignores the untouched background editor: nested=${nested}`, async () => {
    const f = composerFixture({ nested });
    let boundaries = 0;
    await f.submit(async () => boundaries++);
    assert.equal(f.state.fills, 1);
    assert.equal(f.state.submits, 1);
    assert.equal(boundaries, 1);
    assert.equal(f.state.backgroundFills, 0);
    assert.equal(f.state.backgroundSubmits, 0);
    assert.equal(f.background.text, "Unrelated background draft");
  });

test("nested modal long-parent expansion retains the same active scope", async () => {
  const f = composerFixture({ nested: true, truncated: true });
  await f.submit();
  assert.equal(f.state.expansions, 1);
  assert.equal(f.state.submits, 1);
  assert.equal(f.state.backgroundFills, 0);
});

for (const options of [
  { duplicate: true },
  { twoEditors: true },
  { nested: true, twoEditors: true },
])
  test(`true active ambiguity refuses preparation: ${JSON.stringify(options)}`, async () => {
    const f = composerFixture(options);
    await assert.rejects(f.submit());
    assert.equal(f.state.submits, 0);
    assert.equal(f.state.fills, 0);
    assert.equal(f.state.backgroundFills, 0);
  });

test("a second active editor appearing at authorization blocks the captured submit", async () => {
  const f = composerFixture({ nested: true });
  await assert.rejects(
    f.submit(async () => {
      const other = Object.create(Object.getPrototypeOf(f.foreground));
      Object.assign(other, f.foreground, { parentElement: f.inner });
      f.inner.children.push(other);
    }),
    /reply-submit-context-unconfirmed/,
  );
  assert.equal(f.state.submits, 0);
  assert.equal(f.state.backgroundSubmits, 0);
});

test("a new independent modal at authorization blocks submission", async () => {
  const f = composerFixture({ nested: true });
  await assert.rejects(
    f.submit(async () => f.addIndependentModal()),
    /reply-submit-context-unconfirmed/,
  );
  assert.equal(f.state.submits, 0);
  assert.equal(f.state.backgroundSubmits, 0);
});

test("an active editor without its own submit cannot borrow the background button", async () => {
  const f = composerFixture({ nested: true });
  f.removeSubmit();
  await assert.rejects(f.submit());
  assert.equal(f.state.fills, 0);
  assert.equal(f.state.submits, 0);
  assert.equal(f.state.backgroundFills, 0);
});

test("inline main scope excludes a background sidebar editor and duplicate Reply label", async () => {
  const f = composerFixture({ inline: true });
  await f.submit();
  assert.equal(f.state.submits, 1);
  assert.equal(f.state.backgroundFills, 0);
  assert.equal(f.state.backgroundSubmits, 0);
  assert.equal(f.background.text, "Unrelated background draft");
});

test("a background Post control does not contaminate the active reply scope", async () => {
  const f = composerFixture({ nested: true });
  f.backgroundButton.text = "发帖";
  await f.submit();
  assert.equal(f.state.submits, 1);
  assert.equal(f.state.backgroundSubmits, 0);
});

test("an active Post composer with an incidental target link remains refused", async () => {
  const f = composerFixture({ nested: true });
  f.foregroundButton.text = "发帖";
  await assert.rejects(f.submit());
  assert.equal(f.state.fills, 0);
  assert.equal(f.state.submits, 0);
});

test("an existing active draft remains untouched", async () => {
  const f = composerFixture({ nested: true });
  f.foreground.text = "Existing active draft";
  await assert.rejects(f.submit());
  assert.equal(f.foreground.text, "Existing active draft");
  assert.equal(f.state.fills, 0);
});

test("wrong active parent ID never falls back to matching quoted body", async () => {
  const f = composerFixture({ nested: true });
  f.inner.children[0].attrs.href = "/Peer/status/999";
  await assert.rejects(f.submit());
  assert.equal(f.state.fills, 0);
  assert.equal(f.state.submits, 0);
});

test("a modal appearing after main-scope observation blocks stale background filling", async () => {
  const f = composerFixture({ inline: true });
  await f.browser.observe({ view: "composer" });
  f.showModal();
  await assert.rejects(
    f.browser.act({
      operation: "fillComposer",
      text: "Must not fill stale scope",
    }),
    /composer-scope-not-unique/,
  );
  assert.equal(f.state.fills, 0);
  assert.equal(f.state.backgroundFills, 0);
});

test("reader scopes nested containers by node containment, not repeated dialog text", () => {
  const f = composerFixture({ nested: true });
  f.state.opened = true;
  const dialogs = f.document.querySelectorAll('[role="dialog"]');
  assert.equal(dialogs.length, 2);
  assert.notEqual(dialogs[0], dialogs[1]);
  assert.equal(dialogs[0].contains(dialogs[1]), true);
  const raw = f.raw();
  assert.equal(raw.needsStateCheck, false);
  assert.equal(raw.composerScope, "dialog");
  assert.equal(raw.editors.length, 1);
  assert.equal(raw.replyToId, "123");
});

test("identical independent dialog text never collapses distinct active nodes", () => {
  const f = composerFixture({ duplicate: true });
  f.state.opened = true;
  const dialogs = f.document.querySelectorAll('[role="dialog"]');
  assert.equal(dialogs[0].innerText, dialogs[1].innerText);
  assert.equal(dialogs[0].contains(dialogs[1]), false);
  const raw = f.raw();
  assert.equal(raw.needsStateCheck, true);
  assert.ok(raw.missing.includes("composer-scope-not-unique"));
});

for (const truncated of [false, true])
  test(
    "one parser removes the rendered media footer before both expansion and final reply binding: truncated=" +
      truncated,
    async () => {
      const f = composerFixture({ nested: true, truncated, mediaTail: true });
      await f.submit();
      assert.equal(f.state.submits, 1);
      assert.equal(f.state.expansions, truncated ? 1 : 0);
      assert.equal(f.state.backgroundFills, 0);
      assert.equal(f.state.backgroundSubmits, 0);
    },
  );

test("a parent preview with a translated nested quote expands only the uniquely matching parent", async () => {
  const f = composerFixture({ nested: true, truncated: true });
  const preview = f.inner.children.find(
    (node) => node.attrs["data-testid"] === "tweetText",
  );
  preview.text =
    "Synthetic complete parent question with enough specific context. ".repeat(
      2,
    ) + " x.com/Other/status/…";
  const nestedQuote = new preview.constructor(
    "div",
    { "data-testid": "tweetText" },
    "A different translated quoted source.",
  );
  f.inner.children.push(nestedQuote);
  nestedQuote.parentElement = f.inner;
  f.inner.children = f.inner.children.filter((node) => node.tagName !== "A");
  await f.submit();
  assert.equal(f.state.expansions, 1);
  assert.equal(f.state.submits, 1);
  assert.equal(f.state.backgroundSubmits, 0);
});

test("expanded nested-quote content still must bind the exact observed parent", async () => {
  const f = composerFixture({ nested: true, truncated: true });
  const preview = f.inner.children.find(
    (node) => node.attrs["data-testid"] === "tweetText",
  );
  let current =
    "Synthetic complete parent question with enough specific context. ".repeat(
      2,
    ) + " x.com/Other/status/…";
  Object.defineProperty(preview, "text", {
    get: () => current,
    set: () => {
      current = "Different content after expansion";
    },
  });
  f.inner.children = f.inner.children.filter((node) => node.tagName !== "A");
  await assert.rejects(f.submit());
  assert.equal(f.state.expansions, 1);
  assert.equal(f.state.submits, 0);
  assert.equal(f.state.backgroundFills, 0);
});
test("two matching preview prefixes remain ambiguous and cannot trigger expansion", async () => {
  const f = composerFixture({ nested: true, truncated: true });
  const preview = f.inner.children.find(
    (node) => node.attrs["data-testid"] === "tweetText",
  );
  preview.text =
    "Synthetic complete parent question with enough specific context. ".repeat(
      2,
    );
  const other = new preview.constructor(
    "div",
    { "data-testid": "tweetText" },
    preview.text + "different suffix",
  );
  f.inner.children.push(other);
  other.parentElement = f.inner;
  f.inner.children = f.inner.children.filter((node) => node.tagName !== "A");
  await assert.rejects(f.submit());
  assert.equal(f.state.expansions, 0);
  assert.equal(f.state.submits, 0);
});

function shortLinkedPreview({
  prefixLength = 63,
  suffix = "x.com/Other/stat…",
} = {}) {
  const f = composerFixture({ nested: true, truncated: true });
  const preview = f.inner.children.find(
    (node) => node.attrs["data-testid"] === "tweetText",
  );
  const body =
    "Synthetic complete parent question with enough specific context. ".repeat(
      3,
    );
  preview.text = body.slice(0, prefixLength).trimEnd() + " " + suffix;
  f.inner.children = f.inner.children.filter((node) => node.tagName !== "A");
  return { f, preview };
}

for (const suffix of [
  "x.com/123456789/stat…",
  "https://twitter.com/Other/status/456",
  "x.com/Other/sta…",
])
  test(
    "a short exact parent excerpt plus a quote permalink permits only read-only expansion: " +
      suffix,
    async () => {
      const { f } = shortLinkedPreview({ suffix });
      await f.submit();
      assert.equal(f.state.expansions, 1);
      assert.equal(f.state.submits, 1);
      assert.equal(f.state.backgroundSubmits, 0);
    },
  );

for (const [name, change] of [
  [
    "short prefix",
    (p) => {
      p.text = "Synthetic complete parent question x.com/Other/stat…";
    },
  ],
  [
    "wrong prefix",
    (p) => {
      p.text = "Different " + p.text;
    },
  ],
  [
    "arbitrary external URL",
    (p) => {
      p.text = p.text.replace("x.com/Other/stat…", "example.test/Other/stat…");
    },
  ],
  [
    "assertion after permalink",
    (p) => {
      p.text += " additional assertion";
    },
  ],
  [
    "duplicate matching preview",
    (p, f) => {
      const other = new p.constructor(
        "div",
        { "data-testid": "tweetText" },
        p.text.replace("/Other/", "/Else/"),
      );
      f.inner.children.push(other);
      other.parentElement = f.inner;
    },
  ],
  [
    "missing expansion control",
    (_p, f) => {
      f.inner.children = f.inner.children.filter((n) => n.text !== "显示更多");
    },
  ],
  [
    "duplicate expansion control",
    (p, f) => {
      const other = new p.constructor("button", {}, "显示更多");
      f.inner.children.push(other);
      other.parentElement = f.inner;
    },
  ],
])
  test("short linked expansion rejects " + name, async () => {
    const { f, preview } = shortLinkedPreview();
    change(preview, f);
    await assert.rejects(f.submit());
    assert.equal(f.state.expansions, 0);
    assert.equal(f.state.submits, 0);
  });

test("short linked expansion never authorizes a changed expanded parent", async () => {
  const { f, preview } = shortLinkedPreview();
  let current = preview.text;
  Object.defineProperty(preview, "text", {
    get: () => current,
    set: () => {
      current = "Another source after read-only expansion";
    },
  });
  await assert.rejects(f.submit());
  assert.equal(f.state.expansions, 1);
  assert.equal(f.state.fills, 0);
  assert.equal(f.state.submits, 0);
});

test("textarea composers read the live value rather than the empty element text", () => {
  const f = composerFixture();
  f.state.opened = true;
  f.foreground.tagName = "TEXTAREA";
  f.foreground.text = "";
  f.foreground.value = "Synthetic reviewed multiline\npublication text";
  assert.equal(f.raw().editors[0].text, f.foreground.value);
  f.foreground.value = "";
  assert.equal(f.raw().editors[0].text, "");
});
