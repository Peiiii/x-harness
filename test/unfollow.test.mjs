import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createXGrowthHarness } from "../dist/index.js";
import { createBusinessHarness, createXPlatform } from "../dist/diagnostics.js";
import { fixture, NOW } from "./fixtures.mjs";

const age = 72 * 3600000;
function setup(t, options = {}) {
  const f = fixture(t);
  const priorAt = new Date(NOW - age - 6 * 3600000).toISOString();
  const view = {
    page: "https://x.com/reader",
    url: "https://x.com/reader",
    handle: "reader",
    accountHandle: "Pei",
    accountURL: "https://x.com/Pei",
    relationship: "following",
    inboundRelationship: "not-following-you",
    fresh: true,
    verified: true,
    needsStateCheck: false,
    blue: true,
    alerts: [],
    observedAt: priorAt,
    following: { value: 100, text: "100 Following", precision: "exact" },
    followers: { value: 150, text: "150 Followers", precision: "exact" },
    relationshipControls: ["正在关注 @reader"],
  };
  const historicalProof = join(f.dir, "historical-proof.json"),
    historyLedger = join(f.dir, "history.md");
  const proof = { capturedAt: priorAt, observation: { ...view } };
  const history = {
    batchId: "old-day",
    accountHandle: "Pei",
    actions: [
      {
        id: "original-follow",
        kind: "follow",
        status: "verified",
        handle: "reader",
        accountHandle: "Pei",
        resultEvidence: historicalProof,
      },
    ],
  };
  const saveHistory = () => {
    writeFileSync(historicalProof, JSON.stringify(proof));
    writeFileSync(
      historyLedger,
      "```x-round-state\n" + JSON.stringify(history) + "\n```\n",
    );
  };
  saveHistory();
  const args = {
    taskId: "round-1",
    actionId: "unfollow-original",
    target: { handle: "reader", url: view.url, evidenceRef: f.proof },
    history: { ledgerPath: historyLedger, actionId: "original-follow" },
    authorization: { userAuthorized: true, evidenceRef: f.proof },
    policy: {
      minimumFollowingAgeMs: age,
      preserveFollowerRatioAtLeast: 2,
      requireBlue: true,
    },
  };
  let reads = 0,
    clicks = 0,
    reloads = 0,
    firstClicks = 0,
    confirms = 0,
    changed = false,
    intentAtClick;
  const host = {
    id: "owned-tab",
    url: async () => view.page,
    goto: async () => {},
    reload: async () => {
      reloads++;
      if (changed && !options.revert) {
        view.relationship = "not-following";
        view.relationshipControls = ["关注 @reader"];
      }
    },
    playwright: {
      evaluate: async (fn) => (
        ++reads,
        fn.name === "readUnfollowConfirmation"
          ? { confirmed: options.confirmed !== false }
          : { ...view, observedAt: new Date(NOW).toISOString() }
      ),
      waitForLoadState: async () => {},
      waitForURL: async () => {},
      getByRole: (role) => ({
        count: async () => (role === "dialog" ? 0 : 1),
        waitFor: async () => {},
        click: async () => {
          clicks++;
          firstClicks++;
          intentAtClick = (await f.store.load()).state.unfollows?.[0];
          if (options.beforeConfirmRefusal)
            await f.store.transaction(({ state }) => {
              state.accountAlert = "synthetic-platform-refusal";
              return state;
            });
          if (options.failClick) throw Error("synthetic-click-interruption");
        },
        fill: async () => {},
      }),
      locator: (selector) => ({
        count: async () => (selector.includes('[role="dialog"]') ? 0 : 1),
        waitFor: async () => {},
        isVisible: async () => true,
        click: async () => {
          clicks++;
          confirms++;
          changed = true;
        },
      }),
    },
  };
  const executor = {
    id: "original-actor",
    scopeKinds: ["follow"],
    evidenceRef: f.proof,
  };
  const api = createXGrowthHarness({
    tab: host,
    ledgerPath: f.ledger,
    proofDirectory: join(f.dir, "proofs"),
    clock: () => NOW,
    executor,
  });
  return {
    ...f,
    api,
    host,
    args,
    view,
    history,
    proof,
    saveHistory,
    executor,
    counters: () => ({
      reads,
      clicks,
      reloads,
      firstClicks,
      confirms,
      intentAtClick,
    }),
  };
}

