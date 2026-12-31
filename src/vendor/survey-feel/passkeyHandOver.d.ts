// Types for the app's side of Survey's passkeyHandOver.js (copied byte for byte; see README.md).
export type PasskeyAnswer = { refreshToken: string; cancelled?: undefined } | { cancelled: true; refreshToken?: undefined };
export declare const PASSKEY_PAGE: "https://accounts.kalvoe.com/passkey";
export declare function askForPasskey(ask: { app: "survey" | "walkthru" | "plot"; back: string; page?: string; random?: (count: number) => ArrayLike<number> }): {
  url: string;
  /** Throws when the answer is not to this ask. */
  read(address: string): PasskeyAnswer;
};
