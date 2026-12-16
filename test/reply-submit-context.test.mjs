import test from "node:test";
import assert from "node:assert/strict";
const { createDOMXBrowser } = await import(
  process.env.X_DOM_TEST_MODULE ?? "../dist/browser-dom.js"
);
import { createDOMSubmission } from "../dist/browser-dom-submission.js";

const expected = {
  page: "https://x.com/compose/post",
  accountHandle: "Writer",
  editorText: "Reviewed reply",
  replyToId: "123",
  editors: [{ label: "Post text", text: "Reviewed reply" }],
  buttons: [{ label: "Reply", disabled: false }],
  alerts: [],
  needsStateCheck: false,
};

test("a bare dialog status link does not bind an independent composer to a parent", async () => {
  const browser = createDOMXBrowser({
    playwright: {
      evaluate: async () => ({
        ...expected,
        replyContexts: ["ordinary post includes a link"],
        inlineComposer: false,
      }),
    },
  });
  assert.equal((await browser.observe({ view: "composer" })).replyToId, null);
});

for (const activation of ["click", "keyboard"]) {
  for (const [name, change] of [
    [
      "standalone composer",
      (value) => {
        value.replyToId = null;
        value.buttons = [{ label: "Post" }];
      },
    ],
    [
      "wrong parent",
      (value) => {
        value.replyToId = "999";
      },
    ],
    [
      "navigation",
      (value) => {
        value.page = "https://x.com/home";
      },
    ],
    [
      "unconfirmed navigation",
      (value) => {
        value.needsStateCheck = true;
      },
    ],
    [
      "changed text",
      (value) => {
        value.editorText = "Another draft";
      },
    ],
    [
      "changed actor",
      (value) => {
        value.accountHandle = "Other";
      },
    ],
  ]) {
    test(`final reply boundary rejects ${name} before ${activation}`, async () => {
      let activations = 0;
      const fresh = structuredClone(expected);
      const finish = createDOMSubmission({
        session: {},
        submitAX: null,
        tab: {},
        observe: async () => fresh,
      });
      await assert.rejects(
        finish(
          {
            operation: "submitReply",
            replyToId: "123",
            activation,
            beforeSubmit: async () => change(fresh),
          },
          {
            loc: {
              click: async () => activations++,
              press: async () => activations++,
            },
          },
          { view: "composer" },
          expected,
        ),
        /reply-submit-context-unconfirmed/,
      );
      assert.equal(activations, 0);
    });
  }
  test(`final reply boundary retains the exact parent and submits once: ${activation}`, async () => {
    let activations = 0,
      reads = 0;
    const finish = createDOMSubmission({
      session: {},
      submitAX: null,
      tab: {},
      observe: async () => {
        reads++;
        return structuredClone(expected);
      },
    });
    await finish(
      { operation: "submitReply", replyToId: "123", activation },
      {
        loc: {
          click: async () => activations++,
          press: async () => activations++,
        },
      },
      { view: "composer" },
      expected,
    );
    assert.equal(activations, 1);
    assert.equal(reads, 1);
  });
}