test("root unfollow uses original historical ledger, atomic intent, one activation/confirmation and reload persistence; old counts unchanged", async (t) => {
  const f = setup(t),
    before = (await f.store.load()).state;
  const r = await f.api.unfollowOne(f.args);
  assert.equal(r.status, "verified", JSON.stringify(r));
  assert.equal(r.submissionStarted, true);
  const c = f.counters();
  assert.equal(c.firstClicks, 1);
  assert.equal(c.confirms, 1);
  assert.equal(c.reloads, 1);
  assert.equal(c.intentAtClick.status, "intent");
  const after = (await f.store.load()).state;
  for (const key of ["actions", "items", "attempts"])
    assert.deepEqual(after[key], before[key]);
  assert.equal(after.unfollows.length, 1);
  assert.equal(
    after.unfollows[0].history.evidenceRef,
    f.history.actions[0].resultEvidence,
  );
  assert.ok(readFileSync(r.evidenceRef, "utf8").includes('"refreshed": true'));
  const repeat = await f.api.verifyUnfollow({
    taskId: f.args.taskId,
    actionId: f.args.actionId,
  });
  assert.equal(repeat.status, "verified");
  assert.equal(f.counters().clicks, 2);
});

for (const mode of [
  "incoming",
  "unknown-incoming",
  "blue",
  "rounded",
  "missing",
  "preserve",
  "identity",
  "account",
  "alert",
  "partial",
  "duplicate-target",
  "wrong-task",
  "scope",
  "blocked",
  "same-tab",
]) {
  test(`root unfollow refuses ${mode} without new intent or activation`, async (t) => {
    const f = setup(t);
    if (mode === "incoming") f.view.inboundRelationship = "follows-you";
    if (mode === "unknown-incoming") f.view.inboundRelationship = "unknown";
    if (mode === "blue") f.view.blue = null;
    if (mode === "rounded") f.view.followers.precision = "rounded";
    if (mode === "missing") delete f.view.followers;
    if (mode === "preserve") f.view.followers.value = 200;
    if (mode === "identity") f.view.handle = "other";
    if (mode === "account") f.view.accountHandle = "other";
    if (mode === "alert") f.view.alerts = ["real-refusal"];
    if (mode === "partial") f.view.needsStateCheck = true;
    if (mode === "wrong-task") f.args.taskId = "other";
    if (mode === "scope") f.executor.scopeKinds = ["reply"];
    if (["blocked", "same-tab", "duplicate-target"].includes(mode))
      await f.store.transaction(({ state }) => {
        if (mode === "blocked") state.items[0].actionable = false;
        if (mode === "same-tab")
          state.executions = {
            other: {
              tabId: "owned-tab",
              activity: "round",
              actionId: "pending-original",
            },
          };
        if (mode === "duplicate-target")
          state.unfollows = [
            {
              id: "pending-old",
              handle: "reader",
              status: "unknown",
              intentAt: new Date(NOW).toISOString(),
            },
          ];
        return state;
      });
    const api =
      mode === "scope"
        ? createXGrowthHarness({
            tab: f.host,
            ledgerPath: f.ledger,
            proofDirectory: f.dir,
            clock: () => NOW,
            executor: f.executor,
          })
        : f.api;
    const r = await api.unfollowOne(f.args);
    assert.equal(r.status, "needsDecision", JSON.stringify(r));
    assert.equal(f.counters().clicks, 0);
    const records = (await f.store.load()).state.unfollows ?? [];
    assert.equal(records.filter((x) => x.id === f.args.actionId).length, 0);
  });
}

for (const mode of [
  "young",
  "capture-newer",
  "observation-newer",
  "missing-time",
  "wrong-ledger-actor",
  "wrong-proof-actor",
  "wrong-target",
  "unverified",
  "not-following",
  "no-proof",
  "copied-time",
]) {
  test(`historical admission refuses ${mode}`, async (t) => {
    const f = setup(t),
      recent = new Date(NOW - 1000).toISOString();
    if (mode === "young")
      f.proof.capturedAt = f.proof.observation.observedAt = recent;
    if (mode === "capture-newer") f.proof.capturedAt = recent;
    if (mode === "observation-newer") f.proof.observation.observedAt = recent;
    if (mode === "missing-time") delete f.proof.observation.observedAt;
    if (mode === "wrong-ledger-actor") f.history.accountHandle = "Other";
    if (mode === "wrong-proof-actor")
      f.proof.observation.accountHandle = "Other";
    if (mode === "wrong-target") f.proof.observation.handle = "Other";
    if (mode === "unverified") f.history.actions[0].status = "unknown";
    if (mode === "not-following")
      f.proof.observation.relationship = "not-following";
    if (mode === "no-proof") delete f.history.actions[0].resultEvidence;
    if (mode === "copied-time") {
      f.args.history = { followedAt: "2000-01-01T00:00:00Z" };
    }
    f.saveHistory();
    const r = await f.api.unfollowOne(f.args);
    assert.equal(r.status, "needsDecision", JSON.stringify(r));
    assert.equal(f.counters().clicks, 0);
    assert.equal((await f.store.load()).state.unfollows, undefined);
  });
}

