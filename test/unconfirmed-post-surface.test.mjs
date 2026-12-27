import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { readPosts } from "../dist/readers-posts.js";
import { nativePostFixture } from "./native-post-dom-fixture.mjs";

function read({
  text = "Observed page failure",
  mains = 1,
  hidden = false,
  editor = false,
  empty = false,
} = {}) {
  const textNode = (textContent, owner) => ({
    nodeType: 3,
    textContent,
    parentElement: owner,
  });
  const region = (content, excluded = false) => {
    const node = {
      nodeType: 1,
      getClientRects: () => (hidden ? [] : [{}]),
      closest: () => (excluded ? {} : null),
    };
    node.childNodes = [textNode(content, node)];
    if (excluded)
      Object.defineProperty(node, "childNodes", {
        get() {
          throw Error("Editor descendants must not be read");
        },
      });
    return node;
  };
  const main = {
    innerText: text + (editor ? "private unsent draft" : ""),
    childNodes: [
      region(text),
      ...(editor ? [region("private unsent draft", true)] : []),
    ],
    getClientRects: () => (hidden ? [] : [{}]),
    querySelectorAll: () => (editor ? [{}] : []),
  };
  const document = {
    title: "Observed title",
    readyState: "complete",
    scrollingElement: null,
    querySelectorAll: (css) =>
      css === "main"
        ? Array(mains).fill(main)
        : css === "main span" && empty
          ? [{ innerText: "No results for test", getClientRects: () => [{}] }]
          : [],
  };
  return runInNewContext(`(${readPosts.toString()})({})`, { document });
}

test("an unconfirmed post surface retains bounded observed context without claiming emptiness or success", () => {
  const value = read({ text: "Native error " + "x".repeat(1200) });
  assert.equal(value.needsStateCheck, true);
  assert.equal(value.renderedArticles, 0);
  assert.equal(value.postSurface.visibleMainCount, 1);
  assert.equal(value.postSurface.documentTitle, "Observed title");
  assert.equal(value.postSurface.readyState, "complete");
  assert.equal(value.postSurface.mainText.length, 640);
  assert.match(value.postSurface.mainText, /^Native error/);
  assert.deepEqual(Array.from(value.posts), []);
});
test("hidden and ambiguous main regions do not expose an arbitrary text region", () => {
  assert.equal(read({ hidden: true }).postSurface.mainText, undefined);
  assert.equal(read({ mains: 2 }).postSurface.mainText, undefined);
});
test("an input omits only its own content, preserving the surrounding failure message", () => {
  const value = read({ editor: true, text: "Observed page failure" });
  assert.equal(value.postSurface.mainText, "Observed page failure");
  assert.equal(value.postSurface.editorTextOmitted, true);
  assert.ok(!JSON.stringify(value).includes("private unsent draft"));
});
test("a confirmed empty result and a normal post add no failure context", () => {
  assert.equal(read({ empty: true }).postSurface, undefined);
  const f = nativePostFixture();
  const value = runInNewContext(`(${readPosts.toString()})({})`, f.context);
  assert.equal(value.postSurface, undefined);
  assert.equal(value.posts[0].id, f.id);
});
