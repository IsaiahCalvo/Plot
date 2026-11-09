import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, renderIssuePdf } from "../src/document/index.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { EDC_LOGO_ASPECT, EDC_LOGO_PATHS } from "../src/document/print-logo.ts";
import { EDC_LOGO_SVG } from "../src/document/print-logo-svg.ts";
import { tagCharSpacingPt, tagWidthIn } from "../src/document/print-tag-font.ts";
import { drawTitleBlockStrip } from "../src/document/print-title-block.ts";
import { PX, TB_CSS, widthIn } from "../src/document/print-title-block-css.ts";
import { titleBlockPrintLayout, type TitleBlockPrintValues } from "../src/document/print-title-block-layout.ts";
import { boldWidthIn } from "../src/document/print-text.ts";
import {
  MAIN_WIDTH_IN,
  META_WIDTH_IN,
  PROJECT_WIDTH_IN,
  REVISION_HEAD_HEIGHT_IN,
  REVISION_WIDTH_IN,
  STRIP_HEIGHT_IN,
  SYSTEMS_HEIGHT_IN,
  TITLE_STRIP_BOXES,
} from "../src/sheet/title-block-layout.ts";
import { withoutDefaultNotes } from "./bare-sheet.ts";

const blank = { number: "", date: "", description: "", by: "" };
const VALUES: TitleBlockPrintValues = {
  systemsDescription: "Security Cameras",
  sheetInSet: "1 of 1",
  drawingSize: "Arch D",
  drawingNumber: "B1",
  drawingScale: "None",
  projectName: "Woodland Park Public Library",
  site: "",
  address: "",
  drawingTitle: "Sheet B1",
  forRecord: false,
  revisions: [blank, blank, blank, blank, blank],
  companyAddress: "44 Commerce Way, Hackensack, NJ 07601",
  companyPhone: "888-902-4091",
  companySite: "easterndatacomm.com",
  legalLine: "This drawing is the property of Eastern DataComm.",
};

const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;

function ops(values: TitleBlockPrintValues): string {
  const page = new PdfPageBuilder();
  drawTitleBlockStrip(page, values);
  return page.build().operators;
}

describe("every cell border prints", () => {
  const { rules, rings } = titleBlockPrintLayout(VALUES);
  const vertical = (x: number): boolean => rules.some((r) => near(r.x, x) && near(r.w, PX) && r.h > 1);
  const horizontal = (y: number): boolean => rules.some((r) => near(r.y, y) && near(r.h, PX) && r.w > 1);

  it("draws both boxes as 1 px rings with the screen's 0.25 in corners", () => {
    expect(rings).toHaveLength(2);
    expect(rings[0]).toMatchObject({ x: 0, w: MAIN_WIDTH_IN, h: STRIP_HEIGHT_IN, r: 0.25 });
    expect(rings[1]).toMatchObject({ x: TITLE_STRIP_BOXES.company.x, r: 0.25 });
    const text = ops(VALUES);
    // Outer curve plus the curve 1 px in, filled even-odd: a rounded border.
    expect(text.match(/ h f\*/g)).toHaveLength(2);
    expect(text.match(/ c /g)!.length).toBeGreaterThanOrEqual(16);
  });

  it("rules the metadata, project and revision columns off", () => {
    expect(vertical(META_WIDTH_IN)).toBe(true);
    expect(vertical(META_WIDTH_IN + PROJECT_WIDTH_IN)).toBe(true);
    expect(vertical(MAIN_WIDTH_IN - PX - REVISION_WIDTH_IN)).toBe(true);
    expect(vertical((META_WIDTH_IN - PX) / 2)).toBe(true);
    expect(horizontal(SYSTEMS_HEIGHT_IN)).toBe(true);
    expect(horizontal(REVISION_HEAD_HEIGHT_IN)).toBe(true);
  });

  it("grids the revision table: a header, five rows, four columns", () => {
    const revX = MAIN_WIDTH_IN - PX - REVISION_WIDTH_IN;
    const rows = rules.filter((r) => r.x > revX && near(r.h, PX) && r.y > REVISION_HEAD_HEIGHT_IN);
    expect(rows).toHaveLength(5);
    const cols = rules.filter((r) => r.x > revX + PX && near(r.w, PX));
    expect(cols).toHaveLength(3);
    const tableW = REVISION_WIDTH_IN - PX;
    expect(cols.map((c) => c.x + PX - revX - PX)).toEqual(
      [0.08, 0.28, 0.88].map((f) => expect.closeTo(f * tableW, 6)),
    );
  });
});

describe("the Eastern DataComm logo prints as vector", () => {
  it("prints from a copy that matches the screen's own SVG file", () => {
    const file = readFileSync(path.resolve(import.meta.dirname, "../src/assets/edc-logo.svg"), "utf8");
    expect(EDC_LOGO_SVG).toBe(file);
    expect(EDC_LOGO_ASPECT).toBeCloseTo(202 / 43, 9);
  });

  it("fills every path of the mark in its two colors, at the screen's 0.68 in", () => {
    expect(EDC_LOGO_PATHS).toHaveLength(18);
    const text = ops(VALUES);
    expect(text.match(/0\.2275 0\.3176 0\.6 rg/g)).toHaveLength(10);
    expect(text.match(/0\.3961 0\.4157 0\.4314 rg/g)).toHaveLength(8);
    const logo = titleBlockPrintLayout(VALUES).logo;
    expect(logo.h).toBe(0.68);
    expect(logo.x + logo.w / 2).toBeCloseTo(TITLE_STRIP_BOXES.company.x + TITLE_STRIP_BOXES.company.w / 2, 9);
    expect(text).not.toContain("/Im");
  });
});

