// Plot's types for the parts of Survey's settingsSync.js it uses (copied byte for byte; see README.md).
export type SyncWords = { readonly state: "ok" | "waiting" | "offline" | "saving"; readonly label: string; readonly detail: string; readonly canSend: boolean };
export declare function syncWords(now: { online: boolean; waiting: number; sending?: boolean; thing?: string }): SyncWords;
export declare const KEPT_HERE: Readonly<Record<"title" | "hint" | "waiting", string>>;