test("unknown original action is verified after restart without replay, replacement IDs stay refused", async (t) => {
  const f = setup(t, { confirmed: false });
  const r = await f.api.unfollowOne(f.args);
  assert.equal(r.status, "unknown");
  assert.equal(r.submissionStarted, true);
  const old = structuredClone((await f.store.load()).state.actions);
  f.view.relationship = "not-following";
  const x = createXGrowthHarness({
    tab: f.host,
    ledgerPath: f.ledger,
    proofDirectory: f.dir,
    clock: () => NOW,
    executor: f.executor,
  });
  const recovered = await x.verifyUnfollow({
    taskId: f.args.taskId,
    actionId: f.args.actionId,
  });
  assert.equal(recovered.status, "verified", JSON.stringify(recovered));
  assert.equal(f.counters().clicks, 1);
  assert.deepEqual((await f.store.load()).state.actions, old);
  f.view.relationship = "following";
  const replacement = await x.unfollowOne({
    ...f.args,
    actionId: "replacement-id",
  });
  assert.equal(replacement.status, "needsDecision");
  assert.equal(f.counters().clicks, 1);
});

test("ephemeral unfollow that reverts after reload is unknown", async (t) => {
  const f = setup(t, { revert: true });
  const r = await f.api.unfollowOne(f.args);
  assert.equal(r.status, "unknown");
  assert.equal(f.counters().reloads, 1);
});

test("post-intent interruption remains unknown and same-ID calls only verify", async (t) => {
  const f = setup(t, { failClick: true });
  assert.equal((await f.api.unfollowOne(f.args)).status, "unknown");
  assert.equal((await f.api.unfollowOne(f.args)).status, "unknown");
  assert.equal(f.counters().clicks, 1);
});

test("native-only capability refuses inertly", async (t) => {
  const f = setup(t);
  const x = createXGrowthHarness({
    app: {},
    ledgerPath: f.ledger,
    proofDirectory: f.dir,
    clock: () => NOW,
  });
  const r = await x.unfollowOne(f.args);
  assert.equal(r.status, "needsCapability");
  assert.equal(r.submissionStarted, false);
});

test("night window is closed without original actor permit, matching permit allows 06:00", async (t) => {
  const f = setup(t);
  const now = Date.parse("2026-10-11T06:00:00+08:00");
  const x = createXGrowthHarness({
    tab: f.host,
    ledgerPath: f.ledger,
    proofDirectory: f.dir,
    clock: () => now,
    executor: f.executor,
  });
  assert.equal((await x.unfollowOne(f.args)).status, "waiting");
  await f.store.transaction(({ state }) => {
    state.executions = {
      "original-actor": {
        ...f.executor,
        tabId: "owned-tab",
        windowAuthorization: {
          kind: "follow",
          executorId: "original-actor",
          userAuthorized: true,
          startsAt: new Date(now - 1000).toISOString(),
          expiresAt: new Date(now + 60000).toISOString(),
          evidenceRef: f.args.authorization.evidenceRef,
        },
      },
    };
    return state;
  });
  const permitted = await x.unfollowOne(f.args);
  assert.equal(
    permitted.status,
    "verified",
    JSON.stringify(permitted) +
      JSON.stringify((await f.store.load()).state.executions),
  );
});

test("fresh pre-intent read changes are re-evaluated", async (t) => {
  const f = setup(t);
  let reads = 0;
  const browser = {
    capabilities: () => [],
    observe: async () => ({
      ...f.view,
      inboundRelationship: ++reads >= 2 ? "follows-you" : "not-following-you",
    }),
    act: async () => {
      throw Error("must-not-activate");
    },
  };
  const api = createBusinessHarness({
    platform: createXPlatform(browser, { clock: () => NOW }),
    store: f.store,
    executor: { ...f.executor, tabId: "owned-tab" },
    clock: () => NOW,
  });
  const r = await api.unfollowOne(f.args);
  assert.equal(r.status, "needsDecision");
  assert.equal((await f.store.load()).state.unfollows, undefined);
});

