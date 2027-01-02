// Plot's types for Survey's settingsSections.js (copied byte for byte; see README.md).
export type SettingsSection = { readonly id: string; readonly group: number; readonly label: string; readonly icon: string; readonly line: string };
export type SettingsEntry = {
  readonly kind: "section" | "setting" | "elsewhere";
  readonly id: string;
  readonly section: string;
  readonly label: string;
  readonly words?: readonly string[];
  /** Needs an account, and nobody is signed in. */
  readonly locked?: boolean;
  readonly where?: string;
};
type App = "survey" | "walkthru" | "plot";
export declare function settingsSections(app: App, now?: { signedIn?: boolean }): SettingsSection[];
export declare function settingsEntries(app: App, now?: { signedIn?: boolean; phone?: boolean }): SettingsEntry[];
export declare function settingLabel(id: string, app?: "survey" | "walkthru" | "plot"): string;
export declare function isSettingsSection(id: string): boolean;
export declare function settingsSectionAsked(asked: string | null | undefined, sections: readonly SettingsSection[]): string;
export declare function settingsSectionByKey(key: string, id: string, sections: readonly SettingsSection[]): string | null;
export declare function settingsSectionIcon(id: string): string | undefined;
