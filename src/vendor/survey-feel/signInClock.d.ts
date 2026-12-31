// Plot's types for Survey's signInClock.js (copied byte for byte; see README.md).
export declare function withDeviceClock(fetchImpl: typeof fetch, options?: { now?: () => number }): typeof fetch;
export declare function withRenewedSignIn(
  fetchImpl: typeof fetch,
  options: { publicKey: string; renew: (used: string) => Promise<string | null> | string | null; clock?: () => number },
): typeof fetch;
