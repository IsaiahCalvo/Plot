import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { allKeysText, bindingText, KEYMAP, keyText, matchesShortcut, pressMatches, type KeyLike } from "../src/shell/keymap.ts";
import { isRedoKeyEvent, isUndoKeyEvent } from "../src/document/history.ts";

/**
 * One keymap (src/shell/keymap.ts): the handlers match against it and every
 * tooltip, menu and the shortcut sheet spell it from it. Before it, Redo read
 * "Ctrl Y" in History, "Ctrl ⇧ Z" on the strip; Save read "Ctrl+S" in the
 * menu and "Ctrl S" in the command line; the grid said "Shift Z", the canvas
 * menu "⇧ Z".
 */

function key(part: Partial<KeyLike> & { key: string }): KeyLike {
  return { ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...part };
}

describe("matching a press", () => {
  it("takes Ctrl or ⌘ for $mod, and exactly the modifiers written", () => {
    expect(matchesShortcut(key({ key: "z", ctrlKey: true }), "undo")).toBe(true);
    expect(matchesShortcut(key({ key: "z", metaKey: true }), "undo")).toBe(true);
    expect(matchesShortcut(key({ key: "Z", ctrlKey: true, shiftKey: true }), "undo")).toBe(false);
    expect(matchesShortcut(key({ key: "Z", ctrlKey: true, shiftKey: true }), "redo")).toBe(true);
    expect(matchesShortcut(key({ key: "y", ctrlKey: true }), "redo")).toBe(true);
    expect(matchesShortcut(key({ key: "z", ctrlKey: true, altKey: true }), "undo")).toBe(false);
    expect(matchesShortcut(key({ key: "z" }), "undo")).toBe(false);
  });

  it("reads the physical key when the letter differs (a French board, the numpad)", () => {
    expect(matchesShortcut(key({ key: "à", code: "Digit0", ctrlKey: true }), "fit-sheet")).toBe(true);
    expect(matchesShortcut(key({ key: "=", code: "Equal", ctrlKey: true }), "zoom-in")).toBe(true);
    expect(matchesShortcut(key({ key: "+", code: "Equal", ctrlKey: true, shiftKey: true }), "zoom-in")).toBe(true);
    expect(matchesShortcut(key({ key: "+", code: "NumpadAdd", ctrlKey: true }), "zoom-in")).toBe(true);
    expect(matchesShortcut(key({ key: "-", code: "Minus", ctrlKey: true }), "zoom-out")).toBe(true);
    expect(matchesShortcut(key({ key: "œ", code: "KeyQ", altKey: true }), "shortcuts")).toBe(true);
  });

  it("keeps a typed ? and a shifted / working", () => {
    expect(matchesShortcut(key({ key: "?", shiftKey: true }), "shortcuts")).toBe(true);
    expect(matchesShortcut(key({ key: "/", shiftKey: true }), "panel-stencil")).toBe(true);
    expect(matchesShortcut(key({ key: "/" }), "panel-stencil")).toBe(true);
  });

  it("Control is Ctrl alone: ⌘ PgDn is not the next Sheet", () => {
    expect(matchesShortcut(key({ key: "PageDown", ctrlKey: true }), "next-sheet")).toBe(true);
    expect(matchesShortcut(key({ key: "PageDown", metaKey: true }), "next-sheet")).toBe(false);
  });

  it("Delete and Backspace delete; Shift Delete does not", () => {
    expect(matchesShortcut(key({ key: "Delete" }), "delete")).toBe(true);
    expect(matchesShortcut(key({ key: "Backspace" }), "delete")).toBe(true);
    expect(matchesShortcut(key({ key: "Delete", shiftKey: true }), "delete")).toBe(false);
  });

  it("history's undo and redo predicates are the keymap's", () => {
    expect(isUndoKeyEvent(key({ key: "z", ctrlKey: true }))).toBe(true);
    expect(isRedoKeyEvent(key({ key: "y", ctrlKey: true }))).toBe(true);
    expect(isRedoKeyEvent(key({ key: "z", ctrlKey: true }))).toBe(false);
  });

  it("leaves Ctrl with a letter to a Mac's text field, and nowhere else", () => {
    const field = { tagName: "INPUT", type: "text" };
    const press = (extra: Partial<KeyLike>) => key({ key: "k", ctrlKey: true, target: field, ...extra });
    expect(pressMatches(press({}), "$mod+k", true)).toBe(false);
    expect(pressMatches(press({}), "$mod+k", false)).toBe(true);
    expect(pressMatches(press({ ctrlKey: false, metaKey: true }), "$mod+k", true)).toBe(true);
    expect(pressMatches(press({ target: { tagName: "DIV" } }), "$mod+k", true)).toBe(true);
    expect(pressMatches(press({ key: "0" }), "$mod+0", true)).toBe(true);
  });

  it("parses tinykeys' grammar, a + key included", () => {
    expect(pressMatches(key({ key: "+", ctrlKey: true }), "$mod++")).toBe(true);
  });
});

