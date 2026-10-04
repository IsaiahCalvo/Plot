import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber } from "pdf-lib";
import {
  applyAction,
  ARCH_D_HEIGHT_IN,
  ARCH_D_WIDTH_IN,
  createProject,
  DEFAULT_PATCHING_TABLE_STYLE,
  encodeUnderlayBytes,
  formatSheetInSet,
  inspectIssuePdf,
  issuedSheets,
  issuePlot,
  openPlot,
  PATCHING_TABLE_STYLE_FLOOR,
  PlotDocumentError,
  renderIssuePdf,
  savePlot,
  sheetsForIssue,
} from "../src/document/index.ts";
import { isPatchingSheet, patchingLayoutFor } from "../src/document/patching.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";

/** Each image's `/Decode` array on one page, read by parsing the file (pdf-lib), not by matching its bytes. */
async function imageDecodes(bytes: Uint8Array, pageIndex: number): Promise<number[][]> {
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const resources = pdf.getPage(pageIndex).node.Resources();
  const xobjects = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  const out: number[][] = [];
  for (const [, ref] of xobjects?.entries() ?? []) {
    const stream = pdf.context.lookup(ref);
    const dict = (stream as { dict?: PDFDict }).dict;
    const decode = dict?.lookupMaybe(PDFName.of("Decode"), PDFArray);
    if (decode) out.push(decode.asArray().map((item) => (item as PDFNumber).asNumber()));
  }
  return out;
}

/** The type size the table on Patching Sheet PS1 prints at. */
function ps1TypePt(document: ReturnType<typeof withIssuedSet>, rows: number): number {
  const sheet = issuedSheets(document).find((item) => item.id === "D1");
  if (!sheet) {
    throw new Error("Need PS1");
  }
  return patchingLayoutFor(sheet, rows, document.patchingTableStyle).typePt;
}
import { makePng } from "./underlay-fixtures.ts";
import { withoutDefaultNotes } from "./bare-sheet.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-print-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function withFloorSheet() {
  let document = applyAction({
    document: noAutoSchedules(createProject({ name: "Adelphi Site" })),
    action: { type: "createSheet", section: "B", name: "Level 1 Security Plan", buildingFloor: 1 },
  });
  document = applyAction({
    document,
    action: {
      type: "editTitleBlockField",
      sheetId: "B1",
      edit: { field: "drawingTitle", value: "Level 1 Security Plan" },
    },
  });
  const png = makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 });
  document = applyAction({
    document,
    action: {
      type: "placeUnderlay",
      sheetId: "B1",
      fileName: "earth.png",
      mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(png),
      sourceWidth: 48,
      sourceHeight: 32,
      tone: "faded",
    },
  });
  document = applyAction({
    document,
    action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 6, yIn: 5 },
  });
  document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
  document = applyAction({
    document,
    action: { type: "addNoteItem", sheetId: "B1", text: "Mount the camera on the lobby soffit" },
  });
  return document;
}

function withIssuedSet(ipCount = 21) {
  let document = withFloorSheet();
  for (let i = 1; i < ipCount; i += 1) {
    document = applyAction({
      document,
      action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 6 + (i % 8), yIn: 5 + Math.floor(i / 8) },
    });
  }
  document = applyAction({ document, action: { type: "buildPatchingSchedule" } });
  return document;
}

