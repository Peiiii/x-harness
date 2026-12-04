import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readXSurface } from "../dist/diagnostics.js";

test("body keeps paragraph text and mentions, resolves observed X permalink without layout ellipsis", () => {
  class Element {
    constructor(tagName, children = [], href = "") {
      Object.assign(this, { tagName, childNodes: children, href, nodeType: 1 });
    }
    getAttribute(name) {
      return name === "href" ? this.href : null;
    }
    getClientRects() {
      return [1];
    }
    closest() {
      return null;
    }
  }
  const text = (value) => ({ nodeType: 3, textContent: value });
  const body = new Element("DIV", [
    text("学 "),
    new Element("A", [text("@AxtonLiu")], "/AxtonLiu"),
    text("\n原帖："),
    new Element(
      "A",
      [text("https://x.com/Axton…")],
      "/AxtonLiu/status/2105734536407781566",
    ),
    text("\n#AI实测"),
  ]);
  const primary = new Element("A", [], "/Pei/status/123");
  const article = new Element("ARTICLE");
  article.querySelectorAll = (query) =>
    query === "time"
      ? [{ getClientRects: () => [1], closest: () => primary }]
      : query === '[data-testid="tweetText"]'
        ? [body]
        : [];
  const context = vm.createContext({
    HTMLElement: Element,
    location: { href: "https://x.com/Pei/status/123" },
    document: {
      querySelectorAll: (query) => (query === "article" ? [article] : []),
    },
  });
  vm.runInContext(`var read = ${readXSurface.toString()}`, context);
  context.input = {
    view: "posts",
    posts: [{ id: "123", primary: "/Pei/status/123" }],
  };
  assert.equal(
    vm.runInContext("read(input)", context).bodies[0].body,
    "学 @AxtonLiu\n原帖：https://x.com/AxtonLiu/status/2105734536407781566\n#AI实测",
  );
  // The composer renders inline anchors with different layout breaks and ellipsis.
  body.innerText = "学 \n@AxtonLiu\n原帖：https://\nx.com/Axton…\n#AI实测";
  const dialog = new Element("DIV");
  dialog.innerText = body.innerText + "\n回复 @AxtonLiu";
  dialog.contains = () => false;
  dialog.querySelectorAll = (query) =>
    query === '[data-testid="tweetText"]' ? [body] : [];
  context.document.querySelectorAll = (query) =>
    query === '[role="dialog"]'
      ? [dialog]
      : query === "article"
        ? [article]
        : [];
  context.input = { view: "composer" };
  assert.equal(
    vm.runInContext("read(input)", context).replyQuotes[0],
    "学 @AxtonLiu\n原帖：https://x.com/AxtonLiu/status/2105734536407781566\n#AI实测",
  );
  context.input = {
    view: "posts",
    posts: [{ id: "123", primary: "/Pei/status/123" }],
  };
  body.childNodes[3].href = "https://t.co/unknown";
  assert.equal(
    vm.runInContext("read(input)", context).bodies[0].body,
    "学 @AxtonLiu\n原帖：https://x.com/Axton…\n#AI实测",
  );
});

