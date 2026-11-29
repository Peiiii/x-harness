import type { EvidenceRef, PersonTarget } from "./types.js";
export interface UnfollowPolicy {
  minimumFollowingAgeMs: number;
  preserveFollowerRatioAtLeast: number;
  requireBlue: boolean;
}
export interface UnfollowOptions {
  taskId: string;
  actionId: string;
  target: PersonTarget;
  history: { ledgerPath: string; actionId: string };
  authorization: { userAuthorized: true; evidenceRef: EvidenceRef };
  policy: UnfollowPolicy;
}
export interface UnfollowResult {
  taskId: string;
  actionId: string;
  handle?: string;
  status:
    "verified" | "unknown" | "needsDecision" | "needsCapability" | "waiting";
  submissionStarted: boolean;
  evidenceRef?: EvidenceRef;
  reason?: string;
}
export interface UnfollowAPI {
  unfollowOne(args: UnfollowOptions): Promise<UnfollowResult>;
  verifyUnfollow(args: {
    taskId: string;
    actionId: string;
  }): Promise<UnfollowResult>;
}
