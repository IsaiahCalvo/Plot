import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { PDFDocument, rgb } from "pdf-lib";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { headlessNotesSpot, settleNotesForIssue } from "../src/agent/notes-settle-cli.ts";
import { applyAction, createProject, parsePlot, serializePlot } from "../src/document/index.ts";
import { fittedNotesHeightIn } from "../src/document/notes-fit.ts";
import { boxIsClear, chooseNotesCorner, markBusy, reshapeNotesInGrid } from "../src/document/notes-spot.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { allSheets, drawingNumber, viewportBoxInches } from "../src/document/sheet.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { underlayDisplayOf } from "../src/document/underlay-display.ts";
import { unmeasuredPlanSteps } from "../src/document/underlay-settle.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";
import { notesSettleKey } from "../src/sheet/notes-settle.ts";
import { notesGrid, NOTES_ROOM_IN } from "../src/sheet/notes-spot.ts";

const root = mkdtempSync(path.join(tmpdir(), "plot-wave12-kvjob-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

/** A 36"x24" PDF drawn in mid-gray line work (like a pre-screened architectural floor plan). */
async function grayPlanPdf(opts: { widthPt?: number; heightPt?: number; clearBottomStripPt?: number } = {}): Promise<Uint8Array> {
  const w = opts.widthPt ?? 2592;
  const h = opts.heightPt ?? 1728;
  const made = await PDFDocument.create();
  const page = made.addPage([w, h]);
  const gray = rgb(0.65, 0.65, 0.65);
  const startY = opts.clearBottomStripPt ?? 0;
  // Draw dense gray room walls across the upper area (including top-right room).
  for (let x = 72; x < w - 72; x += 144) {
    page.drawLine({ start: { x, y: startY + 36 }, end: { x, y: h - 36 }, thickness: 2, color: gray });
  }
  for (let y = startY + 36; y < h - 36; y += 144) {
    page.drawLine({ start: { x: 72, y }, end: { x: w - 72, y }, thickness: 2, color: gray });
  }
  return made.save();
}

async function kvjobBytes(pdfBytes: Uint8Array, widthPt = 2592, heightPt = 1728): Promise<Uint8Array> {
  const pkg = {
    format: "kalvoe.job",
    version: 1,
    sourceApp: "walkthru",
    exportedAt: "2026-11-26T12:00:00Z",
    job: { suiteJobId: "walk-gray-1", name: "South Amboy QA", source: { app: "walkthru", nativeId: "walk-gray-1" } },
    pages: [
      {
        pageId: "P1",
        file: "pages/east-first-floor.pdf",
        pageIndex: 0,
        widthPt,
        heightPt,
        floor: "1",
        title: "east-first-floor",
        source: { app: "walkthru", nativeId: "page-east-1" },
      },
    ],
    items: [],
    annotations: [],
    media: [],
  };
  return zipSync({
    "package.json": strToU8(JSON.stringify(pkg)),
    "pages/east-first-floor.pdf": pdfBytes,
  });
}

describe("#595: imported .kvjob pages measure and settle Contrast", () => {
  it("leaves walk-imported underlays unmeasured so unmeasuredPlanSteps measures Contrast on import or reopen", async () => {
    const pdfBytes = await grayPlanPdf();
    const walk = readWalkFile(await kvjobBytes(pdfBytes));
    const empty = createProject({ name: "From Walkthru" });

    const plan = await planWalkImport(empty, walk);
    const afterWalk = plan.actions.reduce((doc, action) => applyAction({ document: doc, action }), empty);
    const sheetNo = plan.pages[0]!.sheet;
    const imported = allSheets(afterWalk).find((s) => drawingNumber(s.id) === sheetNo)!;
    expect(imported.viewport.underlay).not.toBeNull();
    // Must not stamp measured: true before pixels have been measured.
    expect(underlayDisplayOf(imported.viewport.underlay).measured).toBeUndefined();

    // Round-trip through save/open preserves unmeasured status so F5 reload settles it.
    const reloaded = parsePlot(serializePlot(afterWalk));
    const steps = await unmeasuredPlanSteps(reloaded, async () => ({ look: "line", levels: 0.9 }));
    expect(steps).toHaveLength(1);
    const settled = steps.reduce((doc, action) => applyAction({ document: doc, action }), reloaded);
    const afterSettle = allSheets(settled).find((s) => drawingNumber(s.id) === sheetNo)!;
    expect(underlayDisplayOf(afterSettle.viewport.underlay)).toEqual({
      tone: "faded",
      opacity: 1,
      levels: 0.9,
      measured: true,
    });
    // Already measured: a subsequent reload produces no extra steps.
    expect(await unmeasuredPlanSteps(settled, async () => ({ look: "line", levels: 0.5 }))).toEqual([]);
  });

  it("measures Contrast during CLI import-kvjob so a gray line drawing lands above 0%", async () => {
    const made = (await runCommand(root, ["job", "new", "GrayWalk", "--name", "GrayWalk"])) as { ok: boolean };
    expect(made.ok).toBe(true);
    const file = path.join(root, "gray-walk.kvjob");
    writeFileSync(file, await kvjobBytes(await grayPlanPdf()));
    const res = (await runCommand(root, ["job", "import-kvjob", "GrayWalk", file])) as { ok: boolean };
    expect(res.ok).toBe(true);
    const saved = readPlot(path.join(root, "GrayWalk", "GrayWalk.plt")).document;
    const b02 = allSheets(saved).find((s) => drawingNumber(s.id) === "B02")!;
    const display = underlayDisplayOf(b02.viewport.underlay);
    expect(display.measured).toBe(true);
    expect(display.tone).toBe("faded");
    expect(display.levels ?? 0).toBeGreaterThan(0.5);
  });
});

describe("#596: Notes block moves/reshapes onto clear paper off the imported plan", () => {
  it("reshapeNotesInGrid fits a wider/shorter strip or narrower/taller column onto clear paper and stays null on a full aerial", () => {
    const doc = applyAction({
      document: createProject({ name: "Notes Reshape" }),
      action: { type: "createSheet", section: "B", name: "east-first-floor", buildingFloor: 1 },
    });
    const sheet = allSheets(doc).find((s) => s.id === "B1")!;
    const view = viewportBoxInches(sheet);
    const frame = sheet.notes!;

    // Scenario A: plan covers the sheet except a 1.50 in clear strip at the bottom (too short for 1.76 in default frame,
    // tall enough once widened to 1.5x where fittedNotesHeightIn drops to ~1.30 in).
    const wideGrid = notesGrid(sheet);
    const busyBottom = wideGrid.area.yIn + wideGrid.area.heightIn - 1.50;
    markBusy(
      wideGrid,
      { xIn: wideGrid.area.xIn, yIn: wideGrid.area.yIn, widthIn: wideGrid.area.widthIn, heightIn: busyBottom - wideGrid.area.yIn },
      0.5,
    );
    const initial = chooseNotesCorner(wideGrid, { widthIn: frame.widthIn, heightIn: Math.max(frame.heightIn, NOTES_ROOM_IN) });
    expect(initial.crowded).toBe(true);
    const wideSpot = reshapeNotesInGrid(
      wideGrid,
      view,
      frame,
      (widthIn) => fittedNotesHeightIn({ ...frame, widthIn, manualHeight: false }),
      Math.max(frame.heightIn, NOTES_ROOM_IN),
    );
    expect(wideSpot).not.toBeNull();
    expect(wideSpot!.widthIn).toBeGreaterThan(frame.widthIn);
    expect(wideSpot!.heightIn).toBeLessThan(frame.heightIn);
    // Lands inside the clear bottom strip, off the inked plan above it.
    expect(wideSpot!.yIn).toBeGreaterThanOrEqual(busyBottom - 0.05);

    // Scenario B: plan covers everything except a 4.6 in clear column on the left (too narrow for 6.4 in default frame).
    const narrowGrid = notesGrid(sheet);
    markBusy(
      narrowGrid,
      { xIn: narrowGrid.area.xIn + 4.8, yIn: narrowGrid.area.yIn, widthIn: narrowGrid.area.widthIn - 4.8, heightIn: narrowGrid.area.heightIn },
      0.5,
    );
    const narrowInitial = chooseNotesCorner(narrowGrid, { widthIn: frame.widthIn, heightIn: Math.max(frame.heightIn, NOTES_ROOM_IN) });
    expect(narrowInitial.crowded).toBe(true);
    const narrowSpot = reshapeNotesInGrid(
      narrowGrid,
      view,
      frame,
      (widthIn) => fittedNotesHeightIn({ ...frame, widthIn, manualHeight: false }),
      Math.max(frame.heightIn, NOTES_ROOM_IN),
    );
    expect(narrowSpot).not.toBeNull();
    expect(narrowSpot!.widthIn).toBeLessThan(frame.widthIn);
    expect(boxIsClear(narrowGrid, narrowSpot!)).toBe(true);

    // Scenario C: edge-to-edge aerial photo (no clear paper anywhere) -> returns null so Notes do not hop onto a roof.
    const fullGrid = notesGrid(sheet);
    markBusy(fullGrid, fullGrid.area, 0.5);
    expect(
      reshapeNotesInGrid(
        fullGrid,
        view,
        frame,
        (widthIn) => fittedNotesHeightIn({ ...frame, widthIn, manualHeight: false }),
        Math.max(frame.heightIn, NOTES_ROOM_IN),
      ),
    ).toBeNull();
  });

  it("resizeNotes with auto: true keeps placed: false and never overrides a user-placed Notes block", () => {
    let doc = applyAction({
      document: createProject({ name: "Auto Resize Notes" }),
      action: { type: "createSheet", section: "B", name: "B02", buildingFloor: 1 },
    });
    const sheet = allSheets(doc).find((s) => s.id === "B1")!;
    expect(sheet.notes!.placed).toBe(false);

    // Auto reshape updates width/position while keeping placed: false and manualHeight: false.
    doc = applyAction({
      document: doc,
      action: { type: "resizeNotes", sheetId: "B1", xIn: 14, yIn: 21, widthIn: 12.8, heightIn: 1.3, auto: true },
    });
    const reshaped = allSheets(doc).find((s) => s.id === "B1")!.notes!;
    expect(reshaped.placed).toBe(false);
    expect(reshaped.manualHeight).toBe(false);
    expect(reshaped.widthIn).toBeCloseTo(12.8, 3);

    // Once user moves/resizes by hand (placed: true), auto resizeNotes leaves it alone.
    doc = applyAction({ document: doc, action: { type: "moveNotes", sheetId: "B1", xIn: 10, yIn: 5 } });
    const handPlaced = allSheets(doc).find((s) => s.id === "B1")!.notes!;
    expect(handPlaced.placed).toBe(true);
    doc = applyAction({
      document: doc,
      action: { type: "resizeNotes", sheetId: "B1", xIn: 14, yIn: 21, widthIn: 9.6, heightIn: 1.3, auto: true },
    });
    expect(allSheets(doc).find((s) => s.id === "B1")!.notes!).toEqual(handPlaced);
  });

  it("changes notesSettleKey when Contrast changes and settles Notes off a 36x24 gray plan onto clear paper", async () => {
    const pdfBytes = await grayPlanPdf({ widthPt: 2592, heightPt: 1728, clearBottomStripPt: 144 });
    let doc = applyAction({
      document: createProject({ name: "Full Sheet Plan" }),
      action: { type: "createSheet", section: "B", name: "east-first-floor", buildingFloor: 1 },
    });
    doc = applyAction({
      document: doc,
      action: {
        type: "placeUnderlay",
        sheetId: "B1",
        fileName: "east-first-floor.pdf",
        mimeType: "application/pdf",
        bytesBase64: encodeUnderlayBytes(pdfBytes),
        page: 1,
        pageCount: 1,
        sourceWidth: 2592,
        sourceHeight: 1728,
        measured: false,
      },
    });
    const beforeKey = notesSettleKey(allSheets(doc).find((s) => s.id === "B1")!);
    doc = applyAction({
      document: doc,
      action: { type: "setUnderlayDisplay", sheetId: "B1", display: { tone: "faded", levels: 0.8, measured: true } },
    });
    const afterKey = notesSettleKey(allSheets(doc).find((s) => s.id === "B1")!);
    expect(afterKey).not.toBe(beforeKey);

    // Headless settle moves/reshapes Notes off the inked top-right room into the clear bottom strip.
    const sheetBefore = allSheets(doc).find((s) => s.id === "B1")!;
    const spot = await headlessNotesSpot(doc, sheetBefore);
    expect(spot).toBeDefined();
    expect(spot!.yIn).toBeGreaterThan(18);

    const settled = await settleNotesForIssue(doc);
    const notesAfter = allSheets(settled).find((s) => s.id === "B1")!.notes!;
    expect(notesAfter.yIn).toBeGreaterThan(18);
    expect(notesAfter.placed).toBe(false);
  });
});