describe("Issue one Arch D PDF", () => {
  it("writes one PDF of 11x17 pages (a new Project's paper) and keeps Patching Sheets in Sheet in Set", async () => {
    const folder = tempDir();
    const document = withIssuedSet(21);
    expect(issuedSheets(document).map((sheet) => sheet.id)).toEqual(["B1", "D1"]);
    expect(formatSheetInSet(document, "B1")).toBe("1 of 2");
    expect(formatSheetInSet(document, "D1")).toBe("2 of 2");

    applyAction({ document, action: { type: "issueSet", scope: { kind: "all" } } });
    const filePath = await issuePlot({
      document,
      path: path.join(folder, "Adelphi Site.plt"),
      scope: { kind: "all" },
    });
    expect(filePath.endsWith(".pdf")).toBe(true);
    expect(existsSync(filePath)).toBe(true);
    expect(filePath.startsWith(folder)).toBe(true);

    const inspection = inspectIssuePdf(readFileSync(filePath));
    expect(inspection.pageCount).toBe(2);
    expect(inspection.mediaBoxes).toEqual([
      { widthIn: 17, heightIn: 11 },
      { widthIn: 17, heightIn: 11 },
    ]);
    expect(inspection.mediaBoxes.every((box) => box.widthIn === 17 && box.heightIn === 11)).toBe(true);
    expect(inspection.text[0]).toContain("Level 1 Security Plan");
    expect(inspection.text[0]).toContain("1 of 2");
    expect(inspection.text[0]).toContain("11x17");
    expect(inspection.text[0]).toContain("C-1-01");
    expect(inspection.hasImage[0]).toBe(true);
    // The Underlay prints in Underlay Gray: black lands on #7B8290 at 55%.
    const decode = await imageDecodes(readFileSync(filePath), 0);
    expect(decode).toHaveLength(1);
    expect(decode[0]).toHaveLength(6);
    // Each channel's black maps to 0.7-something, its white to 1.
    decode[0]!.forEach((value, index) => (index % 2 === 0 ? expect(Math.floor(value * 10)).toBe(7) : expect(value).toBe(1)));
    expect(inspection.text[0]).toMatch(/Viewport|earth\.png|Underlay|C-1-01/);
    expect(inspection.text[1]).toContain("Patching Schedule");
    expect(inspection.text[1]).toContain("2 of 2");
    expect(inspection.text[1]).toContain("Tag");
    expect(inspection.text[1]).toContain("C-1-01");
    // No builder's note on the issued page.
    expect(inspection.text[1]).not.toMatch(/pt Arial Narrow|IP Devices/);
  });

  it("prints a page range in issued-set order and leaves other Sheets out", async () => {
    const document = withIssuedSet(21);
    const range = applyAction({
      document,
      action: { type: "issueSet", scope: { kind: "range", from: 2, to: 2 } },
    });
    const bytes = await renderIssuePdf(range, { kind: "range", from: 2, to: 2 });
    const inspection = inspectIssuePdf(bytes);
    expect(sheetsForIssue(document, { kind: "range", from: 2, to: 2 }).map((sheet) => sheet.id)).toEqual(["D1"]);
    expect(inspection.pageCount).toBe(1);
    expect(inspection.mediaBoxes[0]).toEqual({ widthIn: 17, heightIn: 11 });
    expect(inspection.text[0]).toContain("Patching Schedule");
    expect(inspection.text[0]).toContain("2 of 2");
    expect(inspection.text[0]).not.toContain("Level 1 Security Plan");
  });

  it("keeps twenty-one items on one Patching Sheet at the default 10 pt table", async () => {
    const document = withIssuedSet(21);
    expect(document.patchingTableStyle.typePt).toBe(DEFAULT_PATCHING_TABLE_STYLE.typePt);
    expect(document.patchingTableStyle.typePt).toBe(10);
    const patching = issuedSheets(document).filter((sheet) => isPatchingSheet(sheet));
    expect(patching).toHaveLength(1);
    const inspection = inspectIssuePdf(await renderIssuePdf(document, { kind: "all" }));
    expect(inspection.pageCount).toBe(2);
    expect(inspection.text[1]).toContain("C-1-21");
    // The set style is the floor; the page grows rows and type so the table
    // uses the sheet (critique 3, finding 9), up to 14 pt.
    expect(ps1TypePt(document, 21)).toBeGreaterThanOrEqual(10);
    expect(ps1TypePt(document, 21)).toBeLessThanOrEqual(14);
    const sheet = issuedSheets(document).find((item) => item.id === "D1")!;
    const layout = patchingLayoutFor(sheet, 21, document.patchingTableStyle);
    expect(layout.rowHeightIn * 22).toBeGreaterThan(viewportBoxInches(sheet).h / 2);
  });

  it("grows a short Patching Sheet to use about half the page, not one corner", () => {
    const document = withIssuedSet(14);
    const sheet = issuedSheets(document).find((item) => item.id === "D1")!;
    const layout = patchingLayoutFor(sheet, 14, document.patchingTableStyle);
    expect(layout.typePt).toBe(14);
    expect((layout.rowHeightIn * 15) / viewportBoxInches(sheet).h).toBeGreaterThan(0.45);
  });

  it("tightens leftover rows onto the previous Sheet instead of a lonely last page", async () => {
    const twentyFive = withIssuedSet(25);
    expect(issuedSheets(twentyFive).filter((sheet) => isPatchingSheet(sheet))).toHaveLength(1);
    const packed = inspectIssuePdf(await renderIssuePdf(twentyFive, { kind: "all" }));
    expect(packed.pageCount).toBe(2);
    expect(packed.text[1]).toContain("C-1-25");
    const ps1 = issuedSheets(twentyFive).find((item) => item.id === "D1")!;
    const packedLayout = patchingLayoutFor(ps1, 25, twentyFive.patchingTableStyle);
    expect(packedLayout.rowHeightIn * 26 + packedLayout.headerIn + packedLayout.marginIn * 2).toBeLessThanOrEqual(viewportBoxInches(ps1).h);
    expect(ps1TypePt(twentyFive, 25)).toBeGreaterThanOrEqual(
      PATCHING_TABLE_STYLE_FLOOR.typePt,
    );

    const twentySix = withIssuedSet(26);
    expect(issuedSheets(twentySix).filter((sheet) => isPatchingSheet(sheet)).map((sheet) => sheet.id)).toEqual([
      "D1",
      "D2",
    ]);
    const split = inspectIssuePdf(await renderIssuePdf(twentySix, { kind: "all" }));
    expect(split.pageCount).toBe(3);
    expect(split.mediaBoxes.every((box) => box.widthIn === 17 && box.heightIn === 11)).toBe(true);
  });

  it("adjusts type, row height, padding, margins, header, and footer and persists them", async () => {
    const folder = tempDir();
    let document = withIssuedSet(21);
    document = applyAction({
      document,
      action: {
        type: "setPatchingTableStyle",
        style: {
          typePt: 12,
          rowHeightIn: 0.8,
          cellPaddingIn: 0.08,
          marginIn: 0.4,
          headerIn: 0.6,
          footerIn: 0.35,
        },
      },
    });
    expect(document.patchingTableStyle).toMatchObject({
      typePt: 12,
      rowHeightIn: 0.8,
      cellPaddingIn: 0.08,
      marginIn: 0.4,
      headerIn: 0.6,
      footerIn: 0.35,
    });
    const filePath = savePlot({ document, path: path.join(folder, "Adelphi Site.plt") });
    const opened = openPlot({ path: filePath });
    expect(opened.patchingTableStyle.typePt).toBe(12);
    const inspection = inspectIssuePdf(await renderIssuePdf(opened, { kind: "all" }));
    expect(ps1TypePt(opened, 21)).toBeGreaterThanOrEqual(12);
  });

  it("Issues an unsaved Project from memory into a temp PDF", async () => {
    const document = withIssuedSet(3);
    const bytes = await renderIssuePdf(document, { kind: "all" });
    const inspection = inspectIssuePdf(bytes);
    expect(inspection.pageCount).toBe(issuedSheets(document).length);
    expect(inspection.pageCount).toBe(2);
  });

  it("Issues a one-Sheet Project as one 11x17 page", async () => {
    const document = withFloorSheet();
    const inspection = inspectIssuePdf(await renderIssuePdf(document, { kind: "all" }));
    expect(inspection.pageCount).toBe(1);
    expect(inspection.mediaBoxes[0]).toEqual({ widthIn: 17, heightIn: 11 });
    expect(inspection.text[0]).toContain("1 of 1");
    expect(inspection.hasImage[0]).toBe(true);
  });
});