test("invisible aria-hidden protocol is not code text, while visible protocol remains", () => {
  class Element {
    constructor(tagName, children = [], attrs = {}) {
      Object.assign(this, {
        tagName,
        childNodes: children,
        attrs,
        nodeType: 1,
      });
    }
    getAttribute(name) {
      return this.attrs[name] ?? null;
    }
    getClientRects() {
      return [1];
    }
  }
  const text = (value) => ({ nodeType: 3, textContent: value });
  const protocol = new Element("SPAN", [text("http://")], {
    "aria-hidden": "true",
    opacity: "0",
  });
  const body = new Element("DIV", [
    new Element("A", [protocol, text("memory.search")], {
      href: "https://t.co/observed",
    }),
    text("(query=q)"),
  ]);
  const primary = new Element("A", [], { href: "/owner/status/123" });
  const article = new Element("ARTICLE");
  article.querySelectorAll = (query) =>
    query === "time"
      ? [{ getClientRects: () => [1], closest: () => primary }]
      : query === '[data-testid="tweetText"]'
        ? [body]
        : [];
  const context = vm.createContext({
    HTMLElement: Element,
    location: { href: "https://x.com/owner/status/123" },
    getComputedStyle: (el) => ({ opacity: el.attrs.opacity ?? "1" }),
    document: { querySelectorAll: (q) => (q === "article" ? [article] : []) },
  });
  vm.runInContext(`var read=${readXSurface.toString()}`, context);
  context.input = {
    view: "posts",
    posts: [{ id: "123", primary: "/owner/status/123" }],
  };
  assert.equal(
    vm.runInContext("read(input)", context).bodies[0].body,
    "memory.search(query=q)",
  );
  protocol.attrs.opacity = "1";
  assert.equal(
    vm.runInContext("read(input)", context).bodies[0].body,
    "http://memory.search(query=q)",
  );
});

test("detail and reply URL labels retain the same observed link identity without changing public body text", () => {
  class Element {
    constructor(tagName, childNodes = [], href = "") {
      Object.assign(this, { tagName, childNodes, href, nodeType: 1 });
    }
    getAttribute(name) {
      return name === "href" ? this.href : null;
    }
    getClientRects() {
      return [1];
    }
    closest() {
      return null;
    }
    contains() {
      return false;
    }
  }
  const text = (value) => ({ nodeType: 3, textContent: value });
  const source = new Element("DIV", [
    text("Exact technical explanation. "),
    new Element(
      "A",
      [text("example.test/full-resource")],
      "https://t.co/SameURL",
    ),
  ]);
  const quote = new Element("DIV", [
    text("Exact technical explanation. "),
    new Element("A", [text("example.test/full…")], "https://t.co/SameURL"),
    text(" "),
    new Element("A", [text("pic.x.com/Media123")], "https://t.co/MediaURL"),
  ]);
  source.innerText = "Exact technical explanation. example.test/full-resource";
  quote.innerText =
    "Exact technical explanation. example.test/full… pic.x.com/Media123";
  const primary = new Element("A", [], "/peer/status/123");
  const article = new Element("ARTICLE");
  article.querySelectorAll = (q) =>
    q === "time"
      ? [{ getClientRects: () => [1], closest: () => primary }]
      : q === '[data-testid="tweetText"]'
        ? [source]
        : [];
  const dialog = new Element("DIV");
  dialog.innerText = "回复 @peer";
  dialog.querySelectorAll = (q) =>
    q === '[data-testid="tweetText"]' ? [quote] : [];
  const context = vm.createContext({
    HTMLElement: Element,
    URL,
    location: { href: "https://x.com/peer/status/123" },
    document: {
      querySelectorAll: (q) =>
        q === "article" ? [article] : q === '[role="dialog"]' ? [dialog] : [],
    },
  });
  vm.runInContext(`var read = ${readXSurface.toString()}`, context);
  const post = vm.runInContext(
    "read({view:'posts',posts:[{id:'123',primary:'/peer/status/123'}]})",
    context,
  ).bodies[0];
  const composer = vm.runInContext("read({view:'composer'})", context);
  assert.notEqual(post.body, composer.replyQuotes[0]);
  assert.ok(
    post.composerBinding,
    "original source link binding must be exposed",
  );
  assert.equal(
    post.composerBinding,
    'Exact technical explanation. \0"https://t.co/SameURL"\0',
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(composer.replyBindings[0])),
    JSON.parse(JSON.stringify(post.composerBinding)),
  );
  quote.childNodes[1].href = "https://t.co/DifferentURL";
  assert.notDeepEqual(
    JSON.parse(
      JSON.stringify(
        vm.runInContext("read({view:'composer'})", context).replyBindings[0],
      ),
    ),
    JSON.parse(JSON.stringify(post.composerBinding)),
  );
});
