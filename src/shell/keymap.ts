/**
 * Every keyboard shortcut in Plot, in one table. The key handlers match
 * against it (`matchesShortcut`), and every tooltip, menu `<kbd>`, command-line
 * row and the shortcut sheet spell it from it (`keyText`), so a key and its
 * label cannot drift apart. `test/keymap.test.ts` fails when a chord is spelled
 * by hand anywhere else.
 *
 * Bindings use tinykeys' grammar (MIT, jamiebuilds/tinykeys): `<mods>+<key>`,
 * mods `$mod` (Ctrl, or ⌘ on a Mac), `Control`, `Shift`, `Alt`; the key is a
 * `KeyboardEvent.key` (case-insensitive) or a `KeyboardEvent.code`. We match
 * with our own dozen lines rather than ship the library: Plot binds single
 * presses only (typed tool letters go through the command line), and ours
 * reads the event's modifier flags, so a plain object works in the tests.
 * Where Plot always took Ctrl or ⌘ for `$mod`, it still does on every system,
 * but for Ctrl with a letter in a Mac's text field, which edits the text there.
 *
 * Tool letters ("W ↵") are typed commands, not chords: `tool-labels.ts`.
 */

import { isTextEntryTarget } from "../document/history.ts";
import { boundBinding } from "./key-custom.ts";

type Spec = {
  readonly label: string;
  /** Shown and matched; the first is the one a tooltip shows. */
  readonly keys: readonly string[];
  /** Matched but not shown: Backspace for Delete, Shift ? on a US board. */
  readonly also?: readonly string[];
};

