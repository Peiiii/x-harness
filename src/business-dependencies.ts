import type { BoundaryRecord } from "./boundary.js";
/** Internal dependencies; only the normal X factory is exported from the root. */
export interface BusinessDependencies {
  originalContentGuard?: import("./types.js").OriginalContentGuard;
  originalSignal?: AbortSignal;
  originalDeadline?: number;
  media?: import("./post-media.js").PostMedia;
  screenshots?: import("./account-screenshots.js").AccountScreenshots;
  platform: BoundaryRecord;
  store: import("./store.js").RoundStore;
  clock?: () => number;
  sleep?: (ms: number) => Promise<void>;
  executor?: BoundaryRecord;
}
