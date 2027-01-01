// Plot's types for the parts of Survey's newImport.js it uses (copied byte for byte; see README.md).
export type OtherAppWork = Readonly<Record<string, boolean>>;
export type KnownWork = { apps: OtherAppWork; at: number };
type Store = Pick<Storage, "getItem" | "setItem"> | null;
export declare function driveWord(state: { signedIn: boolean; connected: boolean | null }): "Sign in" | "Connect" | null;
export declare function knownWork(storage: Store, userId: string | null | undefined): KnownWork | null;
export declare function keepWork(storage: Store, userId: string | null | undefined, apps: OtherAppWork, now?: number): KnownWork;
export declare function workIsStale(known: KnownWork | null, names: readonly string[], now?: number): boolean;
