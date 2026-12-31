import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  applyCalibrationToUnderlay,
  createProject,
  drawingScaleLabel,
  encodeUnderlayBytes,
  formatDrawingScale,
  openPlot,
  parseWorldInches,
  resolveScalePages,
  savePlot,
  viewportBoxInches,
} from "../src/document/index.ts";
import { makePdfPage, makePng } from "./underlay-fixtures.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-scale-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function projectWithSheet() {
  return applyAction({
    document: createProject({ name: "Adelphi Site" }),
    action: { type: "createSheet", section: "B" },
  });
}

function placePng(document = projectWithSheet()) {
  return applyAction({
    document,
    action: {
      type: "placeUnderlay",
      sheetId: "B1",
      fileName: "earth.png",
      mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })),
      sourceWidth: 48,
      sourceHeight: 32,
    },
  });
}

function placePdf(input?: { extraPage?: boolean; pageCount?: number }) {
  const pdf = makePdfPage({ text: "PLAN", extraPage: input?.extraPage });
  return applyAction({
    document: projectWithSheet(),
    action: {
      type: "placeUnderlay",
      sheetId: "B1",
      fileName: "architect.pdf",
      mimeType: "application/pdf",
      bytesBase64: encodeUnderlayBytes(pdf),
      sourceWidth: 300,
      sourceHeight: 200,
      page: 1,
      pageCount: input?.pageCount ?? (input?.extraPage ? 2 : 1),
    },
  });
}

