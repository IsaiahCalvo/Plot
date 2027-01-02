// Plot's types for Survey's settingsConnected.js (copied byte for byte; see README.md).
type Kept = { readonly connected: boolean; readonly email?: string | null };
export type DriveRow = {
  readonly key: "onedrive" | "google-drive";
  readonly provider: string;
  readonly icon: string;
  readonly name: string;
  readonly state: "checking" | "unknown" | "on" | "reconnect" | "none";
  readonly line: string;
  readonly action: "connect" | "disconnect" | "reconnect" | "retry" | null;
  readonly on: boolean;
  readonly bad: boolean;
};
export declare function driveRows(now: {
  drives?: { checking?: boolean; failed?: boolean; microsoft?: Kept; google?: Kept };
  ms?: { linked?: boolean; ranOut?: boolean; unknown?: boolean; checking?: boolean; email?: string };
}): DriveRow[];
export declare function disconnectWords(drive: { readonly name: string }, here?: { savesBack?: boolean }): { title: string; message: string; confirmLabel: string };