async function submitThroughDOM({
  inline = false,
  mutate = () => {},
  beforeSubmit,
  sourcePost = {},
} = {}) {
  const { createPlatformWriting } = await import("../dist/platform-writing.js");
  let opened = false,
    submits = 0;
  const targetPage = "https://x.com/Peer/status/123";
  const raw = {
    ...structuredClone(expected),
    page: inline ? targetPage : expected.page,
    editorText: undefined,
    editors: [{ label: "Post text", text: "" }],
    replyContexts: inline ? [] : ["Source question\n回复 @Peer"],
    replyQuotes: inline ? [] : ["Source question"],
    inlineComposer: inline,
  };
  mutate(raw);
  const locator = {
    locator() {
      return this;
    },
    and() {
      return this;
    },
    count: async () => 1,
    filter() {
      return this;
    },
    getByRole() {
      return this;
    },
    waitFor: async () => {},
    isEnabled: async () => true,
    fill: async (text) => {
      raw.editors[0].text = text;
    },
    click: async () => {
      if (!opened) opened = true;
      else submits++;
    },
    press: async () => {
      submits++;
    },
  };
  const tab = {
    url: async () => raw.page,
    playwright: {
      evaluate: async (_reader, query) =>
        query.view === "posts"
          ? {
              page: targetPage,
              accountHandle: "Writer",
              alerts: [],
              needsStateCheck: false,
              posts: [
                {
                  id: "123",
                  primary: "/Peer/status/123",
                  body: "Source question",
                  author: "Peer",
                  ...sourcePost,
                  buttons: [{ label: "1 回复。回复" }],
                },
              ],
            }
          : structuredClone(raw),
      getByRole: () => locator,
      locator: () => locator,
      getByText: () => locator,
    },
  };
  const browser = createDOMXBrowser(tab);
  const writing = createPlatformWriting({
    browser,
    observed: (query) => browser.observe(query),
    readPost: () => browser.observe({ view: "posts", targetId: "123" }),
  });
  let error;
  try {
    await writing.submitReply({
      kind: "reply",
      postId: "123",
      text: "Reviewed reply",
      accountHandle: "Writer",
      activation: "keyboard",
      beforeSubmit: async () => beforeSubmit?.(raw),
    });
  } catch (caught) {
    error = caught;
  }
  return { submits, error };
}

for (const inline of [false, true])
  test(`normal exact-parent platform DOM reply stays usable: inline=${inline}`, async () => {
    const result = await submitThroughDOM({ inline });
    assert.equal(result.error, undefined, result.error?.message);
    assert.equal(result.submits, 1);
  });
for (const [name, mutate] of [
  [
    "wrong direct parent cannot fall back to matching source text",
    (raw) => {
      raw.replyToId = "999";
    },
  ],
  [
    "quote composer with incidental target link",
    (raw) => {
      raw.buttons = [{ label: "Post" }];
    },
  ],
  [
    "recipient prefix",
    (raw) => {
      raw.replyContexts = ["Source question\n回复 @PeerExtra"];
    },
  ],
])
  test(name, async () => {
    const result = await submitThroughDOM({ mutate });
    assert.ok(result.error);
    assert.equal(result.submits, 0);
  });
test("normal platform DOM reply rechecks parent after the async authorization boundary", async () => {
  const result = await submitThroughDOM({
    beforeSubmit: (raw) => {
      raw.replyToId = "999";
    },
  });
  assert.match(result.error?.message, /reply-submit-context-unconfirmed/);
  assert.equal(result.submits, 0);
});

test("inline wrong direct parent cannot be overwritten by the original binding", async () => {
  const result = await submitThroughDOM({
    inline: true,
    mutate: (raw) => {
      raw.replyToId = "999";
    },
  });
  assert.ok(result.error);
  assert.equal(result.submits, 0);
});
test("inline reply rechecks a changed explicit parent after authorization", async () => {
  const result = await submitThroughDOM({
    inline: true,
    beforeSubmit: (raw) => {
      raw.replyToId = "999";
    },
  });
  assert.match(result.error?.message, /reply-submit-context-unconfirmed/);
  assert.equal(result.submits, 0);
});

const articleTitle = "A practical guide to the first engineering competition";
const articleBody =
  articleTitle +
  "\n\n" +
  "Start with a small original feature and define its real users before implementing anything. ".repeat(
    6,
  );
