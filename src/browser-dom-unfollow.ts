import type { DOMDependencies } from "./browser-dom-dependencies.js";
import { sameHandle } from "./platform-rules.js";
/** One relationship activation and one exact confirmation; never retries either. */
export class DOMUnfollow {
  constructor(
    private deps: Pick<DOMDependencies, "tab" | "session" | "observe">,
  ) {}
  public async run(command: any) {
    const { tab, session } = this.deps;
    const value = session.current;
    if (
      value?.query?.view !== "person" ||
      !sameHandle(value.query.handle, command.handle) ||
      value.result.needsStateCheck ||
      value.result.alerts?.length ||
      !sameHandle(value.result.accountHandle, command.accountHandle) ||
      value.result.relationship !== "following" ||
      value.result.inboundRelationship !== "not-following-you"
    )
      throw Error("unfollow-observed-target-required");
    const names = (value.result.relationshipControls ?? []).filter(
      (n: string) =>
        new RegExp(
          `^(?:正在关注|取消关注|Following|Unfollow) @${command.handle}$`,
          "i",
        ).test(n),
    );
    if (names.length !== 1) throw Error("unfollow-control-not-unique");
    const control = tab.playwright.getByRole("button", {
      name: names[0],
      exact: true,
    });
    if (
      (await control.count()) !== 1 ||
      (await tab.playwright
        .locator('[role="dialog"],[role="alertdialog"]')
        .count()) !== 0
    )
      throw Error("unfollow-control-or-dialog-ambiguous");
    await command.beforeSubmit();
    session.current = null;
    await control.click();
    const confirm = tab.playwright.locator(
      '[data-testid="confirmationSheetConfirm"]',
    );
    await confirm.waitFor({ state: "visible", timeoutMs: 5000 });
    const read = await tab.playwright.evaluate(readUnfollowConfirmation, {
      handle: command.handle,
      accountHandle: command.accountHandle,
      page: value.result.page,
    });
    if (!read.confirmed || (await confirm.count()) !== 1)
      throw Error("unfollow-confirmation-unconfirmed");
    // Recheck the original permission at the final irreversible control too.
    await command.beforeConfirm?.();
    await confirm.click();
    return { completed: true, value: { submissionStarted: true } };
  }
}
export function readUnfollowConfirmation({
  handle,
  accountHandle,
  page,
}: {
  handle: string;
  accountHandle: string;
  page: string;
}) {
  const visible = (e: Element) => e.getClientRects().length > 0;
  const dialogs = [
    ...document.querySelectorAll('[role="dialog"],[role="alertdialog"]'),
  ].filter(visible);
  const confirms = [
    ...document.querySelectorAll('[data-testid="confirmationSheetConfirm"]'),
  ].filter(visible);
  const accounts = [
    ...document.querySelectorAll(
      '[data-testid="SideNav_AccountSwitcher_Button"]',
    ),
  ].filter(visible);
  const alerts = [...document.querySelectorAll('[role="alert"]')].filter(
    visible,
  );
  const text = dialogs[0]?.textContent ?? "";
  return {
    confirmed:
      location.href === page &&
      dialogs.length === 1 &&
      confirms.length === 1 &&
      dialogs[0].contains(confirms[0]) &&
      new RegExp(`(?:^|[^A-Za-z0-9_])@${handle}(?:$|[^A-Za-z0-9_])`, "i").test(
        text,
      ) &&
      /(?:Unfollow|取消关注)/i.test(text) &&
      /^(?:Unfollow|取消关注)$/i.test(confirms[0].textContent?.trim() ?? "") &&
      accounts.length === 1 &&
      new RegExp(
        `(?:^|[^A-Za-z0-9_])@${accountHandle}(?:$|[^A-Za-z0-9_])`,
        "i",
      ).test(accounts[0].textContent ?? "") &&
      !alerts.length,
  };
}
