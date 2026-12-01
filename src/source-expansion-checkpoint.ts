import type { BoundaryRecord } from "./boundary.js";
import type { RoundStore } from "./store.js";
import { source, xURL } from "./platform-rules.js";

export interface SearchCheckpoint {
  query: string;
  windows: BoundaryRecord[];
  processedIds: string[];
  excludedHandles: string[];
}
export function obscuredSourceExpansion(error: unknown): error is Error {
  return (
    error instanceof Error &&
    /^(?:error:\s*)?Chrome click target is obscured(?:$|[\s:.])/i.test(
      error.message,
    )
  );
}
/** Historical read evidence, not a successful expansion or a current-state assertion. */
export class SourceExpansionCheckpointError extends Error {
  constructor(
    error: Error,
    private checkpoint: SearchCheckpoint,
    private failedId: string,
  ) {
    super(error.message, { cause: error });
  }
  private validWindow(frame: BoundaryRecord, account?: string): boolean {
    try {
      const url = xURL(frame.page);
      return (
        url.pathname === "/search" &&
        url.searchParams.get("q") === this.checkpoint.query &&
        /^[A-Za-z0-9_]{1,15}$/.test(frame.accountHandle ?? "") &&
        (!account ||
          frame.accountHandle.toLowerCase() === account.toLowerCase()) &&
        frame.fresh === true &&
        frame.needsStateCheck === false &&
        Array.isArray(frame.alerts) &&
        !frame.alerts.length &&
        Number.isFinite(Date.parse(frame.observedAt)) &&
        Array.isArray(frame.posts)
      );
    } catch {
      return false;
    }
  }
  private target(
    post: BoundaryRecord,
    frame: BoundaryRecord,
    evidenceRef: string,
  ) {
    try {
      if (
        !/^\d+$/.test(post.id ?? "") ||
        !/^[A-Za-z0-9_]{1,15}$/.test(post.author ?? "")
      )
        return;
      const url = xURL(new URL(post.primary ?? post.url, frame.page).href);
      const match = url.pathname.match(
        /^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)(?:\/history)?$/,
      );
      if (
        !match ||
        match[2] !== post.id ||
        match[1].toLowerCase() !== post.author.toLowerCase()
      )
        return;
      if (
        this.checkpoint.processedIds.includes(post.id) ||
        this.checkpoint.excludedHandles.includes(post.author.toLowerCase())
      )
        return;
      const observed = source(post, frame.page);
      const partial =
        post.id === this.failedId ||
        post.needsExpansion === true ||
        !post.body ||
        !Number.isFinite(Date.parse(post.datetime)) ||
        observed.missing.length > 0;
      return {
        ...observed,
        url: `https://x.com/${match[1]}/status/${match[2]}`,
        evidenceRef,
        needsExpansion: partial,
        missing: [
          ...new Set([
            ...observed.missing,
            ...(partial ? ["full-body-unconfirmed"] : []),
            ...(post.id === this.failedId ? ["source-expansion-obscured"] : []),
          ]),
        ],
      };
    } catch {
      return;
    }
  }
  public async persist(
    store: RoundStore,
    operation: string,
    capturedAt: string,
  ): Promise<BoundaryRecord> {
    const sources = new Map<string, BoundaryRecord>(),
      conflicts = new Set<string>(),
      refs: string[] = [];
    let account: string | undefined;
    for (const frame of this.checkpoint.windows) {
      if (!this.validWindow(frame, account)) continue;
      account ??= frame.accountHandle;
      const evidenceRef = await store.recordProof({
        operation,
        kind: "source-window-checkpoint",
        capturedAt,
        observation: frame,
      });
      refs.push(evidenceRef);
      for (const post of frame.posts) {
        const target = this.target(post, frame, evidenceRef);
        if (!target || conflicts.has(target.id)) continue;
        if (
          sources.has(target.id) &&
          sources.get(target.id)!.author.toLowerCase() !==
            target.author.toLowerCase()
        ) {
          sources.delete(target.id);
          conflicts.add(target.id);
          continue;
        }
        sources.set(target.id, target);
      }
    }
    return {
      sources: [...sources.values()],
      ids: [...sources.keys()],
      sourceWindowEvidenceRefs: refs,
      pageComplete: false,
      missing: [
        "source-expansion-obscured",
        ...(!refs.length ? ["source-checkpoint-unconfirmed"] : []),
      ],
    };
  }
}
