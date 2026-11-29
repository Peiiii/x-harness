import { stableReason } from "./results.js";
import { randomUUID } from "node:crypto";
import type { BusinessDependencies } from "./business-dependencies.js";
import type { BoundaryRecord } from "./boundary.js";
import type { UnfollowOptions, UnfollowResult } from "./unfollow-types.js";
import { UnfollowAdmission } from "./unfollow-admission.js";
import { executionHoldsPage } from "./executor-actionability.js";
import { sameHandle } from "./platform-rules.js";

/** Separate reaction lifecycle: never credits or rewrites growth actions. */
export class GuardedUnfollow {
  private admission: UnfollowAdmission;
  private clock: () => number;
  private busy = false;
  constructor(private deps: BusinessDependencies) {
    this.admission = new UnfollowAdmission(deps);
    this.clock = deps.clock ?? Date.now;
  }
  private result(
    args: { taskId: string; actionId: string },
    status: UnfollowResult["status"],
    reason?: string,
    entry?: BoundaryRecord,
  ): UnfollowResult {
    return {
      taskId: args.taskId,
      actionId: args.actionId,
      status,
      submissionStarted: Boolean(entry?.intentAt),
      ...(entry?.handle ? { handle: entry.handle } : {}),
      ...(entry?.evidenceRef ? { evidenceRef: entry.evidenceRef } : {}),
      ...(reason ? { reason } : {}),
    };
  }
  private async claim(
    args: { taskId: string; actionId: string },
    verifyOnly: boolean,
  ) {
    const { store, executor } = this.deps;
    const token = randomUUID();
    await store.transaction(({ state }) => {
      if (state.batchId !== args.taskId)
        throw Error("unfollow-original-task-required");
      const denied = this.admission.permission(state, this.clock());
      if (denied) throw Error(denied);
      state.executions ??= {};
      for (const [id, other] of Object.entries<BoundaryRecord>(
        state.executions,
      )) {
        if (
          (id === executor!.id || other.tabId === executor!.tabId) &&
          executionHoldsPage(other)
        ) {
          if (
            verifyOnly &&
            id === executor!.id &&
            other.activity === "unfollowOne" &&
            other.actionId === args.actionId &&
            !store.ownerAlive(other.pid)
          )
            continue;
          throw Error("same-tab-or-executor-claimed");
        }
      }
      state.executions[executor!.id] = {
        ...state.executions[executor!.id],
        ...executor,
        activity: "unfollowOne",
        actionId: args.actionId,
        unfollowToken: token,
        runtimeId: token,
        pid: store.processId,
      };
      return state;
    });
    return token;
  }
  private async release(token: string) {
    await this.deps.store.transaction(({ state }) => {
      const execution = state.executions?.[this.deps.executor!.id];
      if (execution?.unfollowToken === token) {
        delete execution.unfollowToken;
        delete execution.actionId;
        delete execution.activity;
      }
      return state;
    });
  }
  private async settle(
    args: { taskId: string; actionId: string },
    view: BoundaryRecord,
    account: string,
  ) {
    const ok =
      this.admission.observation(view, account, view.handle) &&
      view.relationship === "not-following" &&
      ["follows-you", "not-following-you"].includes(view.inboundRelationship) &&
      view.refreshed === true;
    const evidenceRef = await this.deps.store.recordProof({
      operation: "verifyUnfollow",
      taskId: args.taskId,
      actionId: args.actionId,
      capturedAt: new Date(this.clock()).toISOString(),
      observation: view,
      verified: ok,
    });
    let entry: BoundaryRecord | undefined;
    await this.deps.store.transaction(({ state }) => {
      entry = state.unfollows?.find(
        (a: BoundaryRecord) => a.id === args.actionId,
      );
      if (
        state.batchId !== args.taskId ||
        !entry ||
        !entry.intentAt ||
        !sameHandle(entry.accountHandle, account) ||
        !sameHandle(view.handle, entry.handle)
      )
        throw Error("unfollow-original-intent-conflict");
      // Settled success is monotonic; later observations cannot create another activation.
      if (entry.status !== "verified")
        Object.assign(entry, {
          status: ok ? "verified" : "unknown",
          evidenceRef,
        });
      return state;
    });
    return this.result(
      args,
      entry!.status,
      ok ? undefined : "unfollow-persistent-state-unconfirmed",
      entry,
    );
  }
  public async verify(args: {
    taskId: string;
    actionId: string;
  }): Promise<UnfollowResult> {
    return this.execute(args);
  }
  public async run(args: UnfollowOptions): Promise<UnfollowResult> {
    const options = structuredClone(args);
    return this.execute(
      { taskId: options.taskId, actionId: options.actionId },
      options,
    );
  }
  private async execute(
    ids: { taskId: string; actionId: string },
    args?: UnfollowOptions,
  ): Promise<UnfollowResult> {
    if (this.busy)
      return this.result(ids, "needsDecision", "same-tab-operation-running");
    this.busy = true;
    let intentCommitted = false;
    let token: string | undefined, entry: BoundaryRecord | undefined;
    try {
      const { state } = await this.deps.store.load();
      entry = state.unfollows?.find(
        (a: BoundaryRecord) => a.id === ids.actionId,
      );
      if (
        args &&
        entry &&
        (!sameHandle(entry.handle, args.target?.handle) ||
          JSON.stringify(entry.options) !== JSON.stringify(args))
      )
        throw Error("unfollow-action-conflict");
      if (!args && !entry) throw Error("unfollow-original-intent-required");
      if (entry?.status === "verified") {
        if (
          ids.taskId !== state.batchId ||
          !sameHandle(entry.accountHandle, state.accountHandle) ||
          entry.executorId !== this.deps.executor?.id
        )
          throw Error("unfollow-original-actor-conflict");
        if (!this.deps.store.evidenceExists(entry.evidenceRef))
          return this.result(
            ids,
            "needsDecision",
            "unfollow-verified-proof-required",
            entry,
          );
        return this.result(ids, "verified", undefined, entry);
      }

      const caps = this.deps.platform.preflight({ operation: "unfollowOne" });
      if (
        !caps.covered ||
        typeof this.deps.platform.unfollowOne !== "function" ||
        typeof this.deps.platform.verifyUnfollow !== "function"
      )
        return this.result(
          ids,
          "needsCapability",
          "unfollow-capability-required",
          entry,
        );
      const permission = this.admission.permission(state, this.clock());
      if (permission) throw Error(permission);
      const history = !entry
        ? this.admission.validate(args!, state, this.clock())
        : undefined;
      token = await this.claim(ids, Boolean(entry));
      const account = state.accountHandle;
      if (entry) {
        if (
          !sameHandle(entry.accountHandle, account) ||
          entry.executorId !== this.deps.executor!.id
        )
          throw Error("unfollow-original-actor-conflict");
        const view = await this.deps.platform.verifyUnfollow({
          ...entry.options.target,
          accountHandle: account,
        });
        return await this.settle(ids, view, account);
      }
      const before = await this.deps.platform.readPerson(args!.target);
      if (!this.admission.observation(before, account, args!.target.handle))
        throw Error("unfollow-fresh-identity-unconfirmed");
      const denied = this.admission.eligible(before, args!);
      if (denied) throw Error(denied);
      const beforeRef = await this.deps.store.recordProof({
        operation: "unfollow-admission",
        capturedAt: new Date(this.clock()).toISOString(),
        observation: before,
        history,
      });
      const observation = await this.deps.platform.unfollowOne({
        ...args!.target,
        accountHandle: account,
        beforeConfirm: async () => {
          const latest = (await this.deps.store.load()).state;
          const reason =
            this.admission.permission(latest, this.clock()) ??
            this.admission.targetRefusal(
              latest,
              args!.target.handle,
              args!.policy.minimumFollowingAgeMs,
              this.clock(),
            );
          if (
            reason ||
            latest.batchId !== ids.taskId ||
            !sameHandle(latest.accountHandle, account) ||
            latest.executions?.[this.deps.executor!.id]?.unfollowToken !== token
          )
            throw Error(reason ?? "unfollow-claim-conflict");
        },
        beforeSubmit: async (fresh: BoundaryRecord) => {
          if (!this.admission.observation(fresh, account, args!.target.handle))
            throw Error("unfollow-fresh-identity-unconfirmed");
          const denied = this.admission.eligible(fresh, args!);
          if (denied) throw Error(denied);
          await this.deps.store.transaction(({ state: current }) => {
            const deny =
              this.admission.permission(current, this.clock()) ??
              this.admission.targetRefusal(
                current,
                args!.target.handle,
                args!.policy.minimumFollowingAgeMs,
                this.clock(),
              );
            if (
              deny ||
              current.batchId !== ids.taskId ||
              !sameHandle(current.accountHandle, account) ||
              current.executions?.[this.deps.executor!.id]?.unfollowToken !==
                token
            )
              throw Error(deny ?? "unfollow-claim-conflict");
            current.unfollows ??= [];
            if (
              current.unfollows.some(
                (a: BoundaryRecord) =>
                  a.id === ids.actionId ||
                  sameHandle(a.handle, args!.target.handle),
              )
            )
              throw Error("unfollow-target-already-recorded");
            entry = {
              id: ids.actionId,
              taskId: ids.taskId,
              handle: args!.target.handle,
              accountHandle: account,
              executorId: this.deps.executor!.id,
              status: "intent",
              intentAt: new Date(this.clock()).toISOString(),
              options: args,
              history,
              evidenceRef: beforeRef,
            };
            current.unfollows.push(entry);
            return current;
          });
          intentCommitted = true;
        },
      });
      return await this.settle(ids, observation, account);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const reason = stableReason(message) ?? "unfollow-boundary-failed";
      const evidenceRef = await this.deps.store.recordProof({
        operation: "unfollowOne",
        ...ids,
        reason,
        error: message,
        capturedAt: new Date(this.clock()).toISOString(),
      });
      const actual = (await this.deps.store.load()).state.unfollows?.find(
        (a: BoundaryRecord) => a.id === ids.actionId,
      );
      if (intentCommitted && actual?.intentAt && actual.status !== "verified")
        await this.deps.store.transaction(({ state }) => {
          const original = state.unfollows.find(
            (a: BoundaryRecord) => a.id === ids.actionId,
          );
          if (original.status !== "verified")
            Object.assign(original, { status: "unknown", evidenceRef });
          return state;
        });
      return this.result(
        ids,
        [
          "unfollow-action-conflict",
          "unfollow-original-actor-conflict",
          "unfollow-original-task-required",
        ].includes(reason)
          ? "needsDecision"
          : actual?.intentAt
            ? actual.status === "verified"
              ? "verified"
              : "unknown"
            : ["outside-authorized-window", "follow-backoff"].includes(reason)
              ? "waiting"
              : "needsDecision",
        reason,
        { ...actual, evidenceRef },
      );
    } finally {
      try {
        if (token) await this.release(token);
      } finally {
        this.busy = false;
      }
    }
  }
}
