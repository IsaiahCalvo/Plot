import { afterEach, describe, expect, it, vi } from "vitest";
import { SAVED_HERE, SAVE_WORD, saveDotClass, saveState, saveWord, setHostedSaveWord, sharedSaveWord, type SaveState } from "../src/shell/contracts.ts";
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

  // KAL-977: a shared job edited with no signal said "Syncing" with nothing on its way.
  it("a shared job waiting to go up says Offline with no signal, Syncing with one", () => {
    let online = false;
    setHostedSaveWord(() => sharedSaveWord(false, online));
    expect(saveWord("saved", false)).toBe("Offline");
    online = true;
    expect(saveWord("saved", true)).toBe("Syncing");
    expect(sharedSaveWord(true, true)).toBe("Synced");
    // Synced or not, a server that can't be reached shows as Offline (Survey 2809).
    expect(sharedSaveWord(true, false)).toBe("Offline");
    setHostedSaveWord(() => undefined);
  });

  // Owner 2026-12-08: the phone chip lost its save word; the dot on your picture is the one save state.
  it("repaints the save dot once per connection event", () => {
    const nav = { onLine: true };
    const win = Object.assign(new EventTarget(), { setInterval: vi.fn(), clearInterval, clearTimeout });
    const desktop = { outerHTML: "" };
    const querySelectorAll = vi.fn((selector: string) => selector === "[data-save-state]" ? [desktop] : []);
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
    expect(renderPhoneChipHtml(null)).not.toContain("save-dot");
    expect(querySelectorAll).toHaveBeenCalledTimes(1);
    expect(saveState.get()).toBe("saved");
    expect(win.dispatchEvent(new Event("beforeunload", { cancelable: true }))).toBe(true);
    setSaveDetailsOpen(true);
    expect(renderSaveStateHtml()).toContain("You are offline. Changes still save to the job file on this computer.");

    nav.onLine = true;
    win.dispatchEvent(new Event("online"));
    expect(desktop.outerHTML).toContain('class="save-details-word">Up to date</span>');
    expect(desktop.outerHTML).toContain("save-dot is-saved");
    expect(querySelectorAll).toHaveBeenCalledTimes(2);
    expect(retry).not.toHaveBeenCalled();

    saveState.set("failed");
    win.dispatchEvent(new Event("online"));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

// KAL-1016: green says the newest save got there, so it waits for that.
describe("the dot of a shared job", () => {
  const dot = (word: string, why: string | null = null) => {
    saveState.set("saved");
    setHostedSaveWord(() => word, () => why);
    const shown = /save-dot (is-[a-z]+)/.exec(renderSaveStateHtml())?.[1];
    setHostedSaveWord(() => undefined);
    return shown;
  };

  it("is green once the file is online, amber on its way or held up", () => {
    expect(dot("Synced")).toBe("is-saved");
    expect(dot("Syncing")).toBe("is-unsaved");
    expect(dot(SAVED_HERE, "Plot couldn't reach its online file store.")).toBe("is-unsaved");
  });

  it("stays green for a job that is only ever on this computer", () => {
    expect(dot(SAVED_HERE)).toBe("is-saved");
  });
});
