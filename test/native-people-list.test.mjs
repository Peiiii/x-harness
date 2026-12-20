import test from "node:test";
import assert from "node:assert/strict";
import { readPeople } from "../dist/readers-profile.js";

const visible = { getClientRects: () => [{}] };
function fixture({
  selected = true,
  duplicate = false,
  labels = ["回关 @Builder"],
  icon = "#icon-verified-premium-color",
  badges = 1,
} = {}) {
  const link = (handle) => ({
    ...visible,
    innerText: "@" + handle,
    getAttribute: () => "/" + handle,
  });
  const svg = () => ({
    ...visible,
    querySelector: () => ({ getAttribute: () => icon }),
  });
  const cell = {
    ...visible,
    innerText: "Builder\n@Builder\n关注了你\n回关\nBuilds tools with @Other",
    querySelectorAll: (css) =>
      css === "a[href]"
        ? [link("Builder"), link("Other")]
        : css === "button"
          ? labels.map((label) => ({
              ...visible,
              disabled: false,
              innerText: label,
              getAttribute: () => label,
            }))
          : css.startsWith("svg")
            ? Array.from({ length: badges }, svg)
            : [],
  };
  const scope = {
    ...visible,
    querySelector: () => ({ innerText: "时间线" }),
    querySelectorAll: (css) =>
      css === 'ul > li > [role="link"][aria-labelledby]' ? [cell] : [],
  };
  return {
    document: {
      scrollingElement: null,
      querySelectorAll: (css) =>
        css === 'main [role="tab"][aria-selected="true"][href]'
          ? selected
            ? [{ ...visible, getAttribute: () => "/Owner/verified_followers" }]
            : []
          : css === "main section[aria-labelledby]"
            ? duplicate
              ? [scope, scope]
              : [scope]
            : [],
    },
    location: { href: "https://x.com/Owner/verified_followers" },
    getComputedStyle: () => ({
      color: "rgb(201, 169, 90)",
      fill: "rgb(201, 169, 90)",
    }),
  };
}
function read(options = {}) {
  const names = ["document", "location", "getComputedStyle"];
  const saved = names.map((name) => globalThis[name]);
  try {
    Object.assign(globalThis, fixture(options));
    return readPeople();
  } finally {
    names.forEach((name, i) => (globalThis[name] = saved[i]));
  }
}
test("observed native list structure binds a named control despite biography mentions", () => {
  const value = read();
  assert.equal(value.listBound, true);
  assert.equal(value.layout, "native");
  assert.equal(value.people[0].handle, "Builder");
  assert.equal(value.people[0].blue, true);
  assert.equal(value.people[0].relationship, "follows-you");
  assert.equal(value.people[0].followsYou, true);
  assert.equal(value.people[0].biography, "Builds tools with @Other");
});
test("native list refuses missing selection and ambiguous timeline scope", () => {
  assert.equal(read({ selected: false }).people.length, 0);
  assert.equal(read({ duplicate: true }).people.length, 0);
});
test("native verification and inbound status require exact independent evidence", () => {
  assert.equal(read({ icon: "#icon-verified-business" }).people[0].blue, false);
  assert.equal(read({ badges: 2 }).people[0].blue, null);
  assert.equal(read({ labels: ["关注 @Builder"] }).people[0].followsYou, false);
  const ambiguous = read({ labels: ["回关 @Builder", "回关 @Other"] })
    .people[0];
  assert.equal(ambiguous.handle, null);
  assert.equal(ambiguous.followsYou, false);
});
