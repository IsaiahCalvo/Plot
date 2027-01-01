import { beforeEach, describe, expect, it } from "vitest";
import { assignKey, boundBinding, boundChord, canChange, chordOf, eventChord, forgetKeysForTests, letterMeans, meaningOf, pressFor, resetKey, type PressLike } from "../src/shell/key-custom.ts";
import { bindingText, KEYMAP, keyText, matchesShortcut, SAME_PRESS, type ShortcutId } from "../src/shell/keymap.ts";
import { renderShortcutSheetHtml, shortcutGroups } from "../src/shell/shortcuts.ts";
import { steppedTab } from "../src/shell/open-tabs.ts";
import { toolKeyHint } from "../src/shell/tool-labels.ts";
import { annotate, annotateModes, resetAnnotate } from "../src/sheet/annotate-state.ts";
import { finishMeasure } from "../src/sheet/measure-ui.ts";

const press = (key: string, more: Partial<PressLike> = {}): PressLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...more });
const ids = Object.keys(KEYMAP) as ShortcutId[];
const chords = shortcutGroups().flatMap((group) => group.rows.flatMap(([, ways]) => ways.flatMap((way) => (typeof way === "string" ? [chordOf(way)] : []))));

beforeEach(forgetKeysForTests);

describe("every key that works is in the window (E57)", () => {
  it("lists every shortcut in the keymap", () => {
    const missing = ids.flatMap((id) => {
      const spec: { keys: readonly string[]; also?: readonly string[] } = KEYMAP[id];
      return [...spec.keys, ...(spec.also ?? [])].filter((binding) => !SAME_PRESS.has(binding) && !chords.includes(chordOf(binding))).map((binding) => `${id}: ${binding}`);
    });
    expect(missing).toEqual([]);
  });

  it("starts with Survey's sections in Survey's order", () => {
    expect(shortcutGroups().map((group) => group.title).filter((title) => ["Tools", "View", "Search", "Edit", "Selecting", "Drawing", "Measure", "Pages panel", "Document", "Help"].includes(title))).toEqual(["Tools", "View", "Search", "Edit", "Selecting", "Drawing", "Measure", "Pages panel", "Document", "Help"]);
  });
});

describe("how a key is written (E58)", () => {
  it("joins the parts with a plus, puts or between two ways and writes Shift out", () => {
    const html = renderShortcutSheetHtml();
    expect(html).toContain("To change a shortcut, click it, then press the new keys.");
    expect(html).toContain(">Ctrl + Shift + G</button>");
    expect(html).toContain('<span class="keys-or">or</span>');
    expect(html).not.toMatch(/[⇧⌥⌃↵↑↓]/);
    expect(keyText("ungroup")).toBe("Ctrl Shift G");
  });

  it("gives a box only to a key he can change", () => {
    expect(["l", "mod+0", "f3", "shift+z"].every(canChange)).toBe(true);
    expect(["escape", "enter", "space", "delete", "arrowup", "pagedown", "?"].some(canChange)).toBe(false);
  });
});

describe("changing a key", () => {
  const inUse = [{ chord: "mod+s", label: "Save" }, { chord: "mod+0", label: "Fit page" }, { chord: "l", label: "Line" }];

  it("refuses in Survey's words", () => {
    expect(assignKey("mod+0", "mod+s", inUse)).toBe("This key is already used by Save.");
    expect(assignKey("mod+0", "mod+t", inUse)).toBe("This key is used by your browser.");
    expect(assignKey("mod+0", "f9", inUse)).toBe("Press a letter or a key combination.");
    expect(assignKey("escape", "mod+j", inUse)).toBe("This shortcut cannot be changed.");
  });

  it("takes the new key everywhere the old one was shown, and Reset puts it back", () => {
    expect(assignKey("mod+0", "mod+j", inUse)).toBeNull();
    expect(boundChord("mod+0")).toBe("mod+j");
    expect(keyText("fit-sheet")).toBe("Ctrl J");
    expect(meaningOf("mod+j", false)).toBe("mod+0");
    expect(meaningOf("mod+0", false)).toBe("gone");
    expect(renderShortcutSheetHtml()).toContain('aria-label="Reset shortcut for Fit page"');
    expect(resetKey("mod+0", inUse)).toBeNull();
    expect(keyText("fit-sheet")).toBe("Ctrl 0");
  });

  it("will not reset onto a key another shortcut took", () => {
    assignKey("mod+0", "mod+j", inUse);
    expect(assignKey("mod+s", "mod+0", inUse)).toBeNull();
    expect(resetKey("mod+0", inUse)).toBe("The default key is used by another shortcut. Change that shortcut first.");
  });

  it("moves a tool's letter, and the freed letter types again", () => {
    expect(assignKey("l", "i", inUse)).toBeNull();
    expect(letterMeans(press("i"))).toBe("l");
    expect(letterMeans(press("l"))).toBeNull();
    expect(letterMeans(press("r"))).toBe("r");
    expect(toolKeyHint("line")).toBe("I");
  });

  it("leaves a plain letter alone in a field, and still takes a chord there", () => {
    assignKey("mod+0", "y", inUse);
    expect(meaningOf("y", true)).toBeNull();
    expect(meaningOf("y", false)).toBe("mod+0");
    assignKey("mod+s", "mod+j", inUse);
    expect(meaningOf("mod+j", true)).toBe("mod+s");
  });
});