const articleDialog = {
  replyToId: null,
  replyQuotes: [
    "A caption sharing the separate long-form article with several mentioned authors.",
  ],
  replyContexts: [
    "Writer @Peer\nArticle\n" +
      articleBody.slice(0, 220).replace(/\s+/g, " ") +
      "...\n回复 @Peer, @Sponsor",
  ],
};
test("an exact observed Article binds its title and substantial preview despite a different caption", async () => {
  const r = await submitThroughDOM({
    sourcePost: { body: articleBody, articleTitle },
    mutate: (raw) => Object.assign(raw, articleDialog),
  });
  assert.equal(r.error, undefined, r.error?.message);
  assert.equal(r.submits, 1);
});
for (const [name, change] of [
  ["unmarked ordinary post", ({ source }) => delete source.articleTitle],
  [
    "wrong Article",
    ({ dialog }) =>
      (dialog.replyContexts = ["A different Article\n回复 @Peer"]),
  ],
  [
    "short title-only preview",
    ({ dialog }) => (dialog.replyContexts = [articleTitle + "\n回复 @Peer"]),
  ],
  ["wrong explicit parent", ({ dialog }) => (dialog.replyToId = "999")],
  [
    "wrong recipient",
    ({ dialog }) =>
      (dialog.replyContexts = dialog.replyContexts.map((x) =>
        x.replace("回复 @Peer,", "回复 @Other,"),
      )),
  ],
])
  test("Article binding rejects " + name, async () => {
    const source = { body: articleBody, articleTitle },
      dialog = structuredClone(articleDialog);
    change({ source, dialog });
    const r = await submitThroughDOM({
      sourcePost: source,
      mutate: (raw) => Object.assign(raw, dialog),
    });
    assert.ok(r.error);
    assert.equal(r.submits, 0);
  });

const linkBody =
  "A concrete engineering account with measurable outcomes and enough original detail to identify this exact parent. ".repeat(
    2,
  ) +
  "Read https://x.com/Peer/status/456 before applying the same review process to a different production system.";
const clippedBody = linkBody.replace(
  "https://x.com/Peer/status/456",
  "x.com/Peer/sta…",
);
const clippedDialog = {
  replyToId: null,
  replyQuotes: [clippedBody, "A separate nested quote"],
  replyContexts: [clippedBody + "\n引用 Another @Else\n回复 @Peer"],
};

test("a long parent with a clipped inline status link binds only its own quote among nested quotes", async () => {
  const r = await submitThroughDOM({
    sourcePost: { body: linkBody },
    mutate: (raw) => Object.assign(raw, clippedDialog),
  });
  assert.equal(r.error, undefined, r.error?.message);
  assert.equal(r.submits, 1);
});
for (const [name, change] of [
  [
    "changed non-link suffix",
    (d) => (d.replyQuotes[0] += " Changed assertion"),
  ],
  [
    "wrong clipped author",
    (d) =>
      (d.replyQuotes[0] = d.replyQuotes[0].replace(
        "x.com/Peer/sta…",
        "x.com/Other/sta…",
      )),
  ],
  [
    "wrong complete URL",
    (d) =>
      (d.replyQuotes[0] = d.replyQuotes[0].replace(
        "x.com/Peer/sta…",
        "https://x.com/Peer/status/999",
      )),
  ],
  ["duplicate matching body", (d) => d.replyQuotes.push(d.replyQuotes[0])],
  ["wrong explicit parent", (d) => (d.replyToId = "999")],
  [
    "wrong recipient",
    (d) => (d.replyContexts = [clippedBody + "\n回复 @Other"]),
  ],
])
  test("clipped-link reply rejects " + name, async () => {
    const dialog = structuredClone(clippedDialog);
    change(dialog);
    const r = await submitThroughDOM({
      sourcePost: { body: linkBody },
      mutate: (raw) => Object.assign(raw, dialog),
    });
    assert.ok(r.error);
    assert.equal(r.submits, 0);
  });

test("clipped-link reply rechecks the body at the async authorization boundary", async () => {
  const r = await submitThroughDOM({
    sourcePost: { body: linkBody },
    mutate: (raw) => Object.assign(raw, structuredClone(clippedDialog)),
    beforeSubmit: (raw) => {
      raw.replyQuotes[0] += " Changed assertion";
    },
  });
  assert.match(r.error?.message, /reply-submit-context-unconfirmed/);
  assert.equal(r.submits, 0);
});

const terminalLinkText =
  "The model weights and inference kernel are now available on our community page for reproducible local evaluation. ";
const terminalLinkBody =
  terminalLinkText + "huggingface.co/sample-inference-lab/model-flash-weights";
