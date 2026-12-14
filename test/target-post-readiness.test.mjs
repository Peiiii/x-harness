import test from "node:test";
import assert from "node:assert/strict";
import { PlatformObservation } from "../dist/platform-observation.js";

const page = "https://x.com/source/status/123";
const target = { id: "123", author: "source", body: "Observed original" };
async function read(mode) {
  const actions = [];
  let reads = 0;
  const observation = new PlatformObservation({
    clock: () => 1,
    browser: {
      observe: async () => {
        reads++;
        return {
          page:
            mode === "route-change" && reads > 2 ? "https://x.com/home" : page,
          accountHandle:
            mode === "actor-change" && reads > 2 ? "other" : "writer",
          needsStateCheck: false,
          loading: false,
          alerts: mode === "refusal" ? ["access-refused"] : [],
          posts:
            mode === "late" && reads >= 4
              ? [target]
              : [{ id: "999", body: "Another card" }],
        };
      },
      act: async (command) => {
        actions.push(command);
      },
    },
  });
  const value = await observation.open(
    { url: page, evidenceRef: "original-proof" },
    { view: "posts", targetId: "123" },
  );
  return { value, actions, reads };
}

test("an unrelated ready card does not stand in for the exact target", async () => {
  const r = await read("late");
  assert.equal(r.value.posts[0].id, "123");
  assert.ok(r.actions.length > 0);
  assert.ok(
    r.actions.every(
      (a) => a.operation === "waitForPosts" && a.targetId === "123",
    ),
  );
});
test("a target that never appears stays unconfirmed after bounded DOM waits", async () => {
  const r = await read("missing");
  assert.equal(r.value.needsStateCheck, true);
  assert.ok(r.value.missing.includes("target-post-unobserved"));
  assert.equal(r.actions.length, 4);
});
test("a refusal does not trigger any extra waits or navigation", async () => {
  const r = await read("refusal");
  assert.equal(r.actions.length, 0);
  assert.deepEqual(r.value.alerts, ["access-refused"]);
});
for (const mode of ["route-change", "actor-change"])
  test(`${mode} ends target waiting without switching pages`, async () => {
    const r = await read(mode);
    assert.equal(r.value.needsStateCheck, true);
    assert.equal(r.actions.length, 1);
    assert.equal(r.actions[0].operation, "waitForPosts");
  });
