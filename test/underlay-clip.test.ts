import { readFileSync } from "node:fs";
import path from "node:path";
import { decodePDFRawStream, PDFDocument, PDFName, PDFRawStream, PDFRef } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, renderIssuePdf, serializePlot, type PlotDocument } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { clipFromPoints, normalizeClip, shownPlacement } from "../src/document/underlay-clip.ts";
import { viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { n, PT_PER_IN, ARCH_D_HEIGHT_PT } from "../src/document/pdf-write.ts";

const DEMO_PDF = readFileSync(path.resolve(import.meta.dirname, "../scripts/demo/demo-floor-plan.pdf"));
const SIZE = { w: 3024, h: 2160 };
type Action = Parameters<typeof applyAction>[0]["action"];
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const place = (extra: Partial<Extract<Action, { type: "placeUnderlay" }>> = {}): Action => ({
  type: "placeUnderlay", sheetId: "B1", fileName: "Plan.pdf", mimeType: "application/pdf",
  bytesBase64: encodeUnderlayBytes(DEMO_PDF), page: 1, pageCount: 1, sourceWidth: SIZE.w, sourceHeight: SIZE.h, ...extra,
});
const sheetOf = (document: PlotDocument): Sheet => document.sections.find((s) => s.letter === "B")!.sheets[0]!;
const job = (): PlotDocument => apply(createProject({ name: "Crop Job" }), { type: "createSheet", section: "B", buildingFloor: 1 }, place());
const CLIP = { x0: 300, y0: 200, x1: 1800, y1: 1400 };

describe("Crop plan (XCLIP) on the floor plan", () => {
  it("orders and clamps a boundary, drops one that is the whole page, refuses a sliver", () => {
    expect(normalizeClip({ x0: 1800, y0: 1400, x1: 300, y1: -50 }, { width: 3024, height: 2160 })).toEqual({ x0: 300, y0: 0, x1: 1800, y1: 1400 });
    expect(normalizeClip({ x0: -10, y0: -10, x1: 4000, y1: 3000 }, { width: 3024, height: 2160 })).toBeNull();
    expect(() => normalizeClip({ x0: 10, y0: 10, x1: 12, y1: 900 }, { width: 3024, height: 2160 })).toThrow("farther apart");
  });

  it("crops without moving the plan, one undo step each way, and the crop survives save and load", () => {
    const before = job();
    const placement = sheetOf(before).viewport.underlay!.placement;
    const cropped = apply(before, { type: "setUnderlayClip", sheetId: "B1", clip: CLIP });
    const underlay = sheetOf(cropped).viewport.underlay!;
    expect(underlay.clip).toEqual(CLIP);
    expect(underlay.placement).toEqual(placement);
    const shown = shownPlacement(underlay);
    expect(shown.xIn).toBeCloseTo(placement.xIn + (300 / 3024) * placement.widthIn, 9);
    expect(shown.widthIn).toBeCloseTo((1500 / 3024) * placement.widthIn, 9);
    const reloaded = parsePlot(serializePlot(cropped));
    expect(sheetOf(reloaded).viewport.underlay!.clip).toEqual(CLIP);
    const cleared = apply(cropped, { type: "clearUnderlayClip", sheetId: "B1" });
    expect(sheetOf(cleared).viewport.underlay!.clip).toBeUndefined();
    expect(() => apply(cleared, { type: "clearUnderlayClip", sheetId: "B1" })).toThrow("has no crop");
  });

  it("opens an older job with no crop, and drops a damaged one", () => {
    const text = serializePlot(job());
    expect(sheetOf(parsePlot(text)).viewport.underlay!.clip).toBeUndefined();
    const damaged = JSON.parse(serializePlot(apply(job(), { type: "setUnderlayClip", sheetId: "B1", clip: CLIP })));
    const walk = (value: unknown): void => {
      if (!value || typeof value !== "object") return;
      const record = value as Record<string, unknown>;
      if (record.clip && typeof record.clip === "object" && "x0" in (record.clip as object)) record.clip = { x0: "a" };
      Object.values(record).forEach(walk);
    };
    walk(damaged);
    expect(sheetOf(parsePlot(JSON.stringify(damaged))).viewport.underlay!.clip).toBeUndefined();
  });

  it("refuses a crop with no plan, or on a locked plan", () => {
    const empty = apply(createProject({ name: "Empty" }), { type: "createSheet", section: "B", buildingFloor: 1 });
    expect(() => apply(empty, { type: "setUnderlayClip", sheetId: "B1", clip: CLIP })).toThrow("Place a floor plan first");
    const layerId = sheetOf(job()).viewport.underlay!.layerId;
    const locked = apply(job(), { type: "setSheetLayerLocked", sheetId: "B1", layerId, locked: true });
    expect(() => apply(locked, { type: "setUnderlayClip", sheetId: "B1", clip: CLIP })).toThrow("locked");
  });

  it("turns two corners picked on the desk into page units, and holds when the plan is moved", () => {
    const underlay = sheetOf(job()).viewport.underlay!;
    const p = underlay.placement;
    const at = (u: number, v: number) => ({ xIn: p.xIn + (u / 3024) * p.widthIn, yIn: p.yIn + (v / 2160) * p.heightIn });
    const clip = clipFromPoints(underlay, at(1800, 1400), at(300, 200));
    expect(normalizeClip(clip, underlay.source)).toEqual({ x0: expect.closeTo(300, 6), y0: expect.closeTo(200, 6), x1: expect.closeTo(1800, 6), y1: expect.closeTo(1400, 6) });
    const moved = apply(job(), { type: "setUnderlayClip", sheetId: "B1", clip: CLIP }, { type: "nudgeUnderlay", sheetId: "B1", xIn: 2, yIn: 3 });
    const after = sheetOf(moved).viewport.underlay!;
    expect(after.clip).toEqual(CLIP);
    expect(shownPlacement(after).xIn).toBeCloseTo(2 + (300 / 3024) * after.placement.widthIn, 9);
  });

  it("sizes and centers the cropped part when placed with a crop, and keeps the crop when the same page is placed again", () => {
    const doc = apply(createProject({ name: "Crop Job" }), { type: "createSheet", section: "B", buildingFloor: 1 }, place({ clip: CLIP }));
    const sheet = sheetOf(doc);
    const view = viewportBoxInches(sheet);
    const shown = shownPlacement(sheet.viewport.underlay!);
    expect(shown.xIn + shown.widthIn / 2).toBeCloseTo(view.w / 2, 6);
    expect(shown.yIn + shown.heightIn / 2).toBeCloseTo(view.h / 2, 6);
    expect(Math.min(view.w - shown.widthIn, view.h - shown.heightIn)).toBeCloseTo(0, 6);
    const again = apply(doc, place());
    expect(sheetOf(again).viewport.underlay!.clip).toEqual(CLIP);
  });

  it("prints only the cropped part: the issued PDF clips the plan's Form to the boundary", async () => {
    const doc = apply(job(), { type: "setUnderlayClip", sheetId: "B1", clip: CLIP });
    const pdf = await PDFDocument.load(await renderIssuePdf(doc));
    const node = pdf.getPage(0).node;
    const stream = pdf.context.lookup(node.get(PDFName.of("Contents")) as PDFRef) as PDFRawStream;
    const page = new TextDecoder("latin1").decode(decodePDFRawStream(stream).decode());
    const sheet = sheetOf(doc);
    const view = viewportBoxInches(sheet);
    const s = shownPlacement(sheet.viewport.underlay!);
    const x = view.x + s.xIn, y = view.y + s.yIn;
    const clip = `${n(x * PT_PER_IN)} ${n(ARCH_D_HEIGHT_PT - (y + s.heightIn) * PT_PER_IN)} ${n(s.widthIn * PT_PER_IN)} ${n(s.heightIn * PT_PER_IN)} re W n`;
    expect(page).toContain(clip);
    expect(page.indexOf(clip)).toBeLessThan(page.indexOf("/UL1 Do"));
  });
});
