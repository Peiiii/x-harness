import { classifyReadFailure } from "./read-failure-classification.js";
import { readXObservation } from "./observation.js";
import { scrollThreadPosts } from "./browser-dom-thread-scroll.js";
import type { BoundaryRecord } from "./boundary.js";
type Trace = <T>(stage: string, run: () => Promise<T>) => Promise<T>;

/** Host operations beneath the single original creator collection loop. */
export class CreatorDOMHost {
  readonly domOnly: boolean;
  readonly windows: BoundaryRecord[] = [];
  readonly missing: string[] = [];
  readonly alerts: string[] = [];
  private diagnostic?: BoundaryRecord;
  private account?: string;
  private last?: BoundaryRecord;
  constructor(
    private tab: BoundaryRecord,
    private page: string,
    private handle: string,
    private timeline: string,
    private trace: Trace,
  ) {
    this.domOnly = typeof tab.getAXState !== "function";
  }
  public async sync(stage: string) {
    if (!this.domOnly)
      await this.trace(stage, () => this.tab.getAXState({ emit: false }));
  }
  private fail(reason: string) {
    if (!this.missing.includes(reason)) this.missing.push(reason);
  }
  private readError(error: unknown) {
    const { message, ...classification } = classifyReadFailure(
      error,
      new Date().toISOString(),
    );
    this.diagnostic = { operation: "readCreator", ...classification };
    this.windows.push({ readError: message });
  }
  private retainAlerts(value: BoundaryRecord) {
    for (const alert of value.alerts ?? [])
      if (typeof alert === "string" && !this.alerts.includes(alert))
        this.alerts.push(alert);
  }
  private safe(value: BoundaryRecord) {
    this.retainAlerts(value);
    if (
      value.page !== this.page ||
      value.needsStateCheck !== false ||
      value.alerts?.length ||
      !/^[A-Za-z0-9_]{1,15}$/.test(value.accountHandle ?? "") ||
      (this.account &&
        value.accountHandle.toLowerCase() !== this.account.toLowerCase())
    )
      return false;
    this.account ??= value.accountHandle;
    return true;
  }
  public profileConfirmed(profile: BoundaryRecord) {
    if (!this.domOnly) return true;
    this.retainAlerts(profile);
    const safe =
      profile.identityConfirmed === true &&
      profile.handle?.toLowerCase() === this.handle.toLowerCase() &&
      !profile.needsStateCheck &&
      !profile.alerts?.length;
    if (!safe) this.fail("creator-profile-unconfirmed");
    return safe;
  }
  private async navigation() {
    const nav = await this.tab.playwright.evaluate(readXObservation, {
      view: "navigation",
      timelineNavigation: true,
    });
    this.windows.push({ ...nav, observedAt: new Date().toISOString() });
    const matches = (nav.controls ?? []).filter((c: BoundaryRecord) => {
      try {
        return (
          c.role === "tab" &&
          !c.disabled &&
          new URL(c.href, nav.page).href.toLowerCase() ===
            this.page.toLowerCase()
        );
      } catch {
        return false;
      }
    });
    if (!this.safe(nav) || matches.length !== 1 || !matches[0].selected) {
      this.fail("creator-timeline-unconfirmed");
      return false;
    }
    return true;
  }
  public async extras(
    reader: () => BoundaryRecord[],
  ): Promise<BoundaryRecord[] | null> {
    try {
      return await this.trace<BoundaryRecord[]>("read-post-extras", () =>
        this.tab.playwright.evaluate(reader),
      );
    } catch (error) {
      if (!this.domOnly) throw error;
      this.fail("creator-read-unconfirmed");
      this.readError(error);
      return null;
    }
  }
  public async read(query: BoundaryRecord): Promise<BoundaryRecord> {
    if (!this.domOnly)
      return this.trace<BoundaryRecord>("read-post-window", () =>
        this.tab.playwright.evaluate(readXObservation, query),
      );
    try {
      if (!(await this.navigation()))
        return {
          posts: [],
          moreInDOM: false,
          needsStateCheck: true,
          missing: this.missing,
          alerts: this.alerts,
        };
      const read = await this.trace<BoundaryRecord>("read-post-window", () =>
        this.tab.playwright.evaluate(readXObservation, query),
      );
      this.windows.push({ ...read, observedAt: new Date().toISOString() });
      if (!this.safe(read)) {
        this.fail("creator-window-unconfirmed");
        return {
          ...read,
          posts: [],
          needsStateCheck: true,
          missing: this.missing,
          alerts: this.alerts,
        };
      }
      this.last = read;
      return read;
    } catch (error) {
      this.fail("creator-read-unconfirmed");
      this.readError(error);
      return {
        posts: [],
        moreInDOM: false,
        needsStateCheck: true,
        missing: this.missing,
        alerts: this.alerts,
      };
    }
  }
  public valid(post: BoundaryRecord) {
    if (!this.domOnly) return true;
    try {
      const url = new URL(post.primary, this.page);
      return (
        typeof post.id === "string" &&
        /^\d+$/.test(post.id) &&
        url.origin === "https://x.com" &&
        new RegExp(
          `^/${this.handle}/status/${post.id}(?:/history)?$`,
          "i",
        ).test(url.pathname) &&
        !url.search &&
        !url.hash
      );
    } catch {
      return false;
    }
  }
  public async expand(enabled: boolean) {
    if (!enabled || this.missing.length) return;
    if (!this.domOnly) {
      const buttons = await this.trace<any>("find-expand-buttons", () =>
        this.tab.playwright
          .locator("article")
          .getByRole("button", { name: "显示更多", exact: true })
          .all(),
      );
      for (const button of buttons) {
        try {
          await this.trace("expand-post", () =>
            button.click({ timeoutMs: 1000 }),
          );
        } catch (error) {
          if (
            !(error instanceof Error) ||
            !/timed out|timeout/i.test(error.message)
          )
            throw error;
        }
      }
      if (buttons.length) await this.sync("read-expanded-ax");
      return;
    }
    const read = await this.read({
      view: "posts",
      offset: 0,
      limit: 50,
      bulk: true,
    });
    for (const post of read.posts ?? []) {
      if (
        !post.needsExpansion ||
        post.author?.toLowerCase() !== this.handle.toLowerCase() ||
        !this.valid(post)
      )
        continue;
      try {
        if (!(await this.navigation())) break;
        const article = this.tab.playwright.locator("article").filter({
          has: this.tab.playwright.locator(
            `a[href=${JSON.stringify(post.primary)}]`,
          ),
        });
        if ((await article.count()) !== 1)
          throw Error("creator-expand-target-unconfirmed");
        const button = article.getByText(/^(显示更多|Show more)$/i);
        if ((await button.count()) !== 1)
          throw Error("creator-expand-control-unconfirmed");
        await button.click();
      } catch (error) {
        this.fail("creator-expansion-unconfirmed");
        this.readError(error);
        this.windows[this.windows.length - 1].postId = post.id;
        break;
      }
    }
  }
  public async scroll() {
    if (this.missing.length) return false;
    if (!this.domOnly) {
      const point = await this.trace("read-scroll-point", () =>
        this.tab.playwright.evaluate(function readCreatorScrollPoint() {
          if (innerWidth <= 0 || innerHeight <= 0)
            throw Error("creator-viewport-unavailable");
          return [Math.floor(innerWidth / 2), Math.floor(innerHeight * 0.75)];
        }),
      );
      await this.trace("scroll", () => this.tab.scroll(point, "down", 4));
      await this.sync("read-scrolled-ax");
      return true;
    }
    const anchor = [...(this.last?.posts ?? [])]
      .reverse()
      .find(
        (p) =>
          p.author?.toLowerCase() === this.handle.toLowerCase() &&
          this.valid(p),
      );
    try {
      if (!anchor || !(await this.navigation())) {
        this.fail("creator-scroll-unconfirmed");
        return false;
      }
      const result = await this.tab.playwright.evaluate(scrollThreadPosts, {
        page: this.page,
        accountHandle: this.account,
        creatorHandle: this.handle,
        timeline: this.timeline,
        primary: anchor.primary,
      });
      if (!result?.advanced) {
        this.fail(
          result?.atTail
            ? "creator-rendered-tail"
            : "creator-scroll-unconfirmed",
        );
        return false;
      }
      return true;
    } catch (error) {
      this.fail("creator-scroll-unconfirmed");
      this.readError(error);
      return false;
    }
  }
  public evidence() {
    return this.domOnly
      ? {
          windows: this.windows,
          ...(this.alerts.length ? { alerts: this.alerts } : {}),
          ...(this.diagnostic ? { diagnostic: this.diagnostic } : {}),
        }
      : {};
  }
}
