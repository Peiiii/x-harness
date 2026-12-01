import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { readMediaEditor } from "../dist/readers-composer.js";
import { composerFixture } from "./composer-scope-fixture.mjs";

function fixture({ duplicate = false, english = false } = {}) {
  const f = composerFixture({ nested: true, duplicate });
  f.state.opened = true;
  const Node = f.inner.constructor;
  const field = new Node("textarea", {}, "Synthetic ALT");
  field.value = "Synthetic ALT";
  f.inner.children = [
    field,
    new Node("button", {}, english ? "Save" : "保存"),
    new Node(
      "div",
      { role: "tab" },
      english ? "Edit image description" : "编辑图片描述",
    ),
  ];
  for (const n of f.inner.children) n.parentElement = f.inner;
  return {
    f,
    read: () =>
      runInNewContext("(" + readMediaEditor.toString() + ")()", {
        document: f.document,
        location: {
          pathname: "/compose/post/media",
          href: "https://x.com/compose/post/media",
        },
      }),
  };
}
for (const english of [false, true])
  test(`media reader excludes background composer and its controls: english=${english}`, () => {
    const { read } = fixture({ english });
    const result = read();
    assert.equal(result.needsStateCheck, false);
    assert.equal(result.composerScope, "dialog");
    assert.equal(result.fields.length, 1);
    assert.equal(result.fields[0].value, "Synthetic ALT");
    assert.equal(result.controls.length, 2);
  });
test("independent media dialogs refuse ambiguous scope instead of borrowing background controls", () => {
  const { read } = fixture({ duplicate: true });
  const result = read();
  assert.equal(result.needsStateCheck, true);
  assert.deepEqual(Array.from(result.missing), ["media-scope-not-unique"]);
});