export const KEYMAP = {
  "command-line": { label: "Search actions, Blocks and Typicals", keys: ["$mod+k"] },
  undo: { label: "Undo", keys: ["$mod+z"] },
  redo: { label: "Redo", keys: ["$mod+y", "$mod+Shift+z"] },
  save: { label: "Save now", keys: ["$mod+s"] },
  print: { label: "Print", keys: ["$mod+p"] },
  "select-all": { label: "Select all", keys: ["$mod+a"] },
  group: { label: "Group", keys: ["$mod+g"] },
  ungroup: { label: "Ungroup", keys: ["$mod+Shift+g"] },
  copy: { label: "Copy", keys: ["$mod+c"] },
  cut: { label: "Cut", keys: ["$mod+x"] },
  paste: { label: "Paste", keys: ["$mod+v"] },
  "paste-in-place": { label: "Paste in place", keys: ["$mod+Shift+v"] },
  duplicate: { label: "Duplicate", keys: ["$mod+d"] },
  // Survey's order keys.
  forward: { label: "Bring forward", keys: ["$mod+]"], also: ["$mod+BracketRight"] },
  backward: { label: "Send backward", keys: ["$mod+["], also: ["$mod+BracketLeft"] },
  front: { label: "Bring to front", keys: ["$mod+Shift+]"], also: ["$mod+Shift+BracketRight"] },
  back: { label: "Send to back", keys: ["$mod+Shift+["], also: ["$mod+Shift+BracketLeft"] },
  delete: { label: "Delete", keys: ["Delete"], also: ["Backspace"] },
  "edit-text": { label: "Edit text", keys: ["Enter"], also: ["F2"] },
  // Only while typing in a Text box or Callout on the plan (text-edit-bar.ts).
  "text-bold": { label: "Bold", keys: ["$mod+b"] },
  "fit-sheet": { label: "Fit page", keys: ["$mod+0"], also: ["$mod+Digit0", "$mod+Numpad0"] },
  "fit-width": { label: "Fit width", keys: ["$mod+1"], also: ["$mod+Digit1", "$mod+Numpad1"] },
  // Survey's third fit (PDFViewer.jsx): Ctrl+0, 1 and 2 fit the page, its width and its height.
  "fit-height": { label: "Fit height", keys: ["$mod+2"], also: ["$mod+Digit2", "$mod+Numpad2"] },
  "zoom-in": { label: "Zoom in", keys: ["$mod+Equal"], also: ["$mod+Shift+Equal", "$mod+NumpadAdd"] },
  "zoom-out": { label: "Zoom out", keys: ["$mod+Minus"], also: ["$mod+Shift+Minus", "$mod+NumpadSubtract"] },
  "zoom-selection": { label: "Zoom to selection", keys: ["Shift+z"] },
  // Survey's two other ways to select (select-mode.ts); V alone is the box.
  "select-lasso": { label: "Lasso Select", keys: ["Alt+v"], also: ["Alt+KeyV"] },
  "select-text": { label: "Text Select", keys: ["Shift+v"] },
  "erase-partial": { label: "Partial Eraser", keys: ["Shift+e"] },
  hyperlink: { label: "Hyperlink", keys: ["Shift+h"] },
  minimap: { label: "Minimap", keys: ["Shift+m"] },
  find: { label: "Find a Block", keys: ["$mod+f"] },
  "next-sheet": { label: "Next Page", keys: ["Control+PageDown"] },
  "prev-sheet": { label: "Previous Page", keys: ["Control+PageUp"] },
  // Survey's Page Up and Down, Home and End, and Ctrl+M (keyboardShortcuts.js).
  "page-down": { label: "Down one screen", keys: ["PageDown"] },
  "page-up": { label: "Up one screen", keys: ["PageUp"] },
  "first-sheet": { label: "First Page", keys: ["Home"] },
  "last-sheet": { label: "Last Page", keys: ["End"] },
  "keep-zoom": { label: "Keep this zoom (stop fitting)", keys: ["$mod+m"] },
  "next-pane": { label: "Next pane", keys: ["F6"] },
  "prev-pane": { label: "Previous pane", keys: ["Shift+F6"] },
  // F3 is AutoCAD's; Shift+S is Survey's and Walkthru's (#741).
  snap: { label: "Snap on or off", keys: ["F3", "Shift+s"] },
  // AutoCAD's keys. F10 and F11 opened Notes and Schedules; Alt 8 and Alt 4 still do.
  "polar-track": { label: "Polar tracking on or off", keys: ["F10"] },
  ortho: { label: "Ortho on or off", keys: ["F8"] },
  "object-track": { label: "Snap tracking on or off", keys: ["F11"] },
  "left-panel": { label: "Show or hide the panel", keys: ["F7"] },
  "panel-layers": { label: "Layers", keys: ["F9"] },
  "panel-stencil": { label: "Block from the Template", keys: ["/"], also: ["Shift+/"] },
  // Rayon's Alt+1 to Alt+6 and Alt+0: the left panels, in the icon column's order.
  "pane-1": { label: "Pages panel", keys: ["Alt+Digit1"] },
  "pane-2": { label: "Layers panel", keys: ["Alt+Digit2"] },
  "pane-3": { label: "Template panel", keys: ["Alt+Digit3"] },
  "pane-4": { label: "Schedules panel", keys: ["Alt+Digit4"] },
  "pane-5": { label: "Typicals panel", keys: ["Alt+Digit5"] },
  "pane-6": { label: "Closets panel", keys: ["Alt+Digit6"] },
  "pane-7": { label: "Links panel", keys: ["Alt+Digit7"] },
  "pane-8": { label: "Keynotes panel", keys: ["Alt+Digit8"] },
  "pane-9": { label: "Annotations panel", keys: ["Alt+Digit9"] },
  "pane-fold": { label: "Fold the left panel", keys: ["Alt+Digit0"] },
  card: { label: "Go to the card on the right", keys: ["Alt+Enter"] },
  shortcuts: { label: "Keyboard shortcuts", keys: ["Alt+KeyQ", "F1", "?", "$mod+/"], also: ["Shift+?"] },
  "rename-sheet": { label: "Rename", keys: ["F2"] },
  "sheet-earlier": { label: "Move earlier", keys: ["Alt+ArrowUp"], also: ["Alt+ArrowLeft"] },
  "sheet-later": { label: "Move later", keys: ["Alt+ArrowDown"], also: ["Alt+ArrowRight"] },
  // Excel's "Pick From Drop-down List" in a schedule cell (schedule-grid.ts, schedule-link.ts).
  "pick-list": { label: "Pick from list", keys: ["Alt+ArrowDown"] },
  "row-add": { label: "Add a row below", keys: ["$mod+Enter"] },
  // In the Find box's Replace field the same press replaces every hit (find-ui.ts), as in VS Code.
  "replace-all": { label: "Replace all", keys: ["$mod+Enter"] },
  "row-delete": { label: "Delete the row", keys: ["$mod+Delete"], also: ["$mod+Backspace"] },
  // Excel's AutoFilter on or off in a schedule (schedule-grid.ts).
  "grid-filter": { label: "Filter", keys: ["Control+Shift+l"] },
  // Excel's Ctrl+0 and Ctrl+Shift+0 in a schedule: hide the picked columns, show the hidden ones in the pick.
  "grid-hide-columns": { label: "Hide the columns", keys: ["Control+Digit0"] },
  "grid-show-columns": { label: "Show hidden columns", keys: ["Control+Shift+Digit0"] },
  // Excel's Find and Replace in a schedule (Control+H on Windows and Mac), and Shift+F4 to find again. On the plan,
  // Shift+F4 goes to Find's next hit and Ctrl+Shift+F4 to the one before, as Excel finds next and previous.
  "grid-replace": { label: "Find and Replace", keys: ["Control+h"] },
  "find-next": { label: "Find the next match", keys: ["Shift+F4"] },
  "find-prev": { label: "Find the match before", keys: ["$mod+Shift+F4"] },
  // Excel's Repeat: "To repeat something simple, such as a paste operation, press Ctrl+Y or F4" (Microsoft,
  // Undo, redo, or repeat an action). Ctrl+Y stays Plot's Redo; F4 repeats the last entry on the pick.
  "grid-repeat": { label: "Repeat the last entry", keys: ["F4"] },
  // Excel's Ctrl+Minus (Delete) and Ctrl+Shift+Plus (Insert) on the picked rows of a table whose rows
  // are his own (Microsoft, "Keyboard shortcuts in Excel"). After a press on the plan they stay zoom.
  "grid-delete-rows": { label: "Delete the picked rows", keys: ["Control+Minus"] },
  "grid-insert-rows": { label: "Insert rows above", keys: ["Control+Shift+Equal"] },
  // Excel's Paste Special in a schedule.
  "grid-paste-special": { label: "Paste Special", keys: ["Control+Alt+KeyV"] },
  // Excel's Go To (Special) and Alt+; Select visible cells only, in a schedule.
  "grid-go-to": { label: "Go To Special", keys: ["Control+g"], also: ["F5"] },
  "grid-visible-cells": { label: "Select visible cells only", keys: ["Alt+Semicolon"] },
  // Excel's Reapply: the filter tests every row again.
  "grid-reapply": { label: "Reapply the filter", keys: ["Control+Alt+KeyL"] },
  // Excel's New Note / Edit Note on the picked cell.
  "grid-note": { label: "New or edit the cell's note", keys: ["Shift+F2"] },
  "open-menu": { label: "Open the menu", keys: ["ContextMenu"], also: ["Shift+F10"] },
  stop: { label: "Stop, or step back out of a mode", keys: ["Escape"] },
  // Survey's full screen (focusMode.js), its two tab keys and its three measure keys (measureKeys.js).
  "full-screen": { label: "Full screen", keys: ["$mod+Shift+f"] },
  "next-tab": { label: "Next open document", keys: ["Alt+Shift+]"], also: ["Alt+Shift+BracketRight"] },
  "prev-tab": { label: "Previous open document", keys: ["Alt+Shift+["], also: ["Alt+Shift+BracketLeft"] },
  "measure-length": { label: "Length", keys: ["Alt+Shift+KeyL"] },
  "measure-perimeter": { label: "Perimeter", keys: ["Alt+Shift+KeyP"] },
  "measure-area": { label: "Area", keys: ["Alt+Shift+KeyA"] },
  finish: { label: "Finish", keys: ["Space"], also: ["Enter"] },
  "repeat-command": { label: "Repeat the last command", keys: ["Space"] },
} as const satisfies Record<string, Spec>;

