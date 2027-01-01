import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/index.ts";
import { headlessNotesSpot } from "../src/agent/notes-settle-cli.ts";
import { notesOverPlan } from "../src/document/notes-off-plan.ts";
import { encodeScanPng } from "../src/document/scan-clean.ts";
import { viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { shownPlacement } from "../src/document/underlay-clip.ts";

/**
 * Tidy round Nov 12 (Clifton, Hoboken): after `sheet plan` placed a plan again with a new crop, the Notes block he
 * had set by hand printed over the plan and its "TO MDF". A hand-set block the plan now runs under is Plot's to
 * place again; one he set on the plan's own page stays his.
 */

const DEMO_PDF = readFileSync(path.resolve(import.meta.dirname, "../scripts/demo/demo-floor-plan.pdf"));
const SIZE = { w: 3024, h: 2160 };
type Action = Parameters<typeof applyAction>[0]["action"];
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const sheetOf = (document: PlotDocument): Sheet => document.sections.find((s) => s.letter === "B")!.sheets[0]!;
const placePdf: Action = { type: "placeUnderlay", sheetId: "B1", fileName: "Plan.pdf", mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(DEMO_PDF), page: 1, pageCount: 1, sourceWidth: SIZE.w, sourceHeight: SIZE.h };
const LEFT_HALF = { x0: 0, y0: 0, x1: SIZE.w / 2, y1: SIZE.h };

/** A job whose plan shows only its left half, with the notes set by hand on the bare paper to its right. */
function job(): PlotDocument {
  let doc = apply(createProject({ name: "Notes Job" }), { type: "createSheet", section: "B", buildingFloor: 1 }, placePdf, { type: "setUnderlayClip", sheetId: "B1", clip: LEFT_HALF });
  if (!sheetOf(doc).notes) doc = apply(doc, { type: "addGeneralNotes", sheetId: "B1" });
  const sheet = sheetOf(doc);
  const view = viewportBoxInches(sheet);
  const shown = shownPlacement(sheet.viewport.underlay!);
  const xIn = Math.min(view.x + shown.xIn + shown.widthIn + 0.5, view.x + view.w - sheet.notes!.widthIn);
  return apply(doc, { type: "moveNotes", sheetId: "B1", xIn, yIn: view.y + 0.5 });
}

describe("a hand-set Notes block when the plan under it changes", () => {
  it("stays his while the plan keeps clear of it", () => {
    const doc = job();
    expect(sheetOf(doc).notes!.placed).toBe(true);
    expect(notesOverPlan(sheetOf(doc))).toBe(false);
    const tighter = apply(doc, { type: "setUnderlayClip", sheetId: "B1", clip: { ...LEFT_HALF, x1: SIZE.w / 3 } });
    expect(sheetOf(tighter).notes!.placed).toBe(true);
  });

  it("goes back to Plot when a wider crop runs the plan under it, in the same undo step", () => {
    const doc = job();
    const wider = apply(doc, { type: "clearUnderlayClip", sheetId: "B1" });
    expect(notesOverPlan(sheetOf(wider))).toBe(true);
    expect(sheetOf(wider).notes!.placed).toBe(false);
    // The spot itself is not touched here: the settle (desk or print) finds the clear paper.
    expect(sheetOf(wider).notes!.xIn).toBe(sheetOf(doc).notes!.xIn);
  });

  it("goes back to Plot when the plan is moved under it", () => {
    const doc = job();
    const moved = apply(doc, { type: "movePlan", sheetId: "B1", dxIn: sheetOf(doc).notes!.widthIn, dyIn: 0 });
    expect(sheetOf(moved).notes!.placed).toBe(false);
  });

  it("stays his when he set it on the plan's page to begin with", () => {
    let doc = job();
    doc = apply(doc, { type: "clearUnderlayClip", sheetId: "B1" });
    const sheet = sheetOf(doc);
    doc = apply(doc, { type: "moveNotes", sheetId: "B1", xIn: sheet.notes!.xIn, yIn: sheet.notes!.yIn });
    expect(sheetOf(doc).notes!.placed).toBe(true);
    const cropped = apply(doc, { type: "setUnderlayClip", sheetId: "B1", clip: { x0: 100, y0: 100, x1: SIZE.w - 100, y1: SIZE.h - 100 } });
    expect(sheetOf(cropped).notes!.placed).toBe(true);
  });
});

describe("the print's notes measure on a cropped picture plan", () => {
  // A picture with line work down its left third and white paper on the rest.
  const W = 600;
  const H = 400;
  const pixels = new Uint8Array(W * H).fill(255);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W / 3; x += 1) if ((x + y) % 6 < 2) pixels[y * W + x] = 0;
  const png = encodeScanPng({ width: W, height: H, channels: 1, pixels });
  const placePng: Action = { type: "placeUnderlay", sheetId: "B1", fileName: "scan.png", mimeType: "image/png", bytesBase64: encodeUnderlayBytes(png), sourceWidth: W, sourceHeight: H };

  it("counts only the part the crop shows", async () => {
    let doc = apply(createProject({ name: "Scan Job" }), { type: "createSheet", section: "B", buildingFloor: 1 }, placePng);
    if (!sheetOf(doc).notes) doc = apply(doc, { type: "addGeneralNotes", sheetId: "B1" });
    const view = viewportBoxInches(sheetOf(doc));
    // A Device halfway down the right side breaks up its blank paper. The north arrow did, before the title block took it (KAL-1019).
    doc = apply(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: view.w - 1, yIn: view.h / 2 });
    const corner = { type: "moveNotes" as const, sheetId: "B1", xIn: view.x + view.w - sheetOf(doc).notes!.widthIn, yIn: view.y, auto: true as const };
    // Whole: the line work fills the left side, so the notes keep to the right.
    const whole = apply(doc, corner);
    const wholeSpot = await headlessNotesSpot(whole, sheetOf(whole));
    expect(wholeSpot === undefined || wholeSpot.xIn > view.x + view.w / 3).toBe(true);
    // Cropped to the white part: the left side is bare paper now, and it is the blanker corner (the Device
    // breaks up the right). Read without the crop, the hidden line work still held the left.
    const cropped = apply(whole, { type: "setUnderlayClip", sheetId: "B1", clip: { x0: W / 3 + 4, y0: 0, x1: W, y1: H } });
    const croppedSpot = await headlessNotesSpot(cropped, sheetOf(cropped));
    expect(croppedSpot?.xIn).toBeLessThan(view.x + 1);
  });
});
