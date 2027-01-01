import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { bindCommandLine, openCommandLine } from "../src/shell/command-line.ts";
import { registerCommand } from "../src/shell/command-registry.ts";
import { CHROME_SURFACES } from "../src/shell/layout.ts";

describe("command-line click isolation (#586) and Save now (#579)", () => {
  it("stops propagation and prevents default when clicking a Ctrl+K command row (#586)", () => {
    const captureListeners = new Map<string, ((event: any) => void)[]>();
    const bubbleListeners = new Map<string, ((event: any) => void)[]>();
    const prevWindow = (globalThis as any).window;
    const prevDocument = (globalThis as any).document;
    const prevElement = (globalThis as any).Element;

    class FakeElement {
      dataset: Record<string, string>;
      matchesMap: Record<string, FakeElement | null>;
      constructor(dataset: Record<string, string>, matchesMap: Record<string, FakeElement | null> = {}) {
        this.dataset = dataset;
        this.matchesMap = matchesMap;
      }
      closest(selector: string): FakeElement | null {
        for (const [key, val] of Object.entries(this.matchesMap)) {
          if (selector.includes(key)) return val;
        }
        return null;
      }
    }

    (globalThis as any).Element = FakeElement;
    (globalThis as any).window = {};
    (globalThis as any).document = {
      addEventListener(type: string, fn: (event: any) => void, capture?: boolean) {
        const bucket = capture ? captureListeners : bubbleListeners;
        bucket.set(type, [...(bucket.get(type) ?? []), fn]);
      },
      querySelector: () => null,
    };

    try {
      const ran = vi.fn();
      registerCommand({ id: "test-keynote-pick", label: "Test Keynote", icon: "marker", run: ran });
      bindCommandLine();
      openCommandLine("test");

      const row = new FakeElement({ commandId: "test-keynote-pick" });
      row.matchesMap["[data-command-id]"] = row;
      row.matchesMap["[data-command-line]"] = row;

      const clickEvent = {
        target: row,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
        stopImmediatePropagation: vi.fn(),
      };
      for (const fn of captureListeners.get("click") ?? []) fn(clickEvent);
      expect(ran).toHaveBeenCalledTimes(1);
      expect(clickEvent.preventDefault).toHaveBeenCalledTimes(1);
      expect(clickEvent.stopPropagation).toHaveBeenCalledTimes(1);
      expect(clickEvent.stopImmediatePropagation).toHaveBeenCalledTimes(1);

      const pointerEvent = { target: row, stopPropagation: vi.fn() };
      for (const fn of bubbleListeners.get("pointerdown") ?? []) fn(pointerEvent);
      expect(pointerEvent.stopPropagation).toHaveBeenCalledTimes(1);
      expect(CHROME_SURFACES).toContain(".command-line");
    } finally {
      (globalThis as any).window = prevWindow;
      (globalThis as any).document = prevDocument;
      (globalThis as any).Element = prevElement;
    }
  });

  it("handles Ctrl+S directly via saveNow before text-entry early returns and stays in the job (#579)", () => {
    const src = readFileSync(path.resolve("src/main.ts"), "utf8");
    const saveKeyAt = src.indexOf('if (matchesShortcut(event, "save"))');
    const inputGuardAt = src.indexOf("if (event.target instanceof HTMLInputElement");
    expect(saveKeyAt).toBeGreaterThan(-1);
    expect(inputGuardAt).toBeGreaterThan(saveKeyAt);
    const saveBlock = src.slice(saveKeyAt, saveKeyAt + 200);
    expect(saveBlock).toContain("event.preventDefault()");
    expect(saveBlock).toContain("event.stopPropagation()");
    expect(saveBlock).toContain("saveNow()");
    expect(saveBlock).not.toContain("#save-plot");

    const fnAt = src.indexOf("function saveNow(): void");
    expect(fnAt).toBeGreaterThan(-1);
    const fnBody = src.slice(fnAt, fnAt + 500);
    expect(fnBody).toContain('persistOpen("Saved")');
    expect(fnBody).not.toContain("openPlotsDialog");
    expect(fnBody).not.toContain("state.document = null");
  });
});
