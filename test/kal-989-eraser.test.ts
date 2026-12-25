import { afterEach, describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { chromeState, eraseRadiusIn, resetChromeState, setChromeState, setErasePt } from "../src/shell/chrome-state.ts";
import { renderCommandStackHtml } from "../src/shell/command-bar.ts";

/** The eraser has Survey's Full and Partial, and Survey's size (KAL-989). */
afterEach(resetChromeState);

describe("the eraser's settings", () => {
  it("starts Partial and 20 points wide, as Survey does", () => {
    const html = renderCommandStackHtml({ tool: "erase" });
    expect(html).toMatch(/data-erase-kind="full" aria-pressed="false"/);
    expect(html).toMatch(/data-erase-kind="partial" aria-pressed="true"/);
    // Two icon buttons with Survey's names, Full first.
    expect([...html.matchAll(/data-erase-kind="[a-z]+"[^>]*aria-label="([^"]+)"/g)].map((m) => m[1])).toEqual(["Full Eraser", "Partial Eraser"]);
    expect(html).toMatch(/data-line-open="size"[^>]*>(?:(?!<\/button>).)*20 pt/);
    expect(eraseRadiusIn()).toBeCloseTo(10 / 72);
  });

  it("shows Full once it is picked", () => {
    setChromeState({ eraseWhole: true });
    expect(renderCommandStackHtml({ tool: "erase" })).toMatch(/data-erase-kind="full" aria-pressed="true"/);
  });

  it("keeps the size between 1 and 100, and words that are no number change nothing", () => {
    expect(setErasePt("250")).toBe(100);
    expect(setErasePt("0")).toBe(1);
    expect(setErasePt("36 pt")).toBe(36);
    expect(setErasePt("big")).toBe(36);
    expect(chromeState().erasePt).toBe(36);
  });

  it("a wider eraser takes a line a narrow one passes by", () => {
    const made = applyAction({ document: createProject({ name: "Eraser" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const drawn = applyAction({ document: made, action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } } });
    const swipe = [{ xIn: 3, yIn: 2.4 }, { xIn: 4, yIn: 2.4 }];
    const left = (radiusIn: number) => findSheet(applyAction({ document: drawn, action: { type: "partialErase", sheetId: "B1", path: swipe, radiusIn, whole: true } }), "B1")!.shapes.length;
    expect(left(10 / 72)).toBe(1);
    expect(left(40 / 72)).toBe(0);
  });
});
