import { sourceExpansionDiagnostic } from "./source-read-diagnostics.js";
import type { PlatformDependencies } from "./platform-dependencies.js";
import {
  SourceExpansionCheckpointError,
  obscuredSourceExpansion,
  type SearchCheckpoint,
} from "./source-expansion-checkpoint.js";

export class PlatformSourceExpansion {
  constructor(
    private deps: Pick<PlatformDependencies, "observed" | "browser" | "ready">,
  ) {}
  public async expand(
    candidate: any,
    frame: any,
    offset: number,
    checkpoint?: SearchCheckpoint,
  ) {
    const target = await this.deps.observed({
      view: "posts",
      targetId: candidate.id,
      limit: 1,
    });
    if (target.posts?.length !== 1)
      return { missing: ["expansion-target-unconfirmed"] };
    try {
      await this.deps.browser.act({
        operation: "expandPost",
        postId: candidate.id,
      });
    } catch (error) {
      if (checkpoint && obscuredSourceExpansion(error))
        throw new SourceExpansionCheckpointError(
          error,
          checkpoint,
          candidate.id,
        );
      if (!isSourceControlFailure(error)) throw error;
      const fresh = await this.deps.observed({
        view: "posts",
        offset,
        limit: 5,
      });
      if (
        !frame.page ||
        !frame.accountHandle ||
        fresh.page !== frame.page ||
        fresh.accountHandle !== frame.accountHandle ||
        fresh.needsStateCheck ||
        fresh.alerts?.length
      )
        return {
          blocked: true,
          observation: fresh,
          missing: ["source-expansion-page-unconfirmed"],
        };
      return {
        missing: [`expansion-control-unconfirmed:${candidate.id}`],
        diagnostic: sourceExpansionDiagnostic(target.posts[0], error),
      };
    }
    const expanded = await this.deps.ready({
      view: "posts",
      targetId: candidate.id,
      limit: 1,
    });
    if (expanded.needsStateCheck || expanded.alerts?.length)
      return {
        blocked: true,
        observation: expanded,
        missing: ["expanded-source-unconfirmed"],
      };
    return { post: expanded.posts?.[0] };
  }
}
export function isSourceControlFailure(error: unknown) {
  if (!(error instanceof Error)) return false;
  return (
    /^(?:(?:expandPost|nextPosts): )?DOM语义控件不唯一(?: count=\d+)?$/.test(
      error.message,
    ) ||
    /^(?:Error: )?Playwright selector deadline exceeded(?:\n|$)/.test(
      error.message,
    )
  );
}