describe("a chord and its press", () => {
  it("reads the key itself under Shift and Alt", () => {
    expect(eventChord(press("}", { shiftKey: true, altKey: true, code: "BracketRight" }))).toBe("alt+shift+]");
    expect(eventChord(press("œ", { altKey: true, code: "KeyQ" }))).toBe("alt+q");
    expect(eventChord(press("Shift", { shiftKey: true }))).toBeNull();
  });

  it("makes a press each handler still knows", () => {
    for (const id of ids) {
      for (const binding of KEYMAP[id].keys as readonly string[]) {
        const chord = chordOf(binding);
        if (canChange(chord)) expect(matchesShortcut(pressFor(chord), id), `${id} ${binding}`).toBe(true);
      }
    }
  });

  it("spells his own key in the keymap's grammar", () => {
    assignKey("mod+0", "mod+shift+=", []);
    expect(boundBinding("$mod+0")).toBe("$mod+Shift+Equal");
    expect(bindingText("$mod+0")).toBe("Ctrl Shift +");
  });
});

describe("Survey's keys Plot did not have", () => {
  it("full screen, the tabs and Measure (E71, E72, E76)", () => {
    expect(matchesShortcut(press("F", { ctrlKey: true, shiftKey: true, code: "KeyF" }), "full-screen")).toBe(true);
    expect(matchesShortcut(press("}", { altKey: true, shiftKey: true, code: "BracketRight" }), "next-tab")).toBe(true);
    expect(matchesShortcut(press("{", { altKey: true, shiftKey: true, code: "BracketLeft" }), "prev-tab")).toBe(true);
    expect(matchesShortcut(press("L", { altKey: true, shiftKey: true, code: "KeyL" }), "measure-length")).toBe(true);
    expect(matchesShortcut(press("P", { altKey: true, shiftKey: true, code: "KeyP" }), "measure-perimeter")).toBe(true);
    expect(matchesShortcut(press("A", { altKey: true, shiftKey: true, code: "KeyA" }), "measure-area")).toBe(true);
  });

  it("steps round the open jobs, Home left out", () => {
    const tabs = ["a", "b", "c"].map((path) => ({ path, name: path }));
    expect(steppedTab(tabs, "a", 1)?.path).toBe("b");
    expect(steppedTab(tabs, "c", 1)?.path).toBe("a");
    expect(steppedTab(tabs, "a", -1)?.path).toBe("c");
    expect(steppedTab(tabs, null, 1)?.path).toBe("a");
    expect(steppedTab(tabs, null, -1)?.path).toBe("c");
    expect(steppedTab([], null, 1)).toBeNull();
  });

  it("closes a perimeter with the side back to the first point", () => {
    resetAnnotate("s");
    annotateModes.measure = "perimeter";
    annotate.points = [{ xIn: 0, yIn: 0 }, { xIn: 3, yIn: 0 }, { xIn: 3, yIn: 4 }];
    expect(finishMeasure()).toBe(true);
    expect(annotate.done).toEqual({ kind: "perimeter", points: [{ xIn: 0, yIn: 0 }, { xIn: 3, yIn: 0 }, { xIn: 3, yIn: 4 }, { xIn: 0, yIn: 0 }] });
    annotateModes.measure = "distance";
    resetAnnotate(null);
  });
});
