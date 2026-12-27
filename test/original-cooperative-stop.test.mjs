import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createBusinessHarness } from "../dist/diagnostics.js";
import { fixture, NOW } from "./fixtures.mjs";

for (const independent of [false, true, "parallel"]) {
  for (const phase of ["before", "baseline", "preparation", "activated"]) {
    test(`cooperative original stop at ${phase}, independent=${independent}`, async (t) => {
      const f = fixture(t, { planned: [0, 1, 0], actionKinds: ["original"] });
      const controller = new AbortController();
      let activated = 0;
      const find = f.platform.findSubmission;
      f.platform.findSubmission = async (a, context) => {
        const result = await find(a, context);
        if (phase === "baseline" && context?.phase === "baseline")
          controller.abort();
        return result;
      };
      const submit = f.platform.submitPost;
      f.platform.submitPost = async (a) => {
        if (phase === "preparation") {
          controller.abort();
          await a.beforeSubmit();
          assert.fail("aborted activation must be rejected");
        }
        const result = await submit(a);
        activated++;
        if (phase === "activated") controller.abort();
        return result;
      };
      if (phase === "before") controller.abort();
      const api = createBusinessHarness({
        store: f.store,
        platform: f.platform,
        clock: () => NOW,
        originalSignal: controller.signal,
        ...(independent === "parallel"
          ? {
              executor: {
                id: "publisher",
                tabId: "owned",
                scopeKinds: ["original"],
                evidenceRef: f.proof,
              },
            }
          : {}),
      });
      const result = await api.publishPost({
        taskId: "round-1",
        draftPath: f.draft,
        ...(independent === true
          ? {
              independentExecution: {
                tabId: "owned",
                evidenceRef: f.proof,
                scopeEvidenceRef: f.proof,
              },
            }
          : {}),
      });
      const state = (await f.store.load()).state,
        action = state.actions[0];
      if (phase === "activated") {
        assert.equal(activated, 1);
        assert.equal(action.status, "verified", JSON.stringify(result));
        assert.equal(state.attempts.length, 1);
        return;
      }
      assert.equal(activated, 0);
      assert.equal(f.writes.length, 0);
      assert.equal(action.status, "prepared", JSON.stringify(result));
      assert.equal(action.activatedAt, undefined);
      assert.equal(state.items.find((i) => i.kind === "original").unknown, 0);
      if (phase === "preparation") {
        assert.equal(state.attempts.length, 1);
        assert.equal(
          JSON.parse(readFileSync(action.preparationEvidence))
            .submissionStarted,
          false,
        );
      } else {
        assert.equal(action.intentAt, undefined);
        assert.equal(state.attempts.length, 0);
      }
    });
  }
}

for (const mode of ["shared", "independent", "parallel"]) {
  for (const phase of ["baseline", "preparation"])
    test(`wall-clock stop without a delivered timer: ${mode}/${phase}`, async (t) => {
      const f = fixture(t, { planned: [0, 1, 0], actionKinds: ["original"] });
      let at = NOW;
      const signal = new AbortController().signal,
        find = f.platform.findSubmission;
      f.platform.findSubmission = async (a, context) => {
        const value = await find(a, context);
        if (phase === "baseline" && context?.phase === "baseline")
          at = NOW + 1000;
        return value;
      };
      f.platform.submitPost = async (action) => {
        at = NOW + 1000;
        await action.beforeSubmit();
        assert.fail("deadline activation must be rejected");
      };
      const api = createBusinessHarness({
        store: f.store,
        platform: f.platform,
        clock: () => at,
        originalSignal: signal,
        originalDeadline: NOW + 1000,
        ...(mode === "parallel"
          ? {
              executor: {
                id: "publisher",
                tabId: "owned",
                scopeKinds: ["original"],
                evidenceRef: f.proof,
              },
            }
          : {}),
      });
      await api.publishPost({
        taskId: "round-1",
        draftPath: f.draft,
        ...(mode === "independent"
          ? {
              independentExecution: {
                tabId: "owned",
                evidenceRef: f.proof,
                scopeEvidenceRef: f.proof,
              },
            }
          : {}),
      });
      const state = (await f.store.load()).state;
      assert.equal(signal.aborted, false);
      assert.equal(state.actions[0].status, "prepared");
      assert.equal(f.writes.length, 0);
      assert.equal(state.items[1].unknown, 0);
      assert.equal(state.attempts.length, phase === "baseline" ? 0 : 1);
    });
}
test("invalid original deadlines cannot create a write harness", (t) => {
  const f = fixture(t, { planned: [0, 1, 0], actionKinds: ["original"] });
  for (const originalDeadline of [0, -1, 1.5, Infinity, NaN])
    assert.throws(
      () =>
        createBusinessHarness({
          store: f.store,
          platform: f.platform,
          originalDeadline,
        }),
      /invalid-original-deadline/,
    );
});