const terminalLinkPreview = terminalLinkText + "huggingface.co/sample-inferen…";
const terminalDialog = {
  replyToId: null,
  replyQuotes: [terminalLinkPreview],
  replyContexts: [terminalLinkPreview + "\n回复 @Peer 和 @Community"],
};
test("a terminal clipped external URL preserves exact source text and binds the parent", async () => {
  const r = await submitThroughDOM({
    sourcePost: { body: terminalLinkBody },
    mutate: (raw) => Object.assign(raw, structuredClone(terminalDialog)),
  });
  assert.equal(r.error, undefined, r.error?.message);
  assert.equal(r.submits, 1);
});
for (const [name, change] of [
  [
    "changed non-link text",
    (d) =>
      (d.replyQuotes[0] = d.replyQuotes[0].replace(
        "model weights",
        "other resources",
      )),
  ],
  [
    "wrong visible domain",
    (d) =>
      (d.replyQuotes[0] = d.replyQuotes[0].replace(
        "huggingface.co",
        "unrelated.example",
      )),
  ],
  [
    "wrong visible path",
    (d) =>
      (d.replyQuotes[0] = d.replyQuotes[0].replace(
        "sample-inferen",
        "different-path",
      )),
  ],
  [
    "ellipsis outside a URL",
    (d) => (d.replyQuotes[0] = terminalLinkText + "Some ordinary sentence…"),
  ],
  [
    "short domain-only URL",
    (d) => (d.replyQuotes[0] = terminalLinkText + "huggingface.co/…"),
  ],
  ["another suffix after URL", (d) => (d.replyQuotes[0] += " A new claim")],
  ["duplicate body preview", (d) => d.replyQuotes.push(d.replyQuotes[0])],
  ["wrong explicit parent", (d) => (d.replyToId = "999")],
  [
    "wrong recipient",
    (d) => (d.replyContexts = [terminalLinkPreview + "\n回复 @Other"]),
  ],
])
  test("terminal link binding refuses " + name, async () => {
    const d = structuredClone(terminalDialog);
    change(d);
    const r = await submitThroughDOM({
      sourcePost: { body: terminalLinkBody },
      mutate: (raw) => Object.assign(raw, d),
    });
    assert.ok(r.error);
    assert.equal(r.submits, 0);
  });
test("terminal link binding refuses an unobserved source suffix", async () => {
  const r = await submitThroughDOM({
    sourcePost: { body: terminalLinkBody + " Different claim" },
    mutate: (raw) => Object.assign(raw, structuredClone(terminalDialog)),
  });
  assert.ok(r.error);
  assert.equal(r.submits, 0);
});
test("terminal link binding rechecks non-link text after async authorization", async () => {
  const r = await submitThroughDOM({
    sourcePost: { body: terminalLinkBody },
    mutate: (raw) => Object.assign(raw, structuredClone(terminalDialog)),
    beforeSubmit: (raw) =>
      (raw.replyQuotes[0] = raw.replyQuotes[0].replace(
        "model weights",
        "other resources",
      )),
  });
  assert.match(r.error?.message, /reply-submit-context-unconfirmed/);
  assert.equal(r.submits, 0);
});

const attachedQuoteBody =
  "An original detailed engineering account with enough independent observations to identify this exact parent. Read github.com/example/project before evaluating a different system.";
const attachedQuotePreview = attachedQuoteBody + "\nx.com/Quoted/status/456";
const decoratedContext =
  attachedQuoteBody.replace(
    "github.com/example/project",
    "\nhttp://\ngithub.com/example/pro\nject\n…",
  ) + "\nx.com/Quoted/status/456\n引用 Nested source\n回复 @Peer";
for (const canonical of [false, true])
  test(
    "full parent plus quote permalink uses canonical dialog text: " + canonical,
    async () => {
      const result = await submitThroughDOM({
        sourcePost: { body: attachedQuoteBody },
        mutate: (raw) =>
          Object.assign(raw, {
            replyToId: null,
            replyQuotes: [attachedQuotePreview, "Nested source"],
            replyContexts: [
              canonical
                ? attachedQuotePreview + "\n引用 Nested source\n回复 @Peer"
                : decoratedContext,
            ],
          }),
      });
      assert.equal(result.submits, canonical ? 1 : 0);
      assert.equal(Boolean(result.error), !canonical);
    },
  );
