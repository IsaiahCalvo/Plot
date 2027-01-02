/**
 * What Settings' pages share (KAL-1088): the one note at the top of the page on screen, the way to draw that page
 * again, the way to another setting, and what each setting is set to. The window (settings-window.ts) fills it in.
 */
type Frame = {
  /** The section on screen, or null while Settings is shut. */
  readonly section: () => string | null;
  /** Draws the section on screen again, in place. */
  readonly paint: () => void;
  readonly go: (section: string, setting: string) => void;
  readonly close: () => void;
  /** The words beside the sections may have changed. */
  readonly refresh: () => void;
};

const SHUT: Frame = { section: () => null, paint: () => {}, go: () => {}, close: () => {}, refresh: () => {} };
let frame = SHUT;
let note: { readonly words: string; readonly bad: boolean } | null = null;
const values = new Map<string, string>();

export function provideSettingsFrame(next: Frame | null): void {
  frame = next ?? SHUT;
  values.clear();
}

export const settingsNote = (): typeof note => note;
export const clearSettingsNote = (): void => {
  note = null;
};

/** Draw a page again if it is the one on screen; with no name, whichever is. */
export function drawSettings(section = ""): void {
  if (frame.section() !== null && (!section || frame.section() === section)) frame.paint();
}

export const settingsOn = (section: string): boolean => frame.section() === section;
export const goToSettings = (section: string, setting = ""): void => frame.go(section, setting);
export const closeSettings = (): void => frame.close();

function tell(words: string, bad: boolean): void {
  note = words ? { words, bad } : null;
  drawSettings();
  if (note && typeof document !== "undefined") document.querySelector<HTMLElement>(".kvset-page > .kvset-note")?.scrollIntoView?.({ block: "nearest" });
}
/** What went well. No words takes the note away. */
export const sayInSettings = (words: string): void => tell(words, false);
/** What went wrong, in view at the top of the page. */
export const failInSettings = (words: string): void => tell(words, true);

/** What the server said a setting is set to, for the search and the phone's list. */
export function showSettingValue(setting: string, value: string): void {
  if (values.get(setting) === value) return;
  values.set(setting, value);
  frame.refresh();
}
export const settingValue = (setting: string): string => values.get(setting) ?? "";
