import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const set = new Map<string, string>();
const width = (): string => set.get("--w-left-rail") ?? "320px";
const page = (innerWidth: number): void => {
  const style = { setProperty: (name: string, value: string) => set.set(name, value), removeProperty: (name: string) => set.delete(name) };
  vi.stubGlobal("document", { documentElement: { style }, querySelector: () => null, querySelectorAll: () => [] });
  vi.stubGlobal("window", { innerWidth });
};

describe("the Libraries tab's wider panel", () => {
  beforeEach(() => {
    vi.resetModules();
    set.clear();
    page(1440);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("takes its width as the tab shows, and gives it back for another panel", async () => {
    const { setLibraryTab, syncLibraryRoom } = await import("../src/shell/panel-resize.ts");
    syncLibraryRoom(true, true);
    expect(width()).toBe("320px");
    setLibraryTab(true);
    syncLibraryRoom(true, true);
    expect(width()).toBe("523px");
    // A paint in between changes nothing: no step back to 320 and out again.
    syncLibraryRoom(true, true);
    expect(width()).toBe("523px");
    // Layers opens in its place, then Template again with its tab as it was.
    syncLibraryRoom(false, true);
    expect(width()).toBe("320px");
    syncLibraryRoom(true, true);
    expect(width()).toBe("523px");
  });

  it("never covers the canvas in a small window", async () => {
    page(900);
    const { setLibraryTab, syncLibraryRoom } = await import("../src/shell/panel-resize.ts");
    setLibraryTab(true);
    syncLibraryRoom(true, true);
    expect(width()).toBe("392px");
  });
});
