import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createProject, applyAction, findSheet } from "../src/document/index.ts";
import { renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { pageStep, placeAtScaleWords } from "../src/sheet/page-picker.ts";
import { carryUnderlayScale } from "../src/document/underlay-carry.ts";
import type { Underlay } from "../src/document/underlay.ts";
import { fits } from "../src/shell/field-kinds.ts";
import { currentDocument } from "../src/shell/contracts.ts";
import { underlayNeedsLook } from "../src/shell/underlay-panel.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { NEXT_STEP_TARGET } from "../src/document/next-step.ts";
import { renderToolBarHtml } from "../src/shell/tool-bar.ts";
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

describe("Set scale's length", () => {
  it("takes feet, inches and metres as they are typed (#927)", () => {
    for (const typed of ["1", "10", "10m", "10 m", "250 cm", "3000 mm", "20'", "10'-6\"", "10 ft"]) expect(fits("real-length", typed), typed).toBe(true);
    expect(fits("real-length", "10 k")).toBe(false);
    expect(fits("length", "10 cm")).toBe(false);
  });
});

describe("the warning that the plan's own scale note is wrong", () => {
  const at = (canvasPerWorld: number) => ({
    viewport: {
      underlay: {
        source: { kind: "pdf", page: 1, width: 891, height: 675 },
        // 40 ft across 10 in of the plan's own page: it was drawn at 1/4".
        pageScales: [{ page: 1, label: "", paperInPerWorldIn: canvasPerWorld, worldInches: 480, a: { u: 0, v: 0 }, b: { u: 720 / 891, v: 0 } }],
      },
    },
  }) as unknown as Sheet;
  it("stays off while the Page prints the plan at the scale it was drawn at, on either paper", () => {
    const clear = currentDocument.provide((() => ({ printPaper: "ansiB" })) as never);
    expect(underlayNeedsLook(at((0.25 / 12) * (24 / 11)))).toBe(false);
    expect(underlayNeedsLook(at((0.125 / 12) * (24 / 11)))).toBe(true);
    clear();
    expect(underlayNeedsLook(at((0.25 / 12) * (12 / 11)))).toBe(false);
  });
});

describe("the Next card's Place the floor plan", () => {
  it("presses a control every Page has, not the empty Viewport's card, which goes with the first Block", () => {
    expect(NEXT_STEP_TARGET.plan).toBe("[data-underlay-proxy]");
    expect(renderToolBarHtml({ tool: "select" } as Parameters<typeof renderToolBarHtml>[0])).toMatch(/<input type="file"[^>]*data-underlay-proxy/);
  });
});

describe("the arrow keys in Place which page?", () => {
  it("go by one left and right, by a row up and down, and up from the top row to the search box", () => {
    const go = (key: string, at: number) => pageStep(key, at, 52, 4);
    expect([go("ArrowDown", 0), go("ArrowDown", 4), go("ArrowUp", 6), go("ArrowRight", 3), go("ArrowLeft", 0)]).toEqual([4, 8, 2, 4, 0]);
    expect(go("ArrowUp", 2)).toBe(-1);
    expect(go("ArrowDown", 50)).toBe(50);
    expect(pageStep("ArrowDown", 7, 10, 4)).toBe(9);
    expect(go("End", 5)).toBeNull();
  });
});
