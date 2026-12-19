import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clampSheetView, moveSheetView } from "../src/document/sheet-view.ts";
import { historyLabel } from "../src/document/history.ts";
import { KIT_MIN_IN, resizeAbout, resizeAnchorFor } from "../src/sheet/handle-kit.ts";
import { holdFarSide } from "../src/sheet/hold-far-side.ts";

/** Resize audit beside Survey (2026-11-10): an added View resizes, and every box on the paper resizes by one rule. */
const src = (path: string): string => readFileSync(path, "utf8");
const paper = { widthIn: 36, heightIn: 24 };
const least = { widthIn: 1.5, heightIn: 1.5 };

describe("an added View resizes", () => {
  const view = { id: "v", ...clampSheetView(paper, { xIn: 4, yIn: 4, widthIn: 6, heightIn: 4 }) };
  const sheet = { template: { paper }, views: [view] } as never;

  it("writes place and size in one step", () => {
    const next = moveSheetView(sheet, "v", 3, 3.5, { widthIn: 7, heightIn: 4.5 });
    expect(next.views[0]).toMatchObject({ xIn: 3, yIn: 3.5, widthIn: 7, heightIn: 4.5 });
  });

  it("keeps its size on a plain move", () => {
    expect(moveSheetView(sheet, "v", 5, 5).views[0]).toMatchObject({ xIn: 5, yIn: 5, widthIn: 6, heightIn: 4 });
  });

  it("names the undo step for what it was", () => {
    expect(historyLabel({ type: "moveSheetView", sheetId: "B1", viewId: "v", xIn: 1, yIn: 1 } as never)).toBe("Move View");
    expect(historyLabel({ type: "moveSheetView", sheetId: "B1", viewId: "v", xIn: 1, yIn: 1, widthIn: 3, heightIn: 3 } as never)).toBe("Resize View");
  });

  it("wears the shared handles, off while he works inside it", () => {
    const ui = src("src/sheet/sheet-view-ui.ts");
    expect(ui).toMatch(/live \? "" : kitHandlesHtml\(\(handle\) => `data-sheet-view-handle="\$\{handle\}"`/);
    expect(ui).toMatch(/centered: event\.ctrlKey \|\| event\.metaKey \|\| event\.altKey/);
    // The frame no longer clips, or its corner handles would be cut in half.
    expect(src("src/styles/draw.css")).not.toMatch(/\.sheet-view\.is-filled \{\s*overflow: hidden;/);
  });
});

describe("the far side holds", () => {
  const start = { xIn: 10, yIn: 10, widthIn: 6, heightIn: 4 };

  it("stops at the paper's edge without sliding", () => {
    const out = holdFarSide("br", start, { xIn: 10, yIn: 10, widthIn: 40, heightIn: 4 }, paper, false, least);
    expect(out).toEqual({ xIn: 10, yIn: 10, widthIn: 26, heightIn: 4 });
  });

  it("stops at the least size without sliding", () => {
    const out = holdFarSide("br", start, { xIn: 10, yIn: 10, widthIn: 0.2, heightIn: 0.2 }, paper, false, least);
    expect(out).toEqual({ xIn: 10, yIn: 10, widthIn: 1.5, heightIn: 1.5 });
  });

  it("passes through the far corner and grows on the other side (Survey)", () => {
    const out = holdFarSide("br", start, { xIn: 7, yIn: 8, widthIn: 3, heightIn: 2 }, paper, false, least);
    expect(out).toEqual({ xIn: 7, yIn: 8, widthIn: 3, heightIn: 2 });
  });

  it("pins the right and bottom for the top left grabber", () => {
    const out = holdFarSide("tl", start, { xIn: 15.9, yIn: 13.9, widthIn: 0.1, heightIn: 0.1 }, paper, false, least);
    expect(out).toEqual({ xIn: 14.5, yIn: 12.5, widthIn: 1.5, heightIn: 1.5 });
  });

  it("stays on its own side where the paper leaves no room past the pin", () => {
    const top = { xIn: 10, yIn: 0.5, widthIn: 6, heightIn: 4 };
    const out = holdFarSide("br", top, { xIn: 10, yIn: 0, widthIn: 6, heightIn: 0.5 }, paper, false, least);
    expect(out.yIn).toBe(0.5);
    expect(out.heightIn).toBe(1.5);
  });

  it("leaves the axis a side grabber does not drive", () => {
    const out = holdFarSide("mr", start, { xIn: 10, yIn: 10, widthIn: 8, heightIn: 4 }, paper, false, least);
    expect(out).toEqual({ xIn: 10, yIn: 10, widthIn: 8, heightIn: 4 });
  });

  it("holds the middle with Ctrl, Cmd or Alt", () => {
    const out = holdFarSide("br", start, { xIn: 9, yIn: 9.5, widthIn: 8, heightIn: 5 }, paper, true, least);
    expect(out).toEqual({ xIn: 9, yIn: 9.5, widthIn: 8, heightIn: 5 });
  });

  it("is what a placed schedule and an enlarged plan use", () => {
    expect(src("src/sheet/sheet-table-view.ts")).toMatch(/live = holdFarSide\(drag\.handle, drag\.start, next, paper/);
    expect(src("src/sheet/enlarged-plan-bind.ts")).toMatch(/holdFarSide\(handle, local\(box\), local\(next\)/);
  });
});

describe("the shared resize", () => {
  const box = { xIn: 0, yIn: 0, widthIn: 6, heightIn: 4 };
  const anchor = resizeAnchorFor({ handle: "br", box });

  it("Shift follows the bigger move, so the corner stays under the pointer on that axis (Survey)", () => {
    const out = resizeAbout({ handle: "br", box, pointer: { xIn: 9, yIn: 4.2 }, anchor, constrained: true });
    expect(out.widthIn).toBeCloseTo(9, 9);
    expect(out.heightIn).toBeCloseTo(6, 9);
  });

  it("keeps 4 pt, or the start if it was thinner (Survey), and never less than 5% of the start", () => {
    const tiny = { xIn: 0, yIn: 0, widthIn: 0.5, heightIn: 0.02 };
    const out = resizeAbout({ handle: "br", box: tiny, pointer: { xIn: 0, yIn: 0 }, anchor: resizeAnchorFor({ handle: "br", box: tiny }) });
    expect(out.widthIn).toBeCloseTo(KIT_MIN_IN, 9);
    expect(out.heightIn).toBeCloseTo(0.02, 9);
    const big = resizeAbout({ handle: "br", box, pointer: { xIn: 0, yIn: 0 }, anchor });
    expect(big.widthIn).toBeCloseTo(0.3, 9);
  });
});

describe("the live size and the keys", () => {
  it("shows a size chip on a placed schedule, the Note: box, a View and an enlarged plan", () => {
    for (const file of ["sheet-table-view", "notes-handles", "sheet-view-ui", "enlarged-plan-bind"]) expect(src(`src/sheet/${file}.ts`)).toMatch(/showKitSize\(frame, /);
  });

  it("holds the Note: box's middle with Alt too", () => {
    expect(src("src/sheet/notes-handles.ts")).toMatch(/const centered = event\.ctrlKey \|\| event\.metaKey \|\| event\.altKey;/);
  });

  it("puts an enlarged plan back on Esc in a drag", () => {
    expect(src("src/sheet/enlarged-plan-bind.ts")).toMatch(/const onDragEsc = [\s\S]{0,400}placeFrame\(frame, box\);/);
  });
});