for (const mode of ["live-owner", "dead-owner"]) {
  test(`original intent recovery preserves page ownership: ${mode}`, async (t) => {
    const f = setup(t);
    await f.store.transaction(({ state }) => {
      state.unfollows = [
        {
          id: f.args.actionId,
          handle: "reader",
          status: "intent",
          accountHandle: "Pei",
          executorId: "original-actor",
          intentAt: new Date(NOW).toISOString(),
          options: f.args,
        },
      ];
      state.executions = {
        "original-actor": {
          ...f.executor,
          tabId: "owned-tab",
          activity: "unfollowOne",
          actionId: f.args.actionId,
          unfollowToken: "original-reservation",
          pid: mode === "live-owner" ? process.pid : 99999999,
        },
      };
      return state;
    });
    f.view.relationship = "not-following";
    const r = await f.api.verifyUnfollow({
      taskId: f.args.taskId,
      actionId: f.args.actionId,
    });
    assert.equal(
      r.status,
      mode === "live-owner" ? "unknown" : "verified",
      JSON.stringify(r),
    );
    assert.equal(f.counters().clicks, 0);
    if (mode === "live-owner") {
      assert.equal(f.counters().reloads, 0);
      assert.equal(
        (await f.store.load()).state.executions["original-actor"].unfollowToken,
        "original-reservation",
      );
    }
  });
}

test("same ID cannot claim a different target's previous verified result", async (t) => {
  const f = setup(t);
  assert.equal((await f.api.unfollowOne(f.args)).status, "verified");
  const r = await f.api.unfollowOne({
    ...f.args,
    target: { ...f.args.target, handle: "other", url: "https://x.com/other" },
  });
  assert.equal(r.status, "needsDecision");
  assert.equal(r.reason, "unfollow-action-conflict");
  assert.equal(f.counters().clicks, 2);
});

test("readPerson decision retains the independent incoming relationship fact", async (t) => {
  const f = setup(t);
  const r = await f.api.readPerson({ target: f.args.target, mode: "decision" });
  assert.equal(r.person.relationship, "following");
  assert.equal(r.person.inboundRelationship, "not-following-you");
});

test("relative historical ledger/proof references use the original referenceRoot", async (t) => {
  const f = setup(t);
  f.history.actions[0].resultEvidence = "historical-proof.json";
  f.saveHistory();
  const args = structuredClone(f.args);
  args.history.ledgerPath = "history.md";
  args.target.evidenceRef = args.authorization.evidenceRef = "review.json";
  const api = createXGrowthHarness({
    tab: f.host,
    ledgerPath: f.ledger,
    proofDirectory: f.dir,
    referenceRoot: f.dir,
    clock: () => NOW,
    executor: { ...f.executor, evidenceRef: "review.json" },
  });
  const r = await api.unfollowOne(args);
  assert.equal(r.status, "verified", JSON.stringify(r));
});

test("a fresh account refusal before confirmation preserves intent and prevents final activation", async (t) => {
  const f = setup(t, { beforeConfirmRefusal: true });
  const r = await f.api.unfollowOne(f.args);
  assert.equal(r.status, "unknown");
  assert.equal(r.reason, "unfollow-account-refusal");
  assert.equal(f.counters().firstClicks, 1);
  assert.equal(f.counters().confirms, 0);
  assert.equal((await f.store.load()).state.unfollows[0].status, "unknown");
});

