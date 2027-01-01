// Plot's types for Survey's kalvoeSharedAuthStorage.js (copied byte for byte; see README.md).
export declare const KALVOE_AUTH_KEY: "kv_sb_auth";
export declare const LEGACY_AUTH_KEY: string;
export type KalvoeBrowser = {
  location?: { hostname?: string };
  document?: { cookie: string };
  localStorage?: Pick<Storage, "getItem" | "setItem" | "removeItem">;
};
export type KalvoeSharedAuthStorage = {
  readSession(): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};
export declare function isKalvoeCookieHost(hostname: string | undefined): boolean;
export declare function createKalvoeSharedAuthStorage(
  browser?: KalvoeBrowser | undefined,
  options?: { legacyKey?: string },
): KalvoeSharedAuthStorage;
