import test from "node:test";
import assert from "node:assert/strict";
import { PlatformCollections } from "../dist/platform-collections.js";
for (const count of [0, 2])
  test(
    "failed expansion retains the exact observed binding and original control error count=" +
      count,
    async () => {
      let initial = 0,
        observations = 0,
        actions = 0;
      const frame = {
        page: "https://x.com/search?q=example",
        accountHandle: "owner",
        alerts: [],
        needsStateCheck: false,
        renderedArticles: 1,
        posts: [
          {
            id: "123",
            author: "writer",
            primary: "/writer/status/123",
            datetime: "2026-12-20T01:00:00Z",
            body: "Partial body",
            needsExpansion: true,
            nativeTimeAnchor: "card-123-time",
            buttons: [{ label: "Show more", disabled: false }],
          },
        ],
      };
      const c = new PlatformCollections({
        ready: async () => {
          initial++;
          return frame;
        },
        observed: async () => {
          observations++;
          return frame;
        },
        browser: {
          act: async (command) => {
            actions++;
            assert.equal(command.operation, "expandPost");
            throw Error("expandPost: DOM语义控件不唯一 count=" + count);
          },
        },
        choose: async () => {},
      });
      const r = await c.collectSources({ maxPages: 1, limit: 1 });
      assert.equal(initial, 1);
      assert.equal(observations, 2);
      assert.equal(actions, 1);
      assert.equal(r.sources.length, 0);
      assert.ok(r.missing.includes("expansion-control-unconfirmed:123"));
      const d = r.readDiagnostics.expansionFailures[0];
      assert.match(d.error, new RegExp("count=" + count));
      assert.equal(d.primary, "/writer/status/123");
      assert.equal(d.nativeTimeAnchor, "card-123-time");
      assert.deepEqual(d.buttons, [{ label: "Show more", disabled: false }]);
      assert.equal(d.body, undefined);
    },
  );
