import { describe, expect, it } from "vitest";
import { heldByMenu } from "../src/shell/menu-keys.ts";

/** With Share or the Menu open, R and P picked a tool on the page behind and Page Down turned it (KAL-1016). */
const menu = { querySelectorAll: () => [] } as unknown as HTMLElement;

function press(key: string, mods: Partial<KeyboardEvent> = {}): { held: boolean; stopped: boolean; browserToo: boolean } {
  const out = { stopped: false, browserToo: false };
  const code = /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : /^\d$/.test(key) ? `Digit${key}` : key;
  const event = {
    key, code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, isComposing: false, ...mods,
    stopImmediatePropagation: () => { out.stopped = true; },
    preventDefault: () => { out.browserToo = true; },
  } as unknown as KeyboardEvent;
  return { held: heldByMenu(event, menu), ...out };
}

describe("keys with a menu of the bars or rails open", () => {
  it("never reach the page behind it", () => {
    for (const [key, mods] of [["r", {}], ["p", {}], ["PageDown", {}], ["Delete", {}], ["2", { altKey: true }], ["ArrowLeft", {}], ["z", { ctrlKey: true }]] as const) {
      expect(press(key, mods), key).toMatchObject({ held: true, stopped: true });
    }
  });

  it("don't wake the browser's own Select all or Find", () => {
    expect(press("a", { ctrlKey: true }).browserToo).toBe(true);
    expect(press("f", { ctrlKey: true }).browserToo).toBe(true);
    // Copy a word, reload and the like are still the browser's.
    expect(press("c", { ctrlKey: true }).browserToo).toBe(false);
  });

  it("still work the menu, save, print and zoom", () => {
    for (const [key, mods] of [["Escape", {}], ["Enter", {}], ["Tab", {}], ["ArrowDown", {}], ["s", { ctrlKey: true }], ["p", { ctrlKey: true }], ["0", { ctrlKey: true }]] as const) {
      expect(press(key, mods), key).toEqual({ held: false, stopped: false, browserToo: false });
    }
  });

  it("are the page's own with no menu open", () => {
    expect(heldByMenu({ key: "r" } as KeyboardEvent, null)).toBe(false);
  });
});