describe("spelling a shortcut", () => {
  it("writes each the way Plot writes keys", () => {
    expect(keyText("undo")).toBe("Ctrl Z");
    expect(keyText("redo")).toBe("Ctrl Y");
    expect(allKeysText("redo")).toBe("Ctrl Y, Ctrl Shift Z");
    expect(keyText("ungroup")).toBe("Ctrl Shift G");
    expect(keyText("zoom-selection")).toBe("Shift Z");
    expect(keyText("shortcuts")).toBe("Alt Q");
    expect(keyText("snap")).toBe("F3");
    expect(keyText("delete")).toBe("Del");
    expect(keyText("zoom-in")).toBe("Ctrl +");
    expect(keyText("zoom-out")).toBe("Ctrl −");
    expect(keyText("fit-sheet")).toBe("Ctrl 0");
    expect(keyText("next-sheet")).toBe("Ctrl PgDn");
    expect(bindingText("Alt+ArrowUp")).toBe("Alt ↑");
  });

  it("no two shortcuts show the same key", () => {
    const shown = Object.values(KEYMAP).flatMap((spec) => spec.keys as readonly string[]);
    // Space finishes a command or repeats the last one, and Alt+Down moves a Sheet tab later or opens
    // a schedule cell's list (Excel): the same press, read by where he is.
    // Ctrl+Enter adds a row in a grid and replaces all in the Find box's Replace field.
    const byPlace = new Set(["Space", "Alt+ArrowDown", "$mod+Enter"]);
    const dupes = shown.filter((binding, i) => shown.indexOf(binding) !== i && !byPlace.has(binding));
    expect(dupes).toEqual([]);
  });
});

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? sources(full) : full.endsWith(".ts") ? [full] : [];
  });
}

describe("no shortcut is spelled by hand", () => {
  const root = path.resolve(import.meta.dirname, "..", "src");
  const files = sources(root).filter((file) => !file.endsWith(path.join("shell", "keymap.ts")));
  const patterns: readonly [string, RegExp][] = [
    ["a chord in quotes", /["'`](?:Ctrl|⌘|⇧|Alt|Shift)[ +][^"'`$]{1,10}["'`]/],
    ["a literal <kbd>", /<kbd>(?!\$\{)[^<]+<\/kbd>/],
    ["a literal tooltip key", /data-tip-key="(?!\$\{)/],
    ["a literal menu key", /\bkey: "(?:Del|Enter|Esc|F\d{1,2}|\/|\?)"/],
    ["a literal F-key tooltip", /tipAttrs\([^)]*,\s*"F\d{1,2}"/],
  ];
  for (const [what, pattern] of patterns) {
    it(`has no ${what}`, () => {
      const hits = files.flatMap((file) =>
        readFileSync(file, "utf8")
          .split("\n")
          .map((line, i) => ({ line, i }))
          .filter(({ line }) => pattern.test(line) && !/^(\*|\/\/|\/\*)/.test(line.trim()))
          .map(({ line, i }) => `${path.relative(root, file)}:${i + 1}: ${line.trim().slice(0, 100)}`),
      );
      expect(hits).toEqual([]);
    });
  }
});
