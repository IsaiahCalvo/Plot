// Plot's types for Survey's settingsWindow.js (copied byte for byte; see README.md).
import type { SettingsEntry, SettingsSection } from "./settingsSections.js";
export type SettingsWord = string | { readonly text: string; readonly bad?: boolean };
export type SettingsFrame = {
  /** Where the app draws the section on screen. */
  readonly page: HTMLElement;
  show(section: string, setting?: string): void;
  update(next: { sections?: readonly SettingsSection[]; entries?: readonly SettingsEntry[] }): void;
  refresh(): void;
  back(): boolean;
  escape(): boolean;
  focus(): void;
  destroy(): void;
};
export declare function settingsIcon(icon: { readonly box: string; readonly body: string }, size: number): SVGElement;
export declare function mountSettings(root: HTMLElement, o: {
  app: "survey" | "walkthru" | "plot";
  sections: readonly SettingsSection[];
  entries: readonly SettingsEntry[];
  icon: (name: string, size: number) => SVGElement;
  shown: string;
  asked?: boolean;
  onSection: (id: string) => void;
  onClose: () => void;
  value?: (setting: string) => SettingsWord;
  state?: (section: string) => SettingsWord;
  /** The icon of a section that is not listed: a result that needs an account. */
  sectionIcon?: (section: string) => string | undefined;
  signIn?: () => void;
}): SettingsFrame;
