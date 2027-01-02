// Plot's types for Survey's settingsSections.js (copied byte for byte; see README.md).
export type SettingsSection = { readonly id: string; readonly label: string; readonly icon: string };
export declare function settingsSections(app: "survey" | "walkthru" | "plot", now?: { signedIn?: boolean; company?: boolean }): SettingsSection[];
export declare function settingsSectionAsked(asked: string | undefined, sections: readonly SettingsSection[]): string;
export declare function settingsSectionByKey(key: string, id: string, sections: readonly SettingsSection[]): string | null;
