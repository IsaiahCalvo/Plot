// Plot's types for Survey's quickOfflineAuth.js (copied byte for byte; see README.md).
import type { ServerWatch } from "./serverReachable.js";
export declare function withQuickOfflineAuth<T>(
  client: T,
  options: { watch: Pick<ServerWatch, "isGone" | "subscribe">; readSaved: () => { expires_at?: number } | null; now?: () => number; online?: () => boolean | undefined },
): T;
