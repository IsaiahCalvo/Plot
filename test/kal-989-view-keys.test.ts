import { describe, expect, it } from "vitest";
import { matchesShortcut, type KeyLike, type ShortcutId } from "../src/shell/keymap.ts";
import { shortcutGroups } from "../src/shell/shortcuts.ts";

const press = (key: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods });

/** KAL-989: the keys Survey has for the page and for order (keyboardShortcuts.js). */
describe("Survey's page and order keys", () => {
  const cases: readonly [ShortcutId, KeyLike][] = [
    ["page-down", press("PageDown")],
    ["page-up", press("PageUp")],
    ["first-sheet", press("Home")],
    ["last-sheet", press("End")],
    ["keep-zoom", press("m", { ctrlKey: true })],
    ["forward", press("]", { ctrlKey: true, code: "BracketRight" })],
    ["backward", press("[", { ctrlKey: true, code: "BracketLeft" })],
    // Shift makes them { and } on a US keyboard.
    ["front", press("}", { ctrlKey: true, shiftKey: true, code: "BracketRight" })],
    ["back", press("{", { ctrlKey: true, shiftKey: true, code: "BracketLeft" })],
    ["shortcuts", press("/", { ctrlKey: true })],
  ];
  it.each(cases)("%s answers its key", (id, event) => {
    expect(matchesShortcut(event, id)).toBe(true);
  });

  it("keeps Ctrl+Page Down for the next Page, and Ctrl+] apart from Ctrl+Shift+]", () => {
    expect(matchesShortcut(press("PageDown", { ctrlKey: true }), "page-down")).toBe(false);
    expect(matchesShortcut(press("PageDown", { ctrlKey: true }), "next-sheet")).toBe(true);
    expect(matchesShortcut(press("}", { ctrlKey: true, shiftKey: true, code: "BracketRight" }), "forward")).toBe(false);
  });

  it("lists them all", () => {
    const words = shortcutGroups().flatMap((group) => group.rows.map(([label]) => label));
    for (const label of ["Scroll down one screen", "Scroll up one screen", "First page", "Last page", "Keep this zoom (stop fitting)", "Bring forward", "Send backward", "Bring to front", "Send to back"]) expect(words).toContain(label);
  });
});