export type ShortcutId = keyof typeof KEYMAP;

/** The same press on another keyboard: it works, but listing it says nothing new. */
export const SAME_PRESS: ReadonlySet<string> = new Set(["Shift+?", "Shift+/", "$mod+Shift+Equal", "$mod+Shift+Minus", "$mod+NumpadAdd", "$mod+NumpadSubtract"]);

/** The parts of a keyboard event matching reads. A real `KeyboardEvent` has them. */
export type KeyLike = {
  readonly key: string;
  readonly code?: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  /** Where the press landed, for a key a text field keeps on a Mac. */
  readonly target?: unknown;
};

type Press = { readonly mods: ReadonlySet<string>; readonly key: string };

const APPLE = typeof navigator === "object" && /Mac|iPod|iPhone|iPad/.test(navigator.platform ?? "");

/** How the platform's command key reads: "Ctrl", or "⌘" on a Mac ("Ctrl wheel" zooms). */
export const MOD_TEXT = APPLE ? "⌘" : "Ctrl";

/** Shift in a sentence or a name, written out. */
export const SHIFT_TEXT = "Shift";

/**
 * A sentence that names keys the Windows way ("Ctrl+Z takes it back", "Alt+Down opens a list"),
 * as the platform says them: ⌘Z on a Mac (Apple's style guide writes the symbol against the
 * key). Shift and Alt stay words on every system, as in Survey. Every status line and typed hint passes through here, so no sentence
 * tells a Mac user to press a key his keyboard does not have.
 */
