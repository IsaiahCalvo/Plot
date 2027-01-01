import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PX, TB_CSS } from "../src/document/print-title-block-css.ts";
import { titleBlockPrintLayout, type TitleBlockPrintValues } from "../src/document/print-title-block-layout.ts";
import { MAIN_WIDTH_IN, META_WIDTH_IN, PROJECT_TITLE_HEIGHT_IN, REVISION_WIDTH_IN, STRIP_HEIGHT_IN, SYSTEMS_HEIGHT_IN } from "../src/sheet/title-block-layout.ts";

const root = path.resolve(import.meta.dirname, "..");
const css = readFileSync(path.join(root, "src/styles/title-block.css"), "utf8");
const tokens = readFileSync(path.join(root, "src/styles/tokens.css"), "utf8");

/** title-block.css names its colors and font by token; read them back as tokens.css sets them. */
function resolved(text: string): string {
  return text.replace(/var\((--[\w-]+)\)/g, (whole, name: string) => new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)?.[1]?.trim() ?? whole);
}

/** The declarations of one rule in title-block.css, whitespace squeezed, tokens resolved. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  const match = new RegExp(`(?:^|\\}|,)\\s*${escaped}\\s*(?:,[^{]*)?\\{([^}]*)\\}`, "m").exec(css);
  expect(match, selector).not.toBeNull();
  return resolved(match?.[1] ?? "").replace(/\s+/g, " ");
}

const VALUES_B: TitleBlockPrintValues = {
  systemsDescription: "Security Cameras",
  sheetInSet: "1 of 1",
  drawingSize: "Arch D",
  drawingNumber: "B1",
  drawingScale: "None",
  projectName: "Woodland Park Public Library",
  site: "Main Branch",
  address: "1 Library Lane, Woodland Park, NJ",
  drawingTitle: "Sheet B1",
  forRecord: true,
  revisions: [
    { number: "1", date: "09/28/2026", description: "Issued for record", by: "IC" },
    { number: "2", date: "10/02/2026", description: "Added cameras C-107 to C-109", by: "JD" },
    { number: "", date: "", description: "", by: "" },
    { number: "", date: "", description: "", by: "" },
    { number: "", date: "", description: "", by: "" },
  ],
  companyAddress: "44 Commerce Way, Hackensack, NJ 07601",
  companyPhone: "888-902-4091",
  companySite: "easterndatacomm.com",
  legalLine:
    "This drawing is the property of Eastern DataComm. It is loaned subject to return and may not be copied or used except for the project for which it was prepared.",
};

describe("the print's title block box model is the stylesheet's", () => {
  it("reads every size it uses from title-block.css", () => {
    expect(rule(".lab")).toContain(`font: ${TB_CSS.lab.sizePt}pt/${TB_CSS.lab.line}`);
    expect(rule(".val")).toContain(`font: 400 ${TB_CSS.val.sizePt}pt/${TB_CSS.val.line}`);
    expect(rule(".val")).toContain(`margin-top: ${TB_CSS.valGap}in`);
    expect(rule(".systems .val")).toContain(`font-size: ${TB_CSS.systemsVal.sizePt}pt`);
    expect(rule(".systems .val")).toContain(`margin-top: ${TB_CSS.systemsGap}in`);
    expect(rule(".systems")).toContain(`padding: ${TB_CSS.systemsPad.top}in ${TB_CSS.systemsPad.x}in`);
    expect(rule(".meta-cell")).toContain(`padding: ${TB_CSS.cellPad.top}in ${TB_CSS.cellPad.x}in`);
    const pp = TB_CSS.projPad;
    expect(rule(".proj-info")).toContain(`padding: ${pp.top}in ${pp.x}in ${pp.bottom}in`);
    expect(rule(".proj-name")).toContain(`${TB_CSS.projName.sizePt}pt/${TB_CSS.projName.line}`);
    expect(rule(".proj-site")).toContain(`${TB_CSS.projSite.sizePt}pt/${TB_CSS.projSite.line}`);
    expect(rule(".proj-addr")).toContain(`${TB_CSS.projAddr.sizePt}pt/${TB_CSS.projAddr.line}`);
    expect(rule(".proj-site")).toContain(`margin-top: ${TB_CSS.projGap}in`);
    expect(rule(".proj-title")).toContain(`padding: ${TB_CSS.titlePad.top}in ${TB_CSS.titlePad.x}in`);
    expect(rule(".proj-title")).toContain(`${TB_CSS.title.sizePt}pt/${TB_CSS.title.line}`);
    expect(rule(".rev-head")).toContain(`padding: ${TB_CSS.revHeadPad.top}in ${TB_CSS.revHeadPad.x}in`);
    expect(rule(".rev-head")).toContain(`gap: ${TB_CSS.revHeadGap}in`);
    expect(rule(".rev-head .revision")).toContain(`${TB_CSS.revision.sizePt}pt/${TB_CSS.revision.line}`);
    expect(rule(".rev-head .record")).toContain(`${TB_CSS.record.sizePt}pt/${TB_CSS.record.line}`);
    expect(rule(".rev-head .record")).toContain(`color: ${TB_CSS.recordColor}`);
    const cols = TB_CSS.tableCols.map((f) => `${Math.round(f * 100)}%`).join(" ");
    expect(rule(".tb-rev table")).toContain(`grid-template-columns: ${cols}`);
    expect(rule(".tb-rev table")).toContain(`${TB_CSS.table.sizePt}pt/${TB_CSS.table.line}`);
    expect(rule(".tb-rev th, .tb-rev td")).toContain(`padding: ${TB_CSS.tablePad.y}in ${TB_CSS.tablePad.x}in`);
    expect(rule(".tb-brand")).toContain(`padding: ${TB_CSS.brandPad.top}in ${TB_CSS.brandPad.x}in`);
    expect(rule(".tb-brand")).toContain(`gap: ${TB_CSS.brandGap}in`);
    expect(rule(".tb-brand")).toContain(`border-radius: ${TB_CSS.radius}in`);
    expect(rule(".tb-main")).toContain(`border-radius: ${TB_CSS.radius}in`);
    expect(rule(".tb-brand img")).toContain(`height: ${TB_CSS.logoH}in`);
    expect(rule(".tb-brand .contact")).toContain(`700 ${TB_CSS.contact.sizePt}pt/${TB_CSS.contact.line}`);
    expect(rule(".tb-brand .legal")).toContain(`${TB_CSS.legal.sizePt}pt/${TB_CSS.legal.line}`);
    expect(rule(".tb-brand .legal")).toContain(`width: ${TB_CSS.legalW}in`);
  });
});

/**
 * Line boxes Chrome laid out for VALUES_B (Linux, Liberation Sans for Arial),
 * read with Range.getClientRects on the unturned strip: left edge and the top
 * of the text's content box, in strip inches, with the font size in CSS px.
 */