describe("Issue edge cases", () => {
  it("rejects an empty Project", async () => {
    const empty = noAutoSchedules(createProject({ name: "Empty Job" }));
    expect(() =>
      applyAction({ document: empty, action: { type: "issueSet", scope: { kind: "all" } } }),
    ).toThrow(PlotDocumentError);
    await expect(renderIssuePdf(empty, { kind: "all" })).rejects.toThrow("This Project has no Sheets to Issue");
  });

  it("rejects a page range past the last Sheet and a reversed range", () => {
    const document = withIssuedSet(21);
    expect(() =>
      applyAction({ document, action: { type: "issueSet", scope: { kind: "range", from: 3, to: 4 } } }),
    ).toThrow("That page range is past the last Sheet");
    expect(() =>
      applyAction({ document, action: { type: "issueSet", scope: { kind: "range", from: 2, to: 1 } } }),
    ).toThrow("Type the page range from low to high");
  });

  it("clamps Patching table style to the readable floor", () => {
    const document = applyAction({
      document: withIssuedSet(21),
      action: {
        type: "setPatchingTableStyle",
        style: { typePt: 4, rowHeightIn: 0.01, cellPaddingIn: 0, marginIn: 0, headerIn: 0, footerIn: 0 },
      },
    });
    expect(document.patchingTableStyle.typePt).toBe(PATCHING_TABLE_STYLE_FLOOR.typePt);
    expect(document.patchingTableStyle.rowHeightIn).toBe(PATCHING_TABLE_STYLE_FLOOR.rowHeightIn);
  });
});
