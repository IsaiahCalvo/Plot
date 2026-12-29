// Plot's types for Survey's signedInRequestGuard.js (copied byte for byte; see README.md).
export declare function withSignedInGuard(
  fetchImpl: typeof fetch,
  options: { publicKey: string; readItem: () => string | null; now?: () => number; onHeldBack?: (() => void) | null },
): typeof fetch;
