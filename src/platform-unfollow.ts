import type { BoundaryRecord } from "./boundary.js";
import { sameHandle } from "./platform-rules.js";
/** Uses the same platform reader, semantic browser and durable profile reload. */
export class PlatformUnfollow {
  constructor(
    private browser: BoundaryRecord,
    private readPerson: (target: BoundaryRecord) => Promise<BoundaryRecord>,
  ) {}
  public async unfollowOne(args: BoundaryRecord) {
    const before = await this.readPerson(args);
    if (
      before.needsStateCheck ||
      before.alerts?.length ||
      !sameHandle(before.accountHandle, args.accountHandle) ||
      !sameHandle(before.handle, args.handle)
    )
      throw Error("unfollow-fresh-identity-unconfirmed");
    await this.browser.act({
      operation: "unfollow",
      ...args,
      beforeSubmit: () => args.beforeSubmit(before),
    });
    return this.verifyUnfollow(args);
  }
  public async verifyUnfollow(args: BoundaryRecord) {
    const before = await this.readPerson(args);
    if (
      before.needsStateCheck ||
      before.alerts?.length ||
      !sameHandle(before.accountHandle, args.accountHandle) ||
      !sameHandle(before.handle, args.handle)
    )
      return { ...before, needsStateCheck: true };
    await this.browser.act({ operation: "refreshPerson", ...args });
    return { ...(await this.readPerson(args)), refreshed: true };
  }
}
