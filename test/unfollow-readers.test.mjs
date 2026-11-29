import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { readProfile } from "../dist/readers-profile.js";
import { readUnfollowConfirmation } from "../dist/browser-dom-unfollow.js";

function element(text = "", options = {}) {
  return {
    textContent: text,
    innerText: text,
    getClientRects: () => [{}],
    closest: () => (options.nested ? {} : null),
    contains(other) {
      return other === this;
    },
    getAttribute: (key) =>
      key === "aria-label"
        ? (options.label ?? null)
        : key === "href"
          ? (options.href ?? null)
          : null,
    querySelector: () => null,
    querySelectorAll: () => [],
    ...options,
  };
}
function profile(mode) {
  const span = element(mode === "wrong-header" ? "@other" : "@reader");
  const name = element("Reader @reader", { querySelectorAll: () => [span] });
  const indicator = element(
    mode === "bad-indicator"
      ? "Loading"
      : mode.startsWith("timeline-loading")
        ? "关注了你"
        : "Follows you",
    { nested: mode === "article-indicator" },
  );
  const button = element("", {
    label:
      mode === "timeline-loading-followback"
        ? "回关 @reader"
        : "正在关注 @reader",
  });
  const links = [
    element("100 Following", { href: "/reader/following" }),
    element(mode === "rounded" ? "1.5K Followers" : "150 Followers", {
      href: "/reader/followers",
    }),
  ];
  const loading = element(),
    outsideLoading = element();
  const header = {
    parentElement: null,
    matches: () => false,
    contains: (e) => [name, button, indicator, loading, ...links].includes(e),
    querySelectorAll: (s) =>
      s.includes("progressbar") && mode === "loading" ? [loading] : [],
    querySelector: () => null,
  };
  for (const e of [name, button, indicator, loading, ...links])
    e.parentElement = header;
  const main = {
    querySelector: () => null,
    querySelectorAll: (s) => {
      if (s === "button")
        return mode === "duplicate-control"
          ? [button, button]
          : mode === "missing-control"
            ? []
            : [button];
      if (s === "a[href]") return mode === "missing-counter" ? [] : links;
      if (s === '[data-testid="UserName"]')
        return mode === "missing-header"
          ? []
          : mode === "duplicate-header"
            ? [name, name]
            : [name];
      if (s === '[data-testid="userFollowIndicator"]')
        return [
          "follows",
          "article-indicator",
          "bad-indicator",
          "timeline-loading-followback",
          "timeline-loading-following",
        ].includes(mode)
          ? [indicator]
          : [];
      if (s.includes("progressbar"))
        return mode === "loading"
          ? [loading]
          : mode.startsWith("timeline-loading")
            ? [outsideLoading, outsideLoading]
            : [];
      return [];
    },
  };
  const headerParent = {
    parentElement: main,
    contains: () => true,
    querySelectorAll: () => [outsideLoading],
  };
  header.parentElement = headerParent;
  return runInNewContext(`(${readProfile.toString()})({handle:'reader'})`, {
    document: {
      querySelector: () => (mode === "missing-main" ? null : main),
      querySelectorAll: () => (mode === "alert" ? [element("refusal")] : []),
    },
    getComputedStyle: () => ({}),
  });
}
for (const mode of [
  "ready",
  "follows",
  "article-indicator",
  "wrong-header",
  "missing-header",
  "duplicate-header",
  "missing-control",
  "duplicate-control",
  "missing-counter",
  "loading",
  "alert",
  "bad-indicator",
]) {
  test(`independent inbound profile fact: ${mode}`, () => {
    const p = profile(mode);
    assert.equal(
      p.inboundRelationship,
      mode === "ready" || mode === "article-indicator"
        ? "not-following-you"
        : mode === "follows"
          ? "follows-you"
          : "unknown",
    );
    if (mode === "follows") assert.equal(p.relationship, "following");
  });
}
for (const mode of [
  "timeline-loading-followback",
  "timeline-loading-following",
  "timeline-loading-negative",
]) {
  test(`profile header facts ignore two unrelated timeline progressbars: ${mode}`, () => {
    const p = profile(mode);
    assert.equal(
      p.inboundRelationship,
      mode === "timeline-loading-negative"
        ? "not-following-you"
        : "follows-you",
    );
  });
}
test("rounded profile counts retain raw numeric precision for conservative admission", () => {
  const p = profile("rounded");
  assert.equal(p.followers.value, 1500);
  assert.equal(p.followers.text, "1.5K Followers");
  assert.equal(p.followers.precision, "rounded");
});

for (const mode of [
  "valid",
  "wrong-target",
  "handle-prefix",
  "wrong-account",
  "account-prefix",
  "wrong-route",
  "duplicate-dialog",
  "outside-dialog",
  "wrong-label",
  "alert",
  "no-dialog",
  "ascii-display-name",
]) {
  test(`exact confirmation DOM fixture: ${mode}`, () => {
    const confirm = element(mode === "wrong-label" ? "Follow" : "Unfollow");
    const dialog = element(
      "Unfollow @" +
        (mode === "wrong-target"
          ? "other"
          : mode === "handle-prefix"
            ? "reader_extra"
            : "reader") +
        "?",
      { contains: () => mode !== "outside-dialog" },
    );
    const account = element(
      (mode === "ascii-display-name" ? "Alice@" : "Account @") +
        (mode === "wrong-account"
          ? "other"
          : mode === "account-prefix"
            ? "owner_extra"
            : "owner"),
    );
    const profileLink = element("", {
      href:
        mode === "wrong-account"
          ? "/other"
          : mode === "account-prefix"
            ? "/owner_extra"
            : "/owner",
    });
    const doc = {
      querySelectorAll: (selector) => {
        if (selector.includes('role="dialog"'))
          return mode === "no-dialog"
            ? []
            : mode === "duplicate-dialog"
              ? [dialog, dialog]
              : [dialog];
        if (selector.includes("confirmationSheetConfirm")) return [confirm];
        if (selector.includes("AccountSwitcher")) return [account];
        if (selector.includes("AppTabBar_Profile_Link")) return [profileLink];
        if (selector.includes('role="alert"'))
          return mode === "alert" ? [element("refusal")] : [];
        return [];
      },
    };
    const r = runInNewContext(
      `(${readUnfollowConfirmation.toString()})({handle:'reader',accountHandle:'owner',page:'https://x.com/reader'})`,
      {
        document: doc,
        location: {
          href:
            mode === "wrong-route"
              ? "https://x.com/other"
              : "https://x.com/reader",
        },
      },
    );
    assert.equal(r.confirmed, ["valid", "ascii-display-name"].includes(mode));
  });
}