for (const mode of [
  "own-backoff",
  "foreign-backoff",
  "future-resume",
  "malformed-backoff",
  "expired-recovery",
  "own-restriction",
  "account-restriction",
]) {
  test(`unfollow preserves the stricter original follow refusal even when actionable is true: ${mode}`, async (t) => {
    const f = setup(t);
    await f.store.transaction(({ state }) => {
      const who = mode === "foreign-backoff" ? "foreign" : "original-actor";
      state.executions = {
        [who]: {
          ...f.executor,
          tabId: who === "foreign" ? "other-tab" : "owned-tab",
        },
      };
      if (
        [
          "own-backoff",
          "foreign-backoff",
          "malformed-backoff",
          "expired-recovery",
        ].includes(mode)
      )
        state.executions[who].followBackoff = {
          reason: "synthetic-refusal",
          nextEligibleCheckAt:
            mode === "malformed-backoff"
              ? "unknown"
              : new Date(
                  NOW + (mode === "expired-recovery" ? -1 : 60000),
                ).toISOString(),
          evidenceRef: f.args.authorization.evidenceRef,
        };
      if (mode === "expired-recovery") {
        state.actions[0].status = "unknown";
        state.executions[who].currentRecovery = {
          firstRecoveryFailed: true,
          writeResumeRequiresNewActualEvidence: true,
          originalUnknownActionId: state.actions[0].id,
          evidenceRef: f.args.authorization.evidenceRef,
        };
      }
      if (mode === "future-resume")
        state.items[0].resumeAt = new Date(NOW + 60000).toISOString();
      if (mode.includes("restriction"))
        state.items[0].executionRestriction = {
          scope: mode === "own-restriction" ? "executor" : "account",
          executorId: "original-actor",
          reason: "synthetic-refusal",
          evidenceRef: f.args.authorization.evidenceRef,
        };
      state.items[0].actionable = true;
      return state;
    });
    const before = (await f.store.load()).state;
    const r = await f.api.unfollowOne(f.args);
    assert.ok(
      ["waiting", "needsDecision"].includes(r.status),
      JSON.stringify(r),
    );
    assert.equal(f.counters().clicks, 0);
    assert.equal(f.counters().reloads, 0);
    const after = (await f.store.load()).state;
    assert.equal(after.unfollows, undefined);
    assert.deepEqual(after.actions, before.actions);
    assert.deepEqual(after.executions, before.executions);
  });
}

for (const mode of ["same-target", "other-target"]) {
  test(`an original unknown follow locks only its own target before a new unfollow: ${mode}`, async (t) => {
    const f = setup(t);
    await f.store.transaction(({ state }) => {
      state.actions.push({
        id: "original-pending-follow",
        kind: "follow",
        status: "unknown",
        handle: mode === "same-target" ? "READER" : "unrelated_peer",
      });
      return state;
    });
    const old = structuredClone((await f.store.load()).state.actions);
    const r = await f.api.unfollowOne(f.args);
    assert.equal(
      r.status,
      mode === "same-target" ? "needsDecision" : "verified",
      JSON.stringify(r),
    );
    assert.deepEqual((await f.store.load()).state.actions, old);
    if (mode === "same-target") {
      assert.equal(r.reason, "unfollow-target-follow-unresolved");
      assert.equal(f.counters().clicks, 0);
      assert.equal((await f.store.load()).state.unfollows, undefined);
    }
  });
}

test("verified unfollow entries return their original proof without another read, reload or activation", async (t) => {
  const f = setup(t);
  const first = await f.api.unfollowOne(f.args);
  assert.equal(first.status, "verified");
  const before = f.counters();
  const repeated = await f.api.unfollowOne(f.args);
  const receipt = await f.api.verifyUnfollow({
    taskId: f.args.taskId,
    actionId: f.args.actionId,
  });
  assert.equal(repeated.evidenceRef, first.evidenceRef);
  assert.equal(receipt.evidenceRef, first.evidenceRef);
  assert.equal(receipt.status, "verified");
  assert.deepEqual(f.counters(), before);
  assert.ok(before.reads > 0);
});

for (const mode of ["same-target-recent", "other-target-recent"]) {
  test(`old historical proof cannot hide a recent verified refollow: ${mode}`, async (t) => {
    const f = setup(t),
      old = new Date(NOW - 5 * 86400000).toISOString(),
      recent = new Date(NOW - 86400000).toISOString();
    f.proof.capturedAt = f.proof.observation.observedAt = old;
    f.saveHistory();
    const proof = await f.store.recordProof({
      capturedAt: recent,
      observation: {
        ...f.proof.observation,
        handle: mode === "same-target-recent" ? "reader" : "unrelated_peer",
        observedAt: recent,
      },
    });
    await f.store.transaction(({ state }) => {
      state.actions.push({
        id: "recent-verified-follow",
        kind: "follow",
        status: "verified",
        handle: mode === "same-target-recent" ? "READER" : "unrelated_peer",
        accountHandle: "Pei",
        intentAt: recent,
        resultEvidence: proof,
      });
      return state;
    });
    const before = (await f.store.load()).state.actions;
    const r = await f.api.unfollowOne(f.args);
    assert.equal(
      r.status,
      mode === "same-target-recent" ? "needsDecision" : "verified",
      JSON.stringify(r),
    );
    assert.deepEqual((await f.store.load()).state.actions, before);
    if (mode === "same-target-recent") {
      assert.equal(r.reason, "unfollow-target-follow-too-recent");
      assert.equal(f.counters().clicks, 0);
      assert.equal((await f.store.load()).state.unfollows, undefined);
    }
  });
}
