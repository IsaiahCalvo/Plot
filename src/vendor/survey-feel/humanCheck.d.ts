// Types for Survey's humanCheck.js (copied byte for byte; see README.md).
type Check = { action?: string; pass?: string; ask?: (about: { action?: string }) => Promise<string> };
export declare const HUMAN_CHECK_PAGE: "https://accounts.kalvoe.com/check";
/** The sign-in server refused a call for want of a pass. */
export declare function wantsHuman(error: unknown): boolean;
export declare function askHuman(options?: { action?: string; page?: string; win?: Window }): Promise<string>;
/** True while a person is at the check. */
export declare function isAskingHuman(): boolean;
/** A check that did not finish answers with an error whose code is "human_check_failed". */
export declare function withHumanCheck<Answer extends { error: unknown }>(call: (pass: string) => Promise<Answer>, options?: Check): Promise<Answer>;
