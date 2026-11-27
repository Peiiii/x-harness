import test from "node:test";
import assert from "node:assert/strict";
const { DOMEditing } = await import(
  process.env.X_EDITING_TEST_MODULE || "../dist/browser-dom-editing.js"
);
for (const operation of ["submitPost", "submitReply"]) {
  for (const text of [
    "Literal (args) {a: 1} [x] $5 + * ? \\ end",
    "A  B\nsecond line",
    "long ".repeat(100),
  ]) {
    test(`${operation} retains literal bounded editor anchor: ${text.slice(0, 25)}`, async () => {
      let filter,
        checks = 0,
        activations = 0;
      const submit = {
        press: async () => {
          activations++;
        },
      };
      const editor = {
        filter(value) {
          filter = value;
          return editor;
        },
      };
      const editing = new DOMEditing({
        tab: {},
        session: {
          current: {
            query: { view: "composer" },
            result: {
              editorText: text,
              editors: [{ label: "Draft" }],
              buttons: [
                { label: operation === "submitPost" ? "Post" : "Reply" },
              ],
            },
          },
        },
        locator: (role) => (role === "textbox" ? editor : submit),
        unique: async (value) => {
          checks++;
          if (value === editor) {
            assert.equal(typeof filter.hasText, "string");
            assert.equal(
              filter.hasText,
              text.trim().split(/\r?\n/)[0].slice(0, 64),
            );
          }
          return value;
        },
      });
      const prepared = await editing[operation]({
        operation,
        activation: "keyboard",
      });
      assert.equal(prepared.submittedEditor, editor);
      assert.equal(checks, 2);
      assert.equal(activations, 0);
    });
  }
}