export function platformKeys(text: string, apple: boolean = APPLE): string {
  if (!apple) return text;
  return text
    // A word that is no key ("wheel", "click", "drag") keeps its space: "⌘ wheel", as the Shortcuts list writes it.
    .replace(/\bCtrl ?\+ ?(?=[a-z]{2})/g, "⌘ ")
    .replace(/\bCtrl ?\+ ?(?=\S)/g, "⌘")
    .replace(/\bCtrl (?=[A-Z0-9]\b)/g, "⌘")
    .replace(/\bCtrl\b/g, "⌘");

}

/** tinykeys' `parseKeybinding`, one press: mods split on a `+` after a word, the key last. */
function parse(binding: string): Press {
  const mods = binding.trim().split(/\b\+/);
  const key = mods.pop() ?? "";
  return { mods: new Set(mods), key };
}

const parsed = new Map<string, Press>();

function pressOf(binding: string): Press {
  let press = parsed.get(binding);
  if (!press) parsed.set(binding, (press = parse(binding)));
  return press;
}

/** One press against one event: the key by name or code, and exactly its modifiers. */
export function pressMatches(event: KeyLike, binding: string, apple: boolean = APPLE): boolean {
  const { mods, key } = pressOf(binding);
  const named = key.toUpperCase() === (event.key ?? "").toUpperCase() || key === event.code;
  if (!named) return false;
  const mod = mods.has("$mod");
  const control = mods.has("Control");
  // In a Mac's text field Ctrl with a letter moves the cursor or cuts to the end of the line (Ctrl+K): macOS keeps it.
  if (apple && mod && !event.metaKey && /^[a-z]$/i.test(key) && isTextEntryTarget(event.target)) return false;
  // `$mod` takes Ctrl or ⌘, as Plot always has; `Control` takes Ctrl alone.
  if (mod ? !(event.ctrlKey || event.metaKey) : control ? !event.ctrlKey || event.metaKey : event.ctrlKey || event.metaKey) return false;
  return mods.has("Shift") === event.shiftKey && mods.has("Alt") === event.altKey;
}

/** True when `event` is one of this shortcut's presses. */
export function matchesShortcut(event: KeyLike, id: ShortcutId): boolean {
  const spec: Spec = KEYMAP[id];
  return spec.keys.some((binding) => pressMatches(event, binding)) || (spec.also ?? []).some((binding) => pressMatches(event, binding));
}

const KEY_WORDS: Readonly<Record<string, string>> = {
  Delete: "Del", Backspace: "⌫", Escape: "Esc", Enter: "↵", PageDown: "PgDn", PageUp: "PgUp",
  Equal: "+", Minus: "−", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
};

