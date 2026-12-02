import test from "node:test";
import assert from "node:assert/strict";
import { samePublishedText } from "../dist/platform-rules.js";
test("published HTTPS expansion of a bare domain preserves the reviewed whole body", () => {
  assert.equal(
    samePublishedText(
      "项目（https://example.test/），已经发布。",
      "项目（example.test），已经发布。",
    ),
    true,
  );
  assert.equal(
    samePublishedText(
      "Read https://example.test/path?q=1 now",
      "Read example.test/path?q=1 now",
    ),
    true,
  );
});
test("root slash display normalization works before closing punctuation", () => {
  assert.equal(
    samePublishedText(
      "Read (https://example.test/).",
      "Read (https://example.test).",
    ),
    true,
  );
});
test("URL rendering normalization preserves target, scheme, path, query and all other text", () => {
  for (const [actual, reviewed] of [
    ["https://other.test", "example.test"],
    ["http://example.test", "example.test"],
    ["https://example.test/A", "example.test/a"],
    ["https://example.test/?q=2", "example.test/?q=1"],
    ["Email user@https://example.test", "Email user@example.test"],
    ["Changed https://example.test", "Read example.test"],
  ])
    assert.equal(samePublishedText(actual, reviewed), false);
});