describe("typed length and Drawing Scale labels", () => {
  it("reads feet, inches, and 10'-6\" and rejects bad lengths", () => {
    expect(parseWorldInches("20")).toBe(240);
    expect(parseWorldInches("20'")).toBe(240);
    expect(parseWorldInches("10'-6\"")).toBe(126);
    expect(parseWorldInches("10 ft 6 in")).toBe(126);
    expect(parseWorldInches("6\"")).toBe(6);
    expect(parseWorldInches("12 in")).toBe(12);
    for (const ten of ["10m", "10 m", "10 meters", "1000 cm", "10000mm"]) expect(parseWorldInches(ten)).toBeCloseTo(393.7008, 3);
    expect(() => parseWorldInches("")).toThrow(/length/i);
    expect(() => parseWorldInches("0")).toThrow(/above 0/);
    expect(() => parseWorldInches("-10'")).toThrow(/above 0/);
    expect(() => parseWorldInches("nope")).toThrow(/20'/);
  });

  it("uses one architectural / feet-and-inches convention", () => {
    // 2026-10-04: a Drawing Scale reads true on 11x17, and the canvas is 24/11 of the printed sheet.
    expect(formatDrawingScale((1 / 8 / 12) * (24 / 11))).toBe(`1/8" = 1'-0"`);
    expect(formatDrawingScale((1 / 4 / 12) * (24 / 11))).toBe(`1/4" = 1'-0"`);
    expect(formatDrawingScale((1 / 120) * (24 / 11))).toBe(`1" = 10'-0"`);
    expect(formatDrawingScale((1 / 96) * (24 / 11))).toBe(`1/8" = 1'-0"`);
    expect(formatDrawingScale((1 / (47 * 12)) * (24 / 11))).toBe(`1" = 47'-0"`);
    expect(formatDrawingScale((1 / 14.75) * (24 / 11))).toBe(`1" = 1'-2 3/4"`);
  });
});

describe("calibrate Drawing Scale", () => {
  it("sets Drawing Scale from two points and a typed length", () => {
    const placed = placePng();
    const before = placed.sections[1]?.sheets[0];
    const calibrated = applyAction({
      document: placed,
      action: {
        type: "calibrateDrawingScale",
        sheetId: "B1",
        a: { xIn: 2, yIn: 2 },
        b: { xIn: 3, yIn: 2 },
        length: "8'",
        apply: { kind: "thisPage" },
      },
    });
    const sheet = calibrated.sections[1]?.sheets[0];
    // Arch D prints the 11x17 page 2x (Nov 3): one canvas inch is 11/12 in there.
    expect(drawingScaleLabel(sheet!, "arch-d")).toBe(`1" = 8'-8 3/4"`);
    // 2026-10-04: the stored words are the 11x17 scale; one canvas inch prints 11/24 in on 11x17.
    expect(sheet?.viewport.drawingScale).toBe(`1" = 17'-5 1/2"`);
    expect(sheet?.viewport.underlay?.pageScales).toHaveLength(1);
    expect(sheet?.viewport.underlay?.pageScales[0]?.page).toBe(1);
    expect(sheet?.titleBlock).toEqual(before?.titleBlock);
    expect(sheet?.template.paper).toEqual({ name: "Arch D", widthIn: 36, heightIn: 24 });
    expect(viewportBoxInches(sheet!)).toEqual(viewportBoxInches(before!));
  });

  it("copies this page, all pages, or a typed range onto the PDF", () => {
    const placed = placePdf({ extraPage: true, pageCount: 4 });
    const thisPage = applyAction({
      document: placed,
      action: {
        type: "calibrateDrawingScale",
        sheetId: "B1",
        a: { xIn: 1, yIn: 1 },
        b: { xIn: 2, yIn: 1 },
        length: "10'",
        apply: { kind: "thisPage" },
      },
    });
    expect(thisPage.sections[1]?.sheets[0]?.viewport.underlay?.pageScales.map((scale) => scale.page)).toEqual([1]);

    const allPages = applyAction({
      document: placed,
      action: {
        type: "calibrateDrawingScale",
        sheetId: "B1",
        a: { xIn: 1, yIn: 1 },
        b: { xIn: 2, yIn: 1 },
        length: "10'",
        apply: { kind: "allPages" },
      },
    });
    expect(allPages.sections[1]?.sheets[0]?.viewport.underlay?.pageScales.map((scale) => scale.page)).toEqual([
      1, 2, 3, 4,
    ]);
    expect(allPages.sections[1]?.sheets[0]?.viewport.underlay?.source.page).toBe(1);

    const range = applyAction({
      document: placed,
      action: {
        type: "calibrateDrawingScale",
        sheetId: "B1",
        a: { xIn: 1, yIn: 1 },
        b: { xIn: 2, yIn: 1 },
        length: "10'",
        apply: { kind: "range", from: 2, to: 3 },
      },
    });
    expect(range.sections[1]?.sheets[0]?.viewport.underlay?.pageScales.map((scale) => scale.page)).toEqual([2, 3]);
    expect(drawingScaleLabel(range.sections[1]!.sheets[0]!)).toBe("None");
  });

  it("keeps paper and title-block geometry still after calibrate, save, and open", () => {
    const placed = placePdf({ extraPage: true, pageCount: 2 });
    const before = placed.sections[1]?.sheets[0];
    const calibrated = applyAction({
      document: placed,
      action: {
        type: "calibrateDrawingScale",
        sheetId: "B1",
        a: { xIn: 4, yIn: 3 },
        b: { xIn: 5, yIn: 3 },
        length: "10'",
        apply: { kind: "allPages" },
      },
    });
    const filePath = savePlot({
      document: calibrated,
      path: path.join(tempDir(), "Adelphi Site.plt"),
    });
    const reloaded = openPlot({ path: filePath });
    const sheet = reloaded.sections[1]?.sheets[0];
    expect(drawingScaleLabel(sheet!, "arch-d")).toBe(`1" = 10'-10 7/8"`);
    expect(sheet?.viewport.underlay?.pageScales.map((scale) => scale.page)).toEqual([1, 2]);
    expect(sheet?.template.paper).toEqual({ name: "Arch D", widthIn: 36, heightIn: 24 });
    expect(sheet?.titleBlock).toEqual(before?.titleBlock);
    expect(viewportBoxInches(sheet!)).toEqual(viewportBoxInches(before!));
    expect(JSON.stringify(sheet?.titleBlock)).not.toMatch(/job number|proposal|quote/i);
  });

  it("stays None without an Underlay and clears scale when a new Underlay is placed", () => {
    const empty = projectWithSheet();
    expect(drawingScaleLabel(empty.sections[1]!.sheets[0]!)).toBe("None");
    expect(() =>
      applyAction({
        document: empty,
        action: {
          type: "calibrateDrawingScale",
          sheetId: "B1",
          a: { xIn: 1, yIn: 1 },
          b: { xIn: 2, yIn: 1 },
          length: "10'",
          apply: { kind: "thisPage" },
        },
      }),
    ).toThrow(/Place a floor plan/);

    const calibrated = applyAction({
      document: placePng(),
      action: {
        type: "calibrateDrawingScale",
        sheetId: "B1",
        a: { xIn: 1, yIn: 1 },
        b: { xIn: 2, yIn: 1 },
        length: "10'",
        apply: { kind: "thisPage" },
      },
    });
    expect(drawingScaleLabel(calibrated.sections[1]!.sheets[0]!)).not.toBe("None");
    const replaced = applyAction({
      document: calibrated,
      action: {
        type: "placeUnderlay",
        sheetId: "B1",
        fileName: "next.png",
        mimeType: "image/png",
        bytesBase64: encodeUnderlayBytes(makePng({ width: 10, height: 10, r: 1, g: 2, b: 3 })),
        sourceWidth: 10,
        sourceHeight: 10,
      },
    });
    expect(drawingScaleLabel(replaced.sections[1]!.sheets[0]!)).toBe("None");
    expect(replaced.sections[1]?.sheets[0]?.viewport.drawingScale).toBeNull();
  });

  it("rejects zero, negative, identical points, and a broken range", () => {
    const placed = placePdf({ extraPage: true, pageCount: 2 });
    const points = { a: { xIn: 2, yIn: 2 }, b: { xIn: 4, yIn: 2 } };
    expect(() =>
      applyAction({
        document: placed,
        action: { type: "calibrateDrawingScale", sheetId: "B1", ...points, length: "0'", apply: { kind: "thisPage" } },
      }),
    ).toThrow(/above 0/);
    expect(() =>
      applyAction({
        document: placed,
        action: { type: "calibrateDrawingScale", sheetId: "B1", ...points, length: "-12'", apply: { kind: "thisPage" } },
      }),
    ).toThrow(/above 0/);
    expect(() =>
      applyAction({
        document: placed,
        action: {
          type: "calibrateDrawingScale",
          sheetId: "B1",
          a: { xIn: 3, yIn: 3 },
          b: { xIn: 3, yIn: 3 },
          length: "10'",
          apply: { kind: "thisPage" },
        },
      }),
    ).toThrow(/same place/);
    expect(() =>
      applyAction({
        document: placed,
        action: {
          type: "calibrateDrawingScale",
          sheetId: "B1",
          ...points,
          length: "10'",
          apply: { kind: "range", from: 3, to: 4 },
        },
      }),
    ).toThrow(/2 pages/);
    expect(() =>
      applyCalibrationToUnderlay(placed.sections[1]!.sheets[0]!.viewport.underlay!, {
        a: points.a,
        b: points.b,
        length: "10'",
        apply: { kind: "range", from: 2, to: 1 },
      }),
    ).toThrow(/at or after/);
  });

  it("lets a huge or tiny length set a real scale, and recalibrate replace it", () => {
    const first = applyAction({
      document: placePng(),
      action: {
        type: "calibrateDrawingScale",
        sheetId: "B1",
        a: { xIn: 1, yIn: 1 },
        b: { xIn: 2, yIn: 1 },
        length: "10000'",
        apply: { kind: "thisPage" },
      },
    });
    expect(drawingScaleLabel(first.sections[1]!.sheets[0]!, "arch-d")).toBe(`1" = 10909'-1 1/8"`);
    const tiny = applyAction({
      document: first,
      action: {
        type: "calibrateDrawingScale",
        sheetId: "B1",
        a: { xIn: 1, yIn: 1 },
        b: { xIn: 2, yIn: 1 },
        length: "1\"",
        apply: { kind: "thisPage" },
      },
    });
    expect(drawingScaleLabel(tiny.sections[1]!.sheets[0]!, "arch-d")).toBe(`1" = 0'-1 1/8"`);
    expect(drawingScaleLabel(tiny.sections[1]!.sheets[0]!)).not.toMatch(/0'-0"/);
    expect(tiny.sections[1]?.sheets[0]?.template.paper).toEqual({ name: "Arch D", widthIn: 36, heightIn: 24 });
  });

  it("treats an image as one page and stores a later PDF page even though page 1 is what is drawn", () => {
    const image = placePng();
    const all = applyAction({
      document: image,
      action: {
        type: "calibrateDrawingScale",
        sheetId: "B1",
        a: { xIn: 1, yIn: 1 },
        b: { xIn: 2, yIn: 1 },
        length: "20'",
        apply: { kind: "allPages" },
      },
    });
    expect(all.sections[1]?.sheets[0]?.viewport.underlay?.pageScales.map((scale) => scale.page)).toEqual([1]);
    expect(() =>
      applyAction({
        document: image,
        action: {
          type: "calibrateDrawingScale",
          sheetId: "B1",
          a: { xIn: 1, yIn: 1 },
          b: { xIn: 2, yIn: 1 },
          length: "20'",
          apply: { kind: "range", from: 1, to: 2 },
        },
      }),
    ).toThrow(/only one page/);

    expect(
      resolveScalePages({
        apply: { kind: "allPages" },
        page: 1,
        pageCount: 3,
        kind: "pdf",
      }),
    ).toEqual([1, 2, 3]);
  });
});
