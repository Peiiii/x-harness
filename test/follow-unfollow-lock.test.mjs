import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./fixtures.mjs";

for (const operation of ["followOne", "runGrowthRound"])
  for (const status of ["intent", "unknown", "verified", "other-target"])
    test(`${operation} preserves same-target unresolved unfollow: ${status}`, async (t) => {
      const f = fixture(t, { planned: [1, 0, 0], actionKinds: ["follow"] });
      f.edit((state) => {
        state.unfollows = [
          {
            id: "original-unfollow",
            handle: status === "other-target" ? "elsewhere" : "READER",
            status: status === "other-target" ? "unknown" : status,
          },
        ];
      });
      const before = structuredClone(f.read().unfollows);
      const blocked = ["intent", "unknown"].includes(status);
      const options =
        operation === "followOne"
          ? { taskId: "round-1", handle: "reader" }
          : operation === "followBatch"
            ? { taskId: "round-1", handles: ["reader"] }
            : { taskId: "round-1", maxActions: 1 };
      const result = await f.harness[operation](options);
      const state = f.read();
      assert.deepEqual(state.unfollows, before);
      if (blocked) {
        assert.equal(f.writes.length, 0, JSON.stringify(result));
        assert.equal(state.actions[0].status, "prepared");
        assert.equal(state.actions[0].intentAt, undefined);
        assert.deepEqual(state.attempts, []);
        assert.equal(state.items[0].unknown, 0);
        assert.match(
          JSON.stringify(result),
          /follow-target-unfollow-unresolved/,
        );
      } else {
        assert.equal(f.writes.length, 1, JSON.stringify(result));
        assert.equal(state.actions[0].status, "verified");
      }
    });

for (const status of ["intent", "unknown", "verified"])
  test(`followBatch locks only unresolved target and continues independent members: ${status}`, async (t) => {
    const f = fixture(t, { planned: [5, 0, 0], actionKinds: ["follow"] });
    const handles = ["reader", "peer1", "peer2", "peer3", "peer4"];
    f.edit((state) => {
      const base = structuredClone(state.actions[0]);
      for (const handle of handles.slice(1))
        state.actions.push({
          ...base,
          id: "follow-" + handle,
          handle,
          url: "https://x.com/" + handle,
          quality: { ...base.quality, handle },
        });
      state.unfollows = [{ id: "original-unfollow", handle: "READER", status }];
    });
    const result = await f.harness.followBatch({ taskId: "round-1", handles });
    const blocked = status !== "verified";
    assert.equal(f.writes.length, blocked ? 4 : 5, JSON.stringify(result));
    assert.equal(f.read().actions[0].status, blocked ? "prepared" : "verified");
    if (blocked) assert.equal(f.read().actions[0].intentAt, undefined);
    assert.equal(f.read().attempts.length, blocked ? 4 : 5);
    assert.equal(f.read().unfollows[0].status, status);
  });