/** One binding as Plot writes it in a tooltip or a menu, his own key if he changed it: "Ctrl Shift G", "Alt Q", "F3", "Del". */
export function bindingText(binding: string): string {
  const { mods, key } = pressOf(boundBinding(binding));
  const words: string[] = [];
  if (mods.has("$mod")) words.push(MOD_TEXT);
  if (mods.has("Control")) words.push("Ctrl");
  if (mods.has("Alt")) words.push("Alt");
  if (mods.has("Shift")) words.push(SHIFT_TEXT);
  const bare = key.replace(/^(Key|Digit|Numpad)(?=.)/, "");
  words.push(KEY_WORDS[key] ?? (bare.length === 1 ? bare.toUpperCase() : bare));
  return words.join(" ");
}

/** The shortcut as a tooltip or menu shows it: its first key. */
export function keyText(id: ShortcutId): string {
  return bindingText(KEYMAP[id].keys[0]);
}

/** The caps of one binding, each key written out as Survey's list and hints write them: "Ctrl", "Shift", "G". */
const CAP_WORDS: Readonly<Record<string, string>> = {
  Delete: "Delete", Backspace: "Backspace", Escape: "Esc", Enter: "Enter", Space: "Space", PageDown: "Page Down", PageUp: "Page Up",
  Equal: "+", Minus: "-", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", Semicolon: ";", ContextMenu: "Menu",
};

export function keyCaps(binding: string): string[] {
  const { mods, key } = pressOf(boundBinding(binding));
  const caps: string[] = [];
  if (mods.has("$mod")) caps.push(MOD_TEXT);
  if (mods.has("Control")) caps.push("Ctrl");
  if (mods.has("Alt")) caps.push("Alt");
  if (mods.has("Shift")) caps.push("Shift");
  const bare = key.replace(/^(Key|Digit|Numpad)(?=.)/, "");
  caps.push(CAP_WORDS[key] ?? (bare.length === 1 ? bare.toUpperCase() : bare));
  return caps;
}

/** One key of a shortcut in a sentence: "Shift+S also turns it on and off." */
export function keyInWords(id: ShortcutId, index = 0): string {
  const keys = KEYMAP[id].keys as readonly string[];
  return keyCaps(keys[index] ?? keys[0]!).join("+");
}

/** Every shown key of a shortcut, for the shortcut sheet: "Ctrl Y, Ctrl Shift Z". */
export function allKeysText(id: ShortcutId): string {
  return (KEYMAP[id].keys as readonly string[]).map(bindingText).join(", ");
}

export function shortcutLabel(id: ShortcutId): string {
  return KEYMAP[id].label;
}

/**
 * Ctrl+0, 1, 2 and Ctrl +/-: the fit or zoom step a press asks for, or null. The window's handler
 * (main.ts) runs them wherever the keys are, as Survey does, so a press on the tool bar, a tab or the
 * panel no longer leaves Ctrl+0 to the browser's page zoom.
 */
export function viewKey(event: KeyLike): "fit-sheet" | "fit-width" | "fit-height" | "in" | "out" | null {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return null;
  if (matchesShortcut(event, "fit-sheet")) return "fit-sheet";
  if (matchesShortcut(event, "fit-width")) return "fit-width";
  if (matchesShortcut(event, "fit-height")) return "fit-height";
  if (matchesShortcut(event, "zoom-in")) return "in";
  if (matchesShortcut(event, "zoom-out")) return "out";
  return null;
}

/**
 * A press the window answers wherever the cursor is: the view keys, Save, Print, Search actions and Full
 * screen. A field or card that keeps its keys to itself lets these go on. Stopped there, Ctrl+S, Ctrl+P
 * and Ctrl+K opened the browser's own windows instead of Plot's (KAL-1016). None of them types anything.
 */
export function windowKey(event: KeyLike): boolean {
  return viewKey(event) !== null || (["save", "print", "command-line", "full-screen"] as const).some((id) => matchesShortcut(event, id));
}
