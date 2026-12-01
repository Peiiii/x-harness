import assert from "node:assert/strict";
import test from "node:test";
import { createXGrowthHarness } from "../dist/index.js";
import { fixture } from "./fixtures.mjs";

test("original submission recovery never uses the writer when an owned reader is provided", async (t) => {
  const f = fixture(t, { planned: [0, 1, 0], actionKinds: ["original"] });
  f.edit((state) => {
    state.actions[0].status = "unknown";
  });
  const calls = [];
  const tab = (id) => ({
    id,
    playwright: {
      evaluate: async () => {
        calls.push(id);
        throw Error("fixture browser wall");
      },
    },
    url: async () => {
      calls.push(id);
      throw Error("fixture browser wall");
    },
  });
  const api = createXGrowthHarness({
    tab: tab("writer"),
    publicationReadTab: async () => {
      calls.push("reader-claimed");
      return tab("reader");
    },
    ledgerPath: f.ledger,
    proofDirectory: f.dir,
  });
  await api.verifySubmission({
    taskId: "round-1",
    actionId: f.read().actions[0].id,
  });
  assert.equal(calls[0], "reader-claimed");
  assert.ok(!calls.includes("writer"));
  assert.equal(f.read().actions[0].status, "unknown");
});