const CHROME_LINES = [
  { text: "Systems Description", x: 0.7793, y: 0.0898, px: 17.2 },
  { text: "Security Cameras", x: 0.5207, y: 0.3133, px: 26 },
  { text: "1 of 1", x: 0.5007, y: 1.1034, px: 22.9333 },
  { text: "Drawing Scale", x: 1.8185, y: 1.6598, px: 17.2 },
  { text: "Woodland Park Public Library", x: 3.4302, y: 0.3543, px: 26 },
  { text: "Main Branch", x: 3.4302, y: 0.6867, px: 17.2 },
  { text: "Sheet B1", x: 3.4302, y: 1.7521, px: 28.8 },
  { text: "REVISION", x: 13.13, y: 0.2407, px: 22.9333 },
  { text: "For Record", x: 14.5594, y: 0.2095, px: 26 },
  { text: "DESCRIPTION", x: 14.653, y: 0.7489, px: 17.2 },
  { text: "09/28/2026", x: 13.5755, y: 1.0225, px: 17.2 },
  { text: "Added cameras C-107 to C-109", x: 14.653, y: 1.2856, px: 17.2 },
  { text: "JD", x: 18.2474, y: 1.2856, px: 17.2 },
  { text: "EASTERN DATACOMM, LLC", x: 19.9839, y: 1.0736, px: 12.6667 },
  { text: "project for which it was prepared.", x: 19.9818, y: 1.8623, px: 11.4667 },
];

/** Isaiah, 2026-12-27: the line over the drawing title "should be one line across" with the drawing number's and scale's. */
describe("the lines across the strip", () => {
  const layout = titleBlockPrintLayout(VALUES_B);
  const across = layout.rules.filter((item) => item.w > item.h);
  const at = (y: number) => across.filter((item) => Math.abs(item.y - y) < 1e-9);

  it("run straight over Drawing Number, Drawing Scale, Drawing Title and a revision row", () => {
    const middle = STRIP_HEIGHT_IN - PX - PROJECT_TITLE_HEIGHT_IN;
    const starts = [PX, META_WIDTH_IN + PX, MAIN_WIDTH_IN - REVISION_WIDTH_IN];
    expect(at(middle)).toHaveLength(starts.length);
    at(middle).forEach((item, i) => expect(item.x).toBeCloseTo(starts[i]!, 9));
  });

  it("run straight under Systems Description and the REVISION head", () => {
    expect(at(SYSTEMS_HEIGHT_IN)).toHaveLength(2);
  });

  it("leave six equal rows in the revision table", () => {
    const rows = across.filter((item) => item.x > MAIN_WIDTH_IN - REVISION_WIDTH_IN - PX).map((item) => item.y);
    const gaps = rows.slice(2).map((y, i) => y - rows[i + 1]!);
    for (const gap of gaps) expect(gap).toBeCloseTo((STRIP_HEIGHT_IN - 2 * PX - SYSTEMS_HEIGHT_IN) / 6, 9);
  });

  it("the drawing title starts where the project lines start", () => {
    const x = (text: string) => layout.texts.find((item) => item.text === text)!.x;
    expect(x(VALUES_B.drawingTitle)).toBe(x(VALUES_B.projectName));
  });

  it("the stylesheet writes the same sums", () => {
    expect(STRIP_HEIGHT_IN).toBe(2.32);
    expect(SYSTEMS_HEIGHT_IN).toBe(0.72);
    expect(rule(".proj-title")).toContain("--tb-title-h: calc((2.32in - 2px - 0.72in) / 2)");
    expect(rule(".tb-meta")).toContain("grid-template-rows: 0.72in 1fr");
    expect(rule(".rev-head")).toContain("min-height: 0.72in");
    expect(rule(".tb-rev table")).toContain("grid-template-rows: repeat(6, minmax(0, 1fr))");
  });
});

describe("the printed title block lands where Chrome lays out the screen's", () => {
  const layout = titleBlockPrintLayout(VALUES_B);
  for (const line of CHROME_LINES) {
    it(`sets "${line.text}" on the screen's line`, () => {
      const text = layout.texts.find((item) => item.text === line.text);
      expect(text).toBeDefined();
      const chromeBaseline = line.y + Math.round(0.905 * line.px) / 96;
      // Within a CSS px on the baseline; within 3 px along the line, which is
      // the most Chrome's rounded glyph advances drift from true Arial widths.
      expect(Math.abs(text!.baseline - chromeBaseline)).toBeLessThan(PX);
      expect(Math.abs(text!.x - line.x)).toBeLessThan(3 * PX);
      expect(text!.sizePt).toBeCloseTo((line.px * 72) / 96, 3);
    });
  }
});
