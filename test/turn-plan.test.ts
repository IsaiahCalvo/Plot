import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";
import { decodeUnderlayBytes } from "../src/document/underlay.ts";
import { shownPlacement } from "../src/document/underlay-clip.ts";
import { planTurnRefusal, turnLikeOld, turnedPdfBytes, turnFitGain } from "../src/document/turn-plan.ts";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";

/**
 * Davion gap 24: Rotate plan 90°. The page turns by /Rotate; the plan and
 * everything on it turn a quarter about the middle of the part that shows.
 */
const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const b1 = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;
const near = (a: number, b: number, d = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(d);

async function turned(doc: PlotDocument, deg: 90 | -90): Promise<PlotDocument> {
  const bytesBase64 = await turnedPdfBytes(b1(doc).viewport.underlay!, deg);
  return applyAction({ document: doc, action: { type: "turnPlan", sheetId: "B1", deg, bytesBase64 } });
}

describe("Rotate plan 90°", () => {
  it("turns the page's /Rotate, so pdf.js, print and plan words all read it turned", async () => {
    const doc = demo();
    const underlay = b1(doc).viewport.underlay!;
    const before = (await PDFDocument.load(decodeUnderlayBytes(underlay.source.bytesBase64))).getPage(underlay.source.page - 1).getRotation().angle;
    const after = await PDFDocument.load(decodeUnderlayBytes(await turnedPdfBytes(underlay, 90)));
    expect(after.getPage(underlay.source.page - 1).getRotation().angle).toBe((before + 90) % 360);
  });

  it("swaps the plan's box about its middle, and a Device turns with it, clockwise", async () => {
    const doc = demo();
    const sheet = b1(doc);
    const was = shownPlacement(sheet.viewport.underlay!);
    const mid = { x: was.xIn + was.widthIn / 2, y: was.yIn + was.heightIn / 2 };
    const device = doc.devices.find((d) => d.placement.kind === "placed" && d.placement.sheetId === "B1")!;
    const p = device.placement as { xIn: number; yIn: number };
    const next = await turned(doc, 90);
    const now = shownPlacement(b1(next).viewport.underlay!);
    near(now.widthIn, was.heightIn);
    near(now.heightIn, was.widthIn);
    near(now.xIn + now.widthIn / 2, mid.x);
    near(now.yIn + now.heightIn / 2, mid.y);
    const u = b1(next).viewport.underlay!.source;
    expect([u.width, u.height]).toEqual([sheet.viewport.underlay!.source.height, sheet.viewport.underlay!.source.width]);
    // Clockwise on the screen (y down): right of the middle goes below it.
    const q = next.devices.find((d) => d.id === device.id)!.placement as { xIn: number; yIn: number };
    near(q.xIn, mid.x - (p.yIn - mid.y));
    near(q.yIn, mid.y + (p.xIn - mid.x));
  });

  it("four quarter turns put everything back, the north arrow included, each one undoable", async () => {
    let doc = demo();
    const start = demo();
    for (let i = 0; i < 4; i += 1) doc = await turned(doc, 90);
    const a = b1(start).viewport.underlay!.placement;
    const b = b1(doc).viewport.underlay!.placement;
    for (const key of ["xIn", "yIn", "widthIn", "heightIn"] as const) near(b[key], a[key], 1e-6);
    for (const d of start.devices) {
      const e = doc.devices.find((x) => x.id === d.id)!;
      if (d.placement.kind !== "placed" || e.placement.kind !== "placed") continue;
      near(e.placement.xIn, d.placement.xIn, 1e-6);
      near(e.placement.yIn, d.placement.yIn, 1e-6);
      expect(e.rotationDeg ?? 0).toBe(d.rotationDeg ?? 0);
    }
    expect(b1(doc).north?.deg ?? 0).toBe(b1(start).north?.deg ?? 0);
  });

  it("a left turn undoes a right turn, and a crop keeps showing the same part", async () => {
    let doc = demo();
    const u = b1(doc).viewport.underlay!;
    doc = applyAction({ document: doc, action: { type: "setUnderlayClip", sheetId: "B1", clip: { x0: u.source.width * 0.1, y0: u.source.height * 0.2, x1: u.source.width * 0.6, y1: u.source.height * 0.9 } } as never });
    const cropped = shownPlacement(b1(doc).viewport.underlay!);
    const right = await turned(doc, 90);
    const shownRight = shownPlacement(b1(right).viewport.underlay!);
    near(shownRight.widthIn, cropped.heightIn, 1e-6);
    near(shownRight.heightIn, cropped.widthIn, 1e-6);
    near(shownRight.xIn + shownRight.widthIn / 2, cropped.xIn + cropped.widthIn / 2, 1e-6);
    near(shownRight.yIn + shownRight.heightIn / 2, cropped.yIn + cropped.heightIn / 2, 1e-6);
    const back = await turned(right, -90);
    expect(b1(back).viewport.underlay!.clip).toEqual(b1(doc).viewport.underlay!.clip);
  });

  it("says why it can't: no plan, or a locked plan Layer", () => {
    const doc = demo();
    const sheet = b1(doc);
    // The desk turns a picture plan too (issue 782); the command line turns one with --by.
    const picture = { ...sheet, viewport: { ...sheet.viewport, underlay: { ...sheet.viewport.underlay!, source: { ...sheet.viewport.underlay!.source, kind: "image" } } } } as never;
    expect(planTurnRefusal(picture, true)).toBeNull();
    expect(planTurnRefusal(picture)).toMatch(/PDF floor plan/);
    expect(planTurnRefusal({ ...sheet, viewport: { ...sheet.viewport, underlay: null } } as never)).toMatch(/no floor plan/);
    expect(planTurnRefusal({ ...sheet, layerStates: [...sheet.layerStates.filter((s) => s.layerId !== sheet.viewport.underlay!.layerId), { layerId: sheet.viewport.underlay!.layerId, hidden: false, locked: true }] } as never)).toMatch(/locked/);
  });

  it("knows when a strip would fit larger turned", () => {
    const sheet = b1(demo());
    const strip = { ...sheet, viewport: { ...sheet.viewport, underlay: { ...sheet.viewport.underlay!, clip: undefined, placement: { xIn: 0, yIn: 0, widthIn: 3, heightIn: 12 } } } } as never;
    expect(turnFitGain(strip, { w: 30, h: 18 })).toBeCloseTo(5 / 3, 5);
    expect(turnFitGain(strip, { w: 18, h: 30 })).toBeLessThan(1);
    void viewportBoxInches;
  });
});

describe("the command line", () => {
  it("plot sheet rotate-plan turns the plan, and device set --at moves a placed Device", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-turn-"));
    try {
      mkdirSync(path.join(root, "Demo"));
      const doc = demo();
      saveNewPlot({ document: doc, path: path.join(root, "Demo", "Demo.plt") });
      const plot = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as Record<string, unknown>;
      };
      const read = () => parsePlot(readFileSync(path.join(root, "Demo", "Demo.plt"), "utf8"));
      const reply = await plot("sheet", "rotate-plan", "Demo", "B01", "--ccw");
      expect(reply.turned).toBe("counterclockwise");
      const u = b1(read()).viewport.underlay!;
      expect([u.placement.widthIn, u.placement.heightIn]).toEqual([b1(doc).viewport.underlay!.placement.heightIn, b1(doc).viewport.underlay!.placement.widthIn]);
      const device = read().devices.find((d) => d.placement.kind === "placed" && d.placement.sheetId === "B1")!;
      await plot("device", "set", "Demo", device.name, "--at", "5,6");
      expect(read().devices.find((d) => d.id === device.id)!.placement).toMatchObject({ xIn: 5, yIn: 6 });
      // The same spot again changes nothing and says so (PR #353); it used to be refused.
      expect(await plot("device", "set", "Demo", device.name, "--at", "5,6")).toMatchObject({ changed: false, note: expect.stringMatching(/at that spot already/) });
      expect(read().devices.find((d) => d.id === device.id)!.placement).toMatchObject({ xIn: 5, yIn: 6 });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("a plan rotated here, then the architect's next issue (KAL-1016)", () => {
  const asInput = (u: { fileName: string; mimeType: string; bytesBase64: string; page: number; pageCount: number; width: number; height: number }) =>
    ({ fileName: u.fileName, mimeType: u.mimeType, bytesBase64: u.bytesBase64, page: u.page, pageCount: u.pageCount, sourceWidth: u.width, sourceHeight: u.height });
  const angleOf = async (bytes: string, page: number) => (await PDFDocument.load(decodeUnderlayBytes(bytes))).getPage(page - 1).getRotation().angle;

  it("comes in rotated the same, in the same place, with its Drawing Scale", async () => {
    const start = demo();
    const file = asInput(b1(start).viewport.underlay!.source);
    for (const deg of [90, -90] as const) {
      const doc = await turned(start, deg);
      const old = b1(doc).viewport.underlay!;
      expect(old.source.turned).toBe(deg === 90 ? 90 : 270);
      const next = await turnLikeOld(old, file);
      expect(await angleOf(next.bytesBase64, old.source.page)).toBe(await angleOf(old.source.bytesBase64, old.source.page));
      const placed = b1(applyAction({ document: doc, action: { type: "placeUnderlay", sheetId: "B1", ...next } }));
      near(placed.viewport.underlay!.placement.xIn, old.placement.xIn);
      near(placed.viewport.underlay!.placement.widthIn, old.placement.widthIn);
      expect(placed.viewport.drawingScale).toBe(old.pageScales[0]!.label);
      expect(placed.viewport.underlay!.source.turned).toBe(old.source.turned);
    }
  });

  it("half a turn reads the page's own /Rotate", async () => {
    const start = demo();
    const file = asInput(b1(start).viewport.underlay!.source);
    const old = b1(await turned(await turned(start, 90), 90)).viewport.underlay!;
    expect(old.source.turned).toBe(180);
    const next = await turnLikeOld(old, file);
    expect(await angleOf(next.bytesBase64, old.source.page)).toBe(await angleOf(old.source.bytesBase64, old.source.page));
    expect([next.sourceWidth, next.sourceHeight]).toEqual([file.sourceWidth, file.sourceHeight]);
  });

  it("half a turn on a picture: the next issue turns, the very same picture or its scan does not", async () => {
    const u = b1(demo()).viewport.underlay!;
    const old = { ...u, source: { ...u.source, kind: "image" as const, fileName: "Plan.png", mimeType: "image/png", bytesBase64: "BBBB", page: 1, pageCount: 1, turned: 180 as const, asScanned: { mimeType: "image/png", bytesBase64: "CCCC" } } };
    const issue = { ...asInput(old.source), bytesBase64: "DDDD" };
    const turn = async (source: { readonly bytesBase64: string }, deg: number): Promise<string> => `${source.bytesBase64}${deg}`;
    expect(await turnLikeOld(old, issue, turn)).toMatchObject({ bytesBase64: "DDDD180", turned: 180, sourceWidth: u.source.width, sourceHeight: u.source.height });
    for (const bytesBase64 of ["BBBB", "CCCC"]) expect(await turnLikeOld(old, { ...issue, bytesBase64 }, turn)).toMatchObject({ bytesBase64, turned: 180 });
    expect(await turnLikeOld(old, { ...issue, sourceWidth: issue.sourceWidth * 1.5 }, turn)).toMatchObject({ bytesBase64: "DDDD" });
  });

  it("leaves a page alone that stands that way already, one of another size, and any plan never rotated", async () => {
    const start = demo();
    const file = asInput(b1(start).viewport.underlay!.source);
    const old = b1(await turned(start, 90)).viewport.underlay!;
    const back = asInput(old.source);
    expect(await turnLikeOld(old, back)).toEqual({ ...back, turned: 90 });
    const other = { ...file, sourceWidth: file.sourceWidth * 1.5 };
    expect(await turnLikeOld(old, other)).toBe(other);
    expect(await turnLikeOld(b1(start).viewport.underlay, file)).toBe(file);
    const full = b1(await turned(await turned(await turned(await turned(start, 90), 90), 90), 90)).viewport.underlay!;
    expect(full.source.turned).toBeUndefined();
  });

  it("keeps how far it is rotated in the saved job, and drops a damaged one", async () => {
    const doc = await turned(demo(), 90);
    const saved = JSON.parse(JSON.stringify(doc)) as PlotDocument;
    expect(b1(parsePlot(JSON.stringify(saved))).viewport.underlay!.source.turned).toBe(90);
    (b1(saved).viewport.underlay!.source as { turned: unknown }).turned = 45;
    expect(b1(parsePlot(JSON.stringify(saved))).viewport.underlay!.source.turned).toBeUndefined();
  });

  it("reads the scale's length off the same line of the plan after a rotate", async () => {
    const start = demo();
    const length = (doc: PlotDocument) => {
      const { source, pageScales } = b1(doc).viewport.underlay!;
      const s = pageScales.find((one) => one.page === source.page)!;
      return Math.hypot((s.b.u - s.a.u) * source.width, (s.b.v - s.a.v) * source.height);
    };
    near(length(await turned(start, 90)), length(start), 1e-6);
    near(length(await turned(start, -90)), length(start), 1e-6);
  });

  it("turns the picture as scanned with a cleaned one, so As scanned stands the same way", async () => {
    const doc = demo();
    const sheet = b1(doc);
    const u = sheet.viewport.underlay!;
    const scan = { ...u, source: { ...u.source, kind: "image" as const, mimeType: "image/png", page: 1, pageCount: 1, unit: "px" as const, asScanned: { mimeType: "image/png", bytesBase64: "AAAA" }, clean: { ground: 0.9, speckIn: 0, darken: 0 } } };
    const at = { ...doc, sections: doc.sections.map((section) => ({ ...section, sheets: section.sheets.map((one) => (one.id === "B1" ? { ...one, viewport: { ...one.viewport, underlay: scan } } : one)) })) } as PlotDocument;
    const next = applyAction({ document: at, action: { type: "turnPlan", sheetId: "B1", deg: 90, bytesBase64: "BBBB", scanBase64: "CCCC" } });
    const back = applyAction({ document: next, action: { type: "restoreUnderlayScan", sheetId: "B1" } });
    expect(b1(back).viewport.underlay!.source.bytesBase64).toBe("CCCC");
  });
});
