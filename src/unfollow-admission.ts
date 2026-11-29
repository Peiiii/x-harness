import { followWriteRestriction } from "./follow-priority.js";
import { readRound } from "./round-state.js";
import { actionableForExecutor } from "./executor-actionability.js";
import { sameHandle, xURL } from "./platform-rules.js";
import { executorWindowAllowed } from "./growth-policy.js";
import type { BusinessDependencies } from "./business-dependencies.js";
import type { UnfollowOptions } from "./unfollow-types.js";
import type { BoundaryRecord } from "./boundary.js";

export class UnfollowAdmission {
  constructor(private deps: BusinessDependencies) {}
  public permission(state: BoundaryRecord, now: number): string | null {
    const { executor, store } = this.deps;
    if (
      !executor?.id ||
      !executor.tabId ||
      !executor.scopeKinds?.includes("follow") ||
      !store.evidenceExists(executor.evidenceRef)
    )
      return "unfollow-actor-scope-required";
    const own = state.executions?.[executor.id];
    if (
      own &&
      (own.tabId !== executor.tabId || !own.scopeKinds?.includes("follow"))
    )
      return "unfollow-actor-conflict";
    const item = state.items?.find((i: BoundaryRecord) => i.kind === "follow");
    const refusal = followWriteRestriction(
      state,
      executor.id,
      now,
      store.evidenceExists,
    );
    if (refusal) return refusal.reason;
    const restriction = item?.executionRestriction;
    if (
      restriction &&
      (restriction.scope !== "executor" ||
        restriction.executorId === executor.id)
    )
      return "unfollow-execution-restriction";
    for (const execution of Object.values<BoundaryRecord>(
      state.executions ?? {},
    )) {
      const backoff = execution.followBackoff;
      if (backoff && !Number.isFinite(Date.parse(backoff.nextEligibleCheckAt)))
        return "unfollow-backoff-unconfirmed";
      const recovery = execution.currentRecovery;
      if (
        recovery?.firstRecoveryFailed === true &&
        recovery.writeResumeRequiresNewActualEvidence === true &&
        (state.actions ?? []).some(
          (a: BoundaryRecord) =>
            a.kind === "follow" &&
            a.id === recovery.originalUnknownActionId &&
            ["intent", "submitted", "unknown"].includes(a.status),
        )
      )
        return "follow-recovery-unconfirmed";
    }

    if (
      item?.actionable === false &&
      !actionableForExecutor(state, "follow", executor, store.evidenceExists)
    )
      return "unfollow-follow-scope-blocked";
    const hour = new Date(now + 8 * 3600000).getUTCHours();
    if (
      (hour < 7 || hour >= 22) &&
      !executorWindowAllowed(
        state,
        executor,
        "follow",
        now,
        store.evidenceExists,
      )
    )
      return "outside-authorized-window";
    if (
      state.execution?.accountAlert ||
      state.execution?.writeBlocked ||
      state.accountAlert
    )
      return "unfollow-account-refusal";
    return null;
  }
  public validate(args: UnfollowOptions, state: BoundaryRecord, now: number) {
    if (
      args.taskId !== state.batchId ||
      !args.actionId ||
      !/^[A-Za-z0-9_]{1,15}$/.test(args.target?.handle ?? "") ||
      xURL(args.target.url).href.toLowerCase() !==
        `https://x.com/${args.target.handle.toLowerCase()}` ||
      sameHandle(args.target.handle, state.accountHandle) ||
      !this.deps.store.evidenceExists(args.target.evidenceRef)
    )
      throw Error("unfollow-original-task-or-target-required");
    if (
      args.authorization?.userAuthorized !== true ||
      !this.deps.store.evidenceExists(args.authorization.evidenceRef)
    )
      throw Error("unfollow-explicit-authorization-required");
    const policy = args.policy;
    if (
      !policy ||
      !Number.isSafeInteger(policy.minimumFollowingAgeMs) ||
      policy.minimumFollowingAgeMs <= 0 ||
      !Number.isFinite(policy.preserveFollowerRatioAtLeast) ||
      policy.preserveFollowerRatioAtLeast <= 0 ||
      typeof policy.requireBlue !== "boolean"
    )
      throw Error("unfollow-policy-required");
    const pending = this.targetRefusal(
      state,
      args.target.handle,
      args.policy.minimumFollowingAgeMs,
      now,
    );
    if (pending) throw Error(pending);
    return this.history(args, state.accountHandle, now);
  }
  public targetRefusal(
    state: BoundaryRecord,
    handle: string,
    minimumFollowingAgeMs: number,
    now: number,
  ): string | null {
    const follows = (state.actions ?? []).filter(
      (a: BoundaryRecord) =>
        a.kind === "follow" && sameHandle(a.handle, handle),
    );
    if (
      follows.some((a: BoundaryRecord) =>
        ["intent", "submitted", "unknown"].includes(a.status),
      )
    )
      return "unfollow-target-follow-unresolved";
    for (const action of follows.filter(
      (a: BoundaryRecord) => a.status === "verified",
    )) {
      const at = Date.parse(action.intentAt);
      if (!Number.isFinite(at)) return "unfollow-target-follow-age-unconfirmed";
      if (now - at < minimumFollowingAgeMs)
        return "unfollow-target-follow-too-recent";
    }
    return null;
  }
  private history(args: UnfollowOptions, account: string, now: number) {
    const { store } = this.deps;
    if (
      !store.readEvidenceText ||
      !args.history?.ledgerPath ||
      !args.history.actionId
    )
      throw Error("unfollow-original-history-required");
    const ledger = readRound(store.readEvidenceText(args.history.ledgerPath));
    const actions =
      ledger.actions?.filter(
        (a: BoundaryRecord) => a.id === args.history.actionId,
      ) ?? [];
    const action = actions[0];
    if (
      actions.length !== 1 ||
      !sameHandle(ledger.accountHandle, account) ||
      action.kind !== "follow" ||
      action.status !== "verified" ||
      !sameHandle(action.handle, args.target.handle) ||
      (action.accountHandle && !sameHandle(action.accountHandle, account)) ||
      !action.resultEvidence
    )
      throw Error("unfollow-original-follow-unconfirmed");
    const proof = JSON.parse(store.readEvidenceText(action.resultEvidence));
    const view = proof.observation;
    const capture = Date.parse(proof.capturedAt),
      observed = Date.parse(view?.observedAt);
    if (
      !view ||
      !sameHandle(view.accountHandle, account) ||
      !sameHandle(view.handle, args.target.handle) ||
      xURL(view.url ?? view.page).href.toLowerCase() !==
        args.target.url.toLowerCase() ||
      view.relationship !== "following" ||
      view.verified !== true ||
      view.fresh !== true ||
      view.needsStateCheck !== false ||
      !Array.isArray(view.alerts) ||
      view.alerts.length ||
      !Number.isFinite(capture) ||
      !Number.isFinite(observed) ||
      Math.max(capture, observed) > now
    )
      throw Error("unfollow-original-follow-proof-unconfirmed");
    const followedBy = Math.max(capture, observed);
    if (now - followedBy < args.policy.minimumFollowingAgeMs)
      throw Error("unfollow-follow-age-insufficient");
    return {
      followedBy: new Date(followedBy).toISOString(),
      evidenceRef: action.resultEvidence,
    };
  }
  public observation(view: BoundaryRecord, account: string, handle: string) {
    let route = false;
    try {
      route =
        xURL(view.page).href.toLowerCase() ===
        `https://x.com/${handle.toLowerCase()}`;
    } catch {}
    return (
      route &&
      sameHandle(view.accountHandle, account) &&
      sameHandle(view.handle, handle) &&
      view.fresh === true &&
      view.needsStateCheck === false &&
      Array.isArray(view.alerts) &&
      !view.alerts.length
    );
  }
  public eligible(view: BoundaryRecord, args: UnfollowOptions): string | null {
    if (
      view.relationship !== "following" ||
      view.inboundRelationship !== "not-following-you"
    )
      return "unfollow-relationship-ineligible";
    if (args.policy.requireBlue && view.blue !== true)
      return "unfollow-blue-unconfirmed";
    const counters = [view.following, view.followers];
    if (
      counters.some(
        (c) =>
          c?.precision !== "exact" ||
          !Number.isSafeInteger(c.value) ||
          c.value < 0 ||
          typeof c.text !== "string" ||
          !c.text.trim(),
      )
    )
      return "unfollow-exact-counters-required";
    if (
      view.followers.value >=
      view.following.value * args.policy.preserveFollowerRatioAtLeast
    )
      return "unfollow-preserved-ratio";
    return null;
  }
}