describe("values print centered and regular, at the screen's sizes", () => {
  const { texts } = titleBlockPrintLayout(VALUES);
  const find = (value: string) => texts.find((t) => t.text === value)!;

  it("centers each metadata value in its cell", () => {
    const colW = (META_WIDTH_IN - PX) / 2;
    const sheetInSet = find("1 of 1");
    const mid = PX + colW / 2 - PX / 2;
    expect(sheetInSet.x + widthIn("1 of 1", TB_CSS.val) / 2).toBeCloseTo(mid, 9);
    const scale = find("None");
    expect(scale.x + widthIn("None", TB_CSS.val) / 2).toBeCloseTo(PX + colW + colW / 2, 9);
    const systems = find("Security Cameras");
    expect(systems.x + widthIn("Security Cameras", TB_CSS.systemsVal) / 2).toBeCloseTo(PX + (META_WIDTH_IN - PX) / 2, 9);
  });

  it("sets values regular weight at 17.2, 19.5 and 21.6 pt, and only the contact bold", () => {
    expect(find("1 of 1")).toMatchObject({ sizePt: 17.2, bold: false });
    expect(find("Security Cameras")).toMatchObject({ sizePt: 19.5, bold: false });
    expect(find("Woodland Park Public Library")).toMatchObject({ sizePt: 19.5, bold: false });
    expect(find("Sheet B1")).toMatchObject({ sizePt: 21.6, bold: false });
    expect(texts.filter((t) => t.bold).map((t) => t.text)).toEqual([
      "EASTERN DATACOMM, LLC",
      "44 Commerce Way, Hackensack, NJ 07601",
      "888-902-4091 · easterndatacomm.com",
    ]);
    expect(ops(VALUES)).not.toContain("/F2 17.2 Tf");
  });

  it("centers the project title block's left edge on the screen's padding", () => {
    expect(find("Woodland Park Public Library").x).toBeCloseTo(PX + META_WIDTH_IN + 0.22, 9);
  });
});

describe("the revision table and the For Record stamp", () => {
  const withRows: TitleBlockPrintValues = {
    ...VALUES,
    forRecord: true,
    revisions: [{ number: "1", date: "09/28/2026", description: "Issued for record", by: "IC" }, blank, blank, blank, blank],
  };

  it("prints the stamp in red beside REVISION only when it is set", () => {
    expect(titleBlockPrintLayout(VALUES).texts.some((t) => t.text === "For Record")).toBe(false);
    const layout = titleBlockPrintLayout(withRows);
    const stamp = layout.texts.find((t) => t.text === "For Record")!;
    const head = layout.texts.find((t) => t.text === "REVISION")!;
    expect(stamp.color).toBe("#c41212");
    expect(stamp.baseline).toBeCloseTo(head.baseline, 9);
    expect(stamp.x).toBeCloseTo(head.x + widthIn("REVISION", TB_CSS.revision) + 0.28, 9);
  });

  it("puts each revision value in its column, the description from the left", () => {
    const texts = titleBlockPrintLayout(withRows).texts;
    const desc = texts.find((t) => t.text === "Issued for record")!;
    const header = texts.find((t) => t.text === "DESCRIPTION")!;
    expect(desc.x).toBeCloseTo(header.x, 9);
    const by = texts.find((t) => t.text === "IC")!;
    const byHead = texts.find((t) => t.text === "BY")!;
    expect(by.x + widthIn("IC", TB_CSS.table) / 2).toBeCloseTo(byHead.x + widthIn("BY", TB_CSS.table) / 2, 9);
    expect(by.baseline).toBeGreaterThan(byHead.baseline);
  });
});

describe("Device tags, Notes and Markers print like the screen", () => {
  it("runs a tag as long as its Geist 500 label, in Helvetica-Bold", () => {
    // C 718, -, 1, -, 0, 2 = 3408 per 1000 em, plus 0.01 em spacing per letter.
    expect(tagWidthIn("C-1-02", 72)).toBeCloseTo(3.468, 9);
    const spacing = tagCharSpacingPt("C-1-02", 8.25);
    expect((boldWidthIn("C-1-02", 8.25) * 72 + 6 * spacing) / 72).toBeCloseTo(tagWidthIn("C-1-02", 8.25), 9);
  });

  it("prints Notes in plain Helvetica and a Marker as black SEE NOTE words", async () => {
    let doc = applyAction({
      document: createProject({ name: "Notes Print" }),
      action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
    });
    doc = applyAction({ document: withoutDefaultNotes(doc), action: { type: "addNotes", sheetId: "B1" } });
    doc = applyAction({ document: doc, action: { type: "addNoteItem", sheetId: "B1", text: "Verify mounting height." } });
    const sheet = doc.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!;
    const noteId = sheet.notes!.notes[0]!.id;
    doc = applyAction({ document: doc, action: { type: "addMarker", sheetId: "B1", noteId, xIn: 6, yIn: 5, puff: true } });
    const pdf = Array.from(await renderIssuePdf(doc), (b) => String.fromCharCode(b)).join("");
    // Schneider's sets: a "Note:" heading and the list in the sheet's sans face, no navy triangle.
    expect(pdf).toMatch(/\/F1 13\.72\d* Tf[\s\S]*?\(Note:\) Tj/);
    expect(pdf).toMatch(/\/F1 13\.72\d* Tf[\s\S]*?\(Verify mounting height\.\) Tj/);
    expect(pdf).toMatch(/\/F1 10 Tf[\s\S]*?\(SEE NOTE 1\) Tj/);
    expect(pdf).not.toContain("0.086 0.196 0.31 rg");
    // The puff still prints, dashed.
    expect(pdf).toMatch(/\[[\d. ]+\] 0 d/);
  });
});
