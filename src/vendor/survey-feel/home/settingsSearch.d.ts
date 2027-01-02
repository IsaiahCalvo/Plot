// Plot's types for Survey's settingsSearch.js (copied byte for byte; see README.md).
import type { SettingsEntry } from "./settingsSections.js";
export declare function searchSettings(text: string, entries: readonly SettingsEntry[]): { results: SettingsEntry[]; elsewhere: SettingsEntry[]; /** What was asked for is outside Settings: say that first. */ away: boolean; typos: boolean };
export declare function nearSettings(text: string, entries: readonly SettingsEntry[]): SettingsEntry[];
export declare function markMatches(label: string, text: string): [string, boolean][];