for (const [name, mutate] of [
  [
    "changed body",
    (raw) => {
      raw.replyContexts[0] = raw.replyContexts[0].replace(
        "engineering account",
        "marketing account",
      );
      raw.replyQuotes[0] = raw.replyQuotes[0].replace(
        "engineering account",
        "marketing account",
      );
    },
  ],
  [
    "wrong parent",
    (raw) => {
      raw.replyToId = "999";
    },
  ],
  [
    "wrong recipient",
    (raw) => {
      raw.replyContexts[0] = raw.replyContexts[0].replace(
        "回复 @Peer",
        "回复 @Other",
      );
    },
  ],
])
  test("canonical attached quote retains " + name + " rejection", async () => {
    const result = await submitThroughDOM({
      sourcePost: { body: attachedQuoteBody },
      mutate: (raw) => {
        Object.assign(raw, {
          replyToId: null,
          replyQuotes: [attachedQuotePreview],
          replyContexts: [attachedQuotePreview + "\n回复 @Peer"],
        });
        mutate(raw);
      },
    });
    assert.ok(result.error);
    assert.equal(result.submits, 0);
  });

const compactArticleTitle = "A practical engineering review";
const compactArticleBody =
  compactArticleTitle +
  "\n\n" +
  "Start with a measurable original feature and identify its users before implementation. Verify each retained observation and preserve its exact meaning across iterations.";
const compactArticlePrefix = compactArticleBody.slice(0, 100);
const compactArticleDialog = {
  replyToId: null,
  replyQuotes: ["An independent caption for this long article."],
  replyContexts: [
    "Writer @Peer\n Article\n" + compactArticlePrefix + "...\n回复 @Peer",
  ],
};
test("an observed Article binds its complete substantial card excerpt shorter than 120 characters", async () => {
  const r = await submitThroughDOM({
    sourcePost: { body: compactArticleBody, articleTitle: compactArticleTitle },
    mutate: (raw) => Object.assign(raw, structuredClone(compactArticleDialog)),
  });
  assert.equal(r.error, undefined, r.error?.message);
  assert.equal(r.submits, 1);
});
for (const [name, change] of [
  [
    "changed excerpt",
    (d) => {
      d.replyContexts[0] = d.replyContexts[0].replace(
        "measurable",
        "unrelated",
      );
    },
  ],
  [
    "missing card marker",
    (d) => {
      d.replyContexts[0] = d.replyContexts[0].replace(
        " Article\n",
        "Ordinary text\n",
      );
    },
  ],
  [
    "missing clipping marker",
    (d) => {
      d.replyContexts[0] = d.replyContexts[0].replace("...", "");
    },
  ],
  [
    "short title and body",
    (d) => {
      d.replyContexts[0] =
        "Article\n" + compactArticleBody.slice(0, 55) + "...\n回复 @Peer";
    },
  ],
  [
    "ambiguous card",
    (d) => {
      d.replyContexts[0] = "Article\nOther source...\n" + d.replyContexts[0];
    },
  ],
])
  test("compact Article rejects " + name, async () => {
    const d = structuredClone(compactArticleDialog);
    change(d);
    const r = await submitThroughDOM({
      sourcePost: {
        body: compactArticleBody,
        articleTitle: compactArticleTitle,
      },
      mutate: (raw) => Object.assign(raw, d),
    });
    assert.ok(r.error);
    assert.equal(r.submits, 0);
  });
test("compact Article rechecks a changed excerpt at async authorization", async () => {
  const r = await submitThroughDOM({
    sourcePost: { body: compactArticleBody, articleTitle: compactArticleTitle },
    mutate: (raw) => Object.assign(raw, structuredClone(compactArticleDialog)),
    beforeSubmit: (raw) => {
      raw.replyContexts[0] = raw.replyContexts[0].replace(
        "measurable",
        "unrelated",
      );
    },
  });
  assert.match(r.error?.message, /reply-submit-context-unconfirmed/);
  assert.equal(r.submits, 0);
});
