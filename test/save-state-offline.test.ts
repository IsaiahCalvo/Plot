import { afterEach, describe, expect, it, vi } from "vitest";
import { SAVE_WORD, saveDotClass, saveState, saveWord, type SaveState } from "../src/shell/contracts.ts";
import { renderPhoneChipHtml } from "../src/shell/phone-bar.ts";
import { configureSaveGuard } from "../src/shell/save-guard.ts";
import { renderSaveStateHtml, setSaveDetailsOpen } from "../src/shell/title-bar.ts";

afterEach(() => {
  setSaveDetailsOpen(false);
  saveState.set("saved");
  vi.unstubAllGlobals();
});

describe("offline save display", () => {
  it("shows Offline only for a saved job and keeps every other state", () => {
    expect(saveWord("saved", false)).toBe("Offline");
    expect(saveDotClass("saved", false)).toBe("is-unsaved");
    expect(saveWord("saved", true)).toBe("Up to date");
    expect(saveDotClass("saved", true)).toBe("is-saved");
    const otherStates: SaveState[] = ["saving", "unsaved", "failed", "conflict", "readonly"];
    for (const state of otherStates) {
      expect(saveWord(state, false)).toBe(SAVE_WORD[state]);
      expect(saveDotClass(state, false)).toBe(saveDotClass(state, true));
    }
  });

  it("repaints the desktop and phone chips once per connection event", () => {
    const nav = { onLine: true };
    const win = Object.assign(new EventTarget(), { setInterval: vi.fn(), clearInterval, clearTimeout });
    const desktop = { outerHTML: "" };
    const dot = { className: "", classList: { contains: (name: string) => name === "save-dot" } };
    const phone = { textContent: "", previousElementSibling: dot };
    const querySelectorAll = vi.fn((selector: string) => selector === "[data-save-state]" ? [desktop] : [phone]);
    const doc = Object.assign(new EventTarget(), { querySelectorAll });
    vi.stubGlobal("navigator", nav);
    vi.stubGlobal("window", win);
    vi.stubGlobal("document", doc);
    const retry = vi.fn();
    const deps = {
      retry,
      flush: async () => {},
      reopen: async () => {},
      adopt: vi.fn(),
      current: () => null,
      toast: vi.fn(),
      follow: vi.fn(),
      rebase: vi.fn(),
    };
    configureSaveGuard({ ...deps, retry: vi.fn() });
    configureSaveGuard(deps);

    nav.onLine = false;
    win.dispatchEvent(new Event("offline"));
    expect(desktop.outerHTML).toContain('data-tip="Offline"');
    expect(desktop.outerHTML).toContain("save-dot is-unsaved");
    expect(phone.textContent).toBe("Offline");
    expect(dot.className).toBe("save-dot is-unsaved");
    expect(renderPhoneChipHtml(null)).toContain('class="phone-chip-save">Offline</span>');
    expect(querySelectorAll).toHaveBeenCalledTimes(2);
    expect(saveState.get()).toBe("saved");
    expect(win.dispatchEvent(new Event("beforeunload", { cancelable: true }))).toBe(true);
    setSaveDetailsOpen(true);
    expect(renderSaveStateHtml()).toContain("You are offline. Changes still save to the job file on this computer.");

    nav.onLine = true;
    win.dispatchEvent(new Event("online"));
    expect(desktop.outerHTML).toContain('class="save-details-word">Up to date</span>');
    expect(desktop.outerHTML).toContain("save-dot is-saved");
    expect(phone.textContent).toBe("Up to date");
    expect(dot.className).toBe("save-dot is-saved");
    expect(querySelectorAll).toHaveBeenCalledTimes(4);
    expect(retry).not.toHaveBeenCalled();

    saveState.set("failed");
    win.dispatchEvent(new Event("online"));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
