import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createProject, applyAction, findSheet } from "../src/document/index.ts";
import { renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { animateModeStrip } from "../src/shell/mode-strip-motion.ts";

/** KAL-972: getting a floor plan in and looking at it, the things found on screen. */

describe("the Viewport strip's width", () => {
  afterEach(() => vi.unstubAllGlobals());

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

describe("the panel beside a tool that draws nothing", () => {
  it("keeps the Page's settings for Crop plan, Pan and Zoom window, and the next look for a drawing tool", () => {
    const document = applyAction({ document: createProject({ name: "Tools" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const panel = (tool: string) => renderSelectionSectionHtml({ document, sheet: findSheet(document, "B1")!, tool });
    for (const tool of ["cropplan", "pan", "zoomwindow", "move", "offset"]) expect(panel(tool), tool).not.toContain("Next annotation");
    for (const tool of ["line", "spline", "highlighter", "pathway"]) expect(panel(tool), tool).toContain("Next annotation");
    expect(panel("wall")).toContain("Next wall");
  });
});
