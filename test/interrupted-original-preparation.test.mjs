import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { rmSync } from "node:fs";
import { join } from "node:path";
import {
  createBusinessHarness,
  createFileRoundStore,
} from "../dist/diagnostics.js";

test("a process killed during preparation retains its original intent and cannot replay the submission", async (t) => {
  const script = `
    import {fixture,NOW} from ${JSON.stringify(new URL("./fixtures.mjs", import.meta.url).href)};
    import {createBusinessHarness} from ${JSON.stringify(new URL("../dist/diagnostics.js", import.meta.url).href)};
    const f=fixture({after(){}},{planned:[0,1,0],actionKinds:['original']});
    const keepAlive=setInterval(()=>{},1000);
    f.platform.submitPost=async(action)=>{
      // Represents a renderer blocked while filling the editor. No activation guard entered.
      process.send({dir:f.dir,ledgerPath:f.store.path,actionId:action.id,now:NOW});
      await new Promise(()=>{});
    };
    await createBusinessHarness({platform:f.platform,store:f.store,clock:()=>NOW})
      .publishPost({taskId:'round-1',draftPath:f.draft});
    clearInterval(keepAlive);
  `;
  const child = spawn(process.execPath, ["--input-type=module", "-e", script], {
    stdio: ["ignore", "ignore", "ignore", "ipc"],
  });
  t.after(() => child.kill("SIGKILL"));
  const [message] = await once(child, "message", {
    signal: AbortSignal.timeout(20000),
  });
  t.after(() => rmSync(message.dir, { recursive: true, force: true }));
  const closed = once(child, "close");
  child.kill("SIGKILL");
  const [, signal] = await closed;
  assert.equal(signal, "SIGKILL");
  const store = createFileRoundStore({
    ledgerPath: message.ledgerPath,
    proofDirectory: join(message.dir, "proofs"),
  });
  const before = (await store.load()).state;
  const original = before.actions.find((a) => a.id === message.actionId);
  assert.equal(original.status, "intent");
  assert.ok(original.intentAt);
  assert.equal(original.activatedAt, undefined);
  assert.equal(before.attempts.length, 1);
  let writes = 0,
    reads = 0;
  const api = createBusinessHarness({
    store,
    clock: () => message.now,
    platform: {
      preflight: () => ({ covered: true, missing: [] }),
      captureProof: (x) => x,
      findSubmission: async () => {
        reads++;
        return {
          verified: false,
          missing: ["unique-public-submission-unconfirmed"],
        };
      },
      submitPost: async () => {
        writes++;
        throw Error("must never replay");
      },
    },
  });
  await api.verifySubmission({ taskId: "round-1", actionId: original.id });
  const after = (await store.load()).state;
  const action = after.actions.find((a) => a.id === original.id);
  assert.equal(writes, 0);
  assert.equal(reads, 1);
  assert.equal(action.intentAt, original.intentAt);
  assert.equal(action.activatedAt, undefined);
  assert.equal(action.publicId, undefined);
  assert.equal(action.status, "unknown");
  assert.deepEqual(after.attempts, before.attempts);
});
