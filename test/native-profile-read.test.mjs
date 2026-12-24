import test from "node:test";
import assert from "node:assert/strict";
import { readProfile } from "../dist/readers-profile.js";
import { nativeProfileFixture } from "./native-profile-fixture.mjs";
function read(options = {}, mutate = () => {}) {
  const f = nativeProfileFixture(options);
  mutate(f);
  const keys = ["document", "location", "getComputedStyle"],
    saved = keys.map((k) => globalThis[k]);
  try {
    Object.assign(globalThis, f.context);
    return readProfile({ handle: "Builder" });
  } finally {
    keys.forEach((k, i) => (globalThis[k] = saved[i]));
  }
}
test("native profile binds its own header, counters, premium and named control despite article/sticky badges", () => {
  const r = read();
  assert.equal(r.identityConfirmed, true);
  assert.equal(r.layout, "native-profile");
  assert.equal(r.blue, true);
  assert.equal(r.profileControl.label, "关注 @Builder");
  assert.equal(r.profileIdentity.url, "https://x.com/builder");
  assert.equal(r.following.value, 1091);
  assert.equal(r.followers.value, 841);
  assert.equal(r.biography, "Builds useful software");
  assert.equal(r.inboundRelationship, "unknown");
});
test("native positive inbound is explicit; missing indicator never proves a negative", () => {
  assert.equal(
    read({ label: "回关 @Builder" }).inboundRelationship,
    "follows-you",
  );
  assert.equal(
    read({ label: "取消关注 @Builder", inbound: true }).inboundRelationship,
    "follows-you",
  );
  assert.equal(read({ bio: "关注了你" }).inboundRelationship, "unknown");
  assert.equal(
    read({ label: "取消关注 @Builder" }).inboundRelationship,
    "unknown",
  );
});
test("a relationship toolbar inside the bound profile header may precede its name", () => {
  const r = read({ label: "正在关注 @Builder", inbound: true }, (f) => {
    f.frame.children = f.frame.children.filter((n) => n !== f.control);
    const header = f.photo.parentElement;
    header.children.splice(1, 0, f.control);
    f.control.parentElement = header;
  });
  assert.equal(r.identityConfirmed, true);
  assert.equal(r.relationship, "following");
  assert.equal(r.inboundRelationship, "follows-you");
  assert.equal(r.profileControl.operation, "unfollow");
});
test("an unrelated control preceding the bound header cannot supply profile identity", () => {
  const r = read({}, (f) => {
    f.frame.children = f.frame.children.filter((n) => n !== f.control);
    f.frame.children.unshift(f.control);
  });
  assert.equal(r.identityConfirmed, false);
});
test("wrong route, duplicate profile/header/control and missing target links cannot authorize a native profile", () => {
  assert.equal(read({ url: "https://x.com/Other" }).identityConfirmed, false);
  for (const mutate of [
    (f) => {
      f.handle.text = "@Other";
    },
    (f) => {
      f.h1.hidden = true;
    },
    (f) => {
      f.photo.attrs.href = "/Other/photo";
    },
    (f) => {
      const n = new f.Node(
        "button",
        { "aria-label": "关注 @Builder", id: "duplicate" },
        "关注",
      );
      n.parentElement = f.frame;
      f.frame.children.splice(2, 0, n);
    },
    (f) => {
      const n = new f.Node("h1", {}, "Another");
      n.parentElement = f.main;
      f.main.children.push(n);
    },
    (f) => {
      f.control.attrs["aria-label"] = "关注 @Other";
    },
  ])
    assert.equal(read({}, mutate).identityConfirmed, false);
});
test("native badge and exact observed selector are independent requirements", () => {
  assert.equal(read({ icon: "#icon-verified-business" }).blue, false);
  assert.equal(read({}, (f) => delete f.control.attrs.id).profileControl, null);
  const r = read({}, (f) => {
    const n = new f.Node("svg", { "aria-label": "认证账号" }, "", [
      new f.Node("use", { href: "#icon-verified-premium-color" }),
    ]);
    n.parentElement = f.identity;
    f.identity.children.push(n);
  });
  assert.equal(r.blue, null);
});
