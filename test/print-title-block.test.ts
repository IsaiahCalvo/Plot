import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PX, TB_CSS } from "../src/document/print-title-block-css.ts";
import { titleBlockPrintLayout, type TitleBlockPrintValues } from "../src/document/print-title-block-layout.ts";

const root = path.resolve(import.meta.dirname, "..");
const css = readFileSync(path.join(root, "src/styles/title-block.css"), "utf8");
const tokens = readFileSync(path.join(root, "src/styles/tokens.css"), "utf8");

/** title-block.css names its colours and font by token; read them back as tokens.css sets them. */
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
  companyPhone: "201-457-3311",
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
  { text: "1 of 1", x: 0.5007, y: 1.0334, px: 22.9333 },
  { text: "Drawing Scale", x: 1.8185, y: 1.5898, px: 17.2 },
  { text: "Woodland Park Public Library", x: 3.4302, y: 0.3991, px: 26 },
  { text: "Main Branch", x: 3.4302, y: 0.7314, px: 17.2 },
  { text: "Sheet B1", x: 3.3901, y: 1.7396, px: 28.8 },
  { text: "REVISION", x: 13.13, y: 0.1208, px: 22.9333 },
  { text: "For Record", x: 14.5594, y: 0.0895, px: 26 },
  { text: "DESCRIPTION", x: 14.653, y: 0.5498, px: 17.2 },
  { text: "09/28/2026", x: 13.5755, y: 0.8138, px: 17.2 },
  { text: "Added cameras C-107 to C-109", x: 14.653, y: 1.1169, px: 17.2 },
  { text: "JD", x: 18.2474, y: 1.1169, px: 17.2 },
  { text: "EASTERN DATACOMM, LLC", x: 19.9839, y: 1.0736, px: 12.6667 },
  { text: "project for which it was prepared.", x: 19.9818, y: 1.8623, px: 11.4667 },
];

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
