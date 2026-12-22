import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createProject, applyAction, findSheet } from "../src/document/index.ts";
import { renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { placeAtScaleWords } from "../src/sheet/page-picker.ts";
import { carryUnderlayScale } from "../src/document/underlay-carry.ts";
import type { Underlay } from "../src/document/underlay.ts";
import { animateModeStrip } from "../src/shell/mode-strip-motion.ts";

vi.mock("../src/sheet/pdfjs.ts", () => ({ pdfjs: {} }));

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

describe("the \"Place at\" card", () => {
  it("says a CAD plan is drawn full size, and does not name the plan's own scale twice", () => {
    expect(placeAtScaleWords({ printed: "1 1/2\" = 1'-0\"", target: "1\" = 1'-0\"", cad: true })).toBe("This CAD plan is drawn full size. 1\" = 1'-0\" is the largest standard scale that fits the Viewport, and the title block prints it.");
    expect(placeAtScaleWords({ printed: "1/8\" = 1'-0\"", target: "1/8\" = 1'-0\"" })).toBe("This plan says it is drawn at 1/8\" = 1'-0\", and it fits the Viewport at that scale. The title block prints it.");
    expect(placeAtScaleWords({ printed: "1/4\" = 1'-0\"", target: "1/8\" = 1'-0\"" })).toContain("drawn at 1/4\" = 1'-0\". 1/8\" = 1'-0\" is the largest");
  });
});

describe("a plan replaced by a page of another size, its scale kept", () => {
  it("measures the kept scale across the new page, so the plan's own scale still reads right", () => {
    const plan = (width: number, height: number, widthIn: number): Underlay => ({
      source: { kind: "pdf", fileName: "a.pdf", mimeType: "application/pdf", bytesBase64: String(width), page: 1, pageCount: 1, width, height, unit: "pdfUser" },
      placement: { xIn: 0, yIn: 0, widthIn, heightIn: (widthIn * height) / width },
      pageScales: [],
      layerId: "layer-underlay",
    } as unknown as Underlay);
    // 42" wide at 1/8" is 336 ft; the new page is 34" wide, 272 ft at the same scale.
    const old = { ...plan(3024, 2160, 21), pageScales: [{ page: 1, label: "1/16\" = 1'-0\"", paperInPerWorldIn: 21 / 4032, worldInches: 4032, a: { u: 0, v: 0 }, b: { u: 1, v: 0 } }] };
    const kept = carryUnderlayScale(old, plan(2448, 1584, 30), true)!.underlay;
    expect(kept.placement.widthIn).toBeCloseTo(17);
    expect(kept.pageScales[0]!.worldInches).toBeCloseTo(3264);
    expect(kept.pageScales[0]!.paperInPerWorldIn).toBe(21 / 4032);
  });
});
