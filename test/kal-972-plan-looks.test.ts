import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { animateModeStrip } from "../src/shell/mode-strip-motion.ts";

/** KAL-972: getting a floor plan in and looking at it, the things found on screen. */

describe("the Viewport strip's width", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("keeps room for its words after a full paint makes the page tabs again", () => {
    vi.stubGlobal("window", { setTimeout: () => 0, clearTimeout: () => undefined });
    vi.stubGlobal("getComputedStyle", () => ({ columnGap: "8px", paddingLeft: "12px", paddingRight: "2px" }));
    const paint = () => {
      const style = new Map<string, string>();
      const host = { style: { setProperty: (name: string, value: string) => style.set(name, value), getPropertyValue: (name: string) => style.get(name) ?? "" } };
      const rail = { textContent: "A A01 B B01", getBoundingClientRect: () => ({ width: 278 }) };
      const card = { querySelector: (what: string) => (what.includes("rail") ? rail : null) };
      const strip = {
        children: [{ scrollWidth: 373, getBoundingClientRect: () => ({ width: 20 }) }],
        outerHTML: "<div>Viewport</div>",
        parentElement: card,
        closest: () => host,
        classList: { add: () => undefined, remove: () => undefined },
        addEventListener: () => undefined,
      };
      animateModeStrip({ querySelector: () => strip } as unknown as HTMLElement);
      return style.get("--strip-need");
    };
    expect(paint()).toBe("387px");
    // The same strip on a tabs card a full paint just made: no widths on it yet.
    expect(paint()).toBe("387px");
  });
});

describe("the sheet on the desk", () => {
  it("covers the canvas's edge, so no corner shows a notch", () => {
    const css = readFileSync("src/styles/desk.css", "utf8");
    expect(css).toMatch(/\.paper-slot::before \{[^}]*top: -0\.5px;\s*bottom: -0\.5px;/);
  });
});
