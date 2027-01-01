// Plot's types for Survey's serverReachable.js (copied byte for byte; see README.md).
export type ServerWatch = {
  isGone(): boolean;
  subscribe(fn: () => void): () => void;
  ask(): Promise<void>;
  wrap(fetchImpl: typeof fetch): typeof fetch;
};
export declare function canReachServer(baseUrl: string | undefined, options?: { timeoutMs?: number; fetchImpl?: typeof fetch; online?: boolean }): Promise<boolean>;
export declare function createServerWatch(options?: { check: () => boolean | Promise<boolean>; slowMs?: number; retryMs?: readonly number[] }): ServerWatch;
export declare function onServerBack(fn: () => void, watch?: ServerWatch): () => void;
