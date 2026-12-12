import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, renderIssuePdf } from "../src/document/index.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { coverFacts } from "../src/document/front-data.ts";
import { coverLines } from "../src/document/front-layout-cover.ts";
import { jobNumberLine } from "../src/document/front-matter.ts";
import { TB_CSS } from "../src/document/print-title-block-css.ts";
import { titleBlockPrintLayout, type TitleBlockPrintValues } from "../src/document/print-title-block-layout.ts";
import { titleBlockEditFields, titleStripHtml } from "../src/sheet/title-block.ts";
import { jobNumberProblem } from "../src/document/title-block-fit.ts";
import { fieldSpec, STRIP_FIELD_ORDER } from "../src/sheet/title-block-layout.ts";
import { titleBlockPanelHtml } from "../src/shell/title-block-panel.ts";
import { PROJECT_TITLE_HEIGHT_IN, STRIP_HEIGHT_IN } from "../src/sheet/title-block-layout.ts";

/**
 * Decision 7, ruled again 2026-10-02: EDC rarely uses job numbers, so the job
 * number stays optional. Typed once, it prints on the cover and on every title
 * block; left empty, neither shows a label, a blank line, or a box.
 */

function job(jobNumber?: string): PlotDocument {
  let doc = applyAction({
    document: createProject({ name: "Woodland Park Public Library" }),
    action: { type: "createSheet", section: "B", name: "Sheet B1" },
  });
  if (jobNumber !== undefined) {
    doc = applyAction({ document: doc, action: { type: "editFront", edit: { field: "jobNumber", value: jobNumber } } });
  }
  return doc;
}

function strip(doc: PlotDocument): string {
  const sheet = doc.sections[1]!.sheets[0]!;
  return titleStripHtml({ sheet, document: doc });
}

const blank = { number: "", date: "", description: "", by: "" };
const VALUES: TitleBlockPrintValues = {
  systemsDescription: "Security Cameras",
  sheetInSet: "1 of 1",
  drawingSize: "Arch D",
  drawingNumber: "B1",
  drawingScale: "None",
  projectName: "Woodland Park Public Library",
  site: "Main Branch",
  address: "1 Library Lane, Woodland Park, NJ",
  drawingTitle: "Sheet B1",
  forRecord: false,
  revisions: [blank, blank, blank, blank, blank],
  companyAddress: "44 Commerce Way, Hackensack, NJ 07601",
  companyPhone: "888-902-4091",
  companySite: "easterndatacomm.com",
  legalLine: "This drawing is the property of Eastern DataComm.",
};

async function pdfText(doc: PlotDocument): Promise<string> {
  return Array.from(await renderIssuePdf(doc), (b) => String.fromCharCode(b)).join("");
}

describe("job number on the title block", () => {
  it("reads the typed job number as one line, and nothing when it is empty or spaces", () => {
    expect(jobNumberLine(job("EDC-2291"))).toBe("Job Number: EDC-2291");
    expect(jobNumberLine(job("  EDC-2291 "))).toBe("Job Number: EDC-2291");
    expect(jobNumberLine(job())).toBe("");
    expect(jobNumberLine(job(""))).toBe("");
    expect(jobNumberLine(job("   "))).toBe("");
  });

  it("shows the job number under the address on the desk title block when typed", () => {
    const html = strip(job("EDC-2291"));
    // The words before the number are the line's own; the number is a field to type in.
    expect(html).toContain('<div class="proj-job">Job Number: <span data-field="jobNumber">EDC-2291</span></div>');
    expect(html.indexOf("proj-addr")).toBeLessThan(html.indexOf("proj-job"));
  });

  it("shows no job number label or empty line on the desk title block when there is none", () => {
    for (const doc of [job(), job(""), job("   ")]) {
      const html = strip(doc);
      expect(html).not.toContain("proj-job");
      expect(html).not.toMatch(/Job N/i);
    }
  });

  it("escapes the job number on the desk", () => {
    expect(strip(job("<b>&1"))).toContain('Job Number: <span data-field="jobNumber">&lt;b&gt;&amp;1</span>');
  });

  it("prints the job number line in the project box when typed, in the site's type", () => {
    const layout = titleBlockPrintLayout({ ...VALUES, jobNumber: "Job Number: EDC-2291" });
    const line = layout.texts.find((t) => t.text === "Job Number: EDC-2291");
    expect(line).toBeTruthy();
    expect(line!.sizePt).toBe(TB_CSS.projJob.sizePt);
    const address = layout.texts.find((t) => t.text === VALUES.address)!;
    expect(line!.baseline).toBeGreaterThan(address.baseline);
    expect(line!.x).toBeCloseTo(address.x, 6);
  });

  it("prints exactly the old project box when there is no job number", () => {
    const before = titleBlockPrintLayout(VALUES);
    expect(titleBlockPrintLayout({ ...VALUES, jobNumber: "" })).toEqual(before);
    expect(titleBlockPrintLayout({ ...VALUES, jobNumber: "  " })).toEqual(before);
    expect(before.texts.some((t) => /Job N/i.test(t.text))).toBe(false);
  });

  it("keeps the job number line inside the project box above the drawing title", () => {
    const layout = titleBlockPrintLayout({ ...VALUES, jobNumber: "Job Number: EDC-2291" });
    const line = layout.texts.find((t) => t.text === "Job Number: EDC-2291")!;
    // The drawing title row starts PROJECT_TITLE_HEIGHT_IN above the strip's bottom.
    expect(line.baseline).toBeLessThan(STRIP_HEIGHT_IN - PROJECT_TITLE_HEIGHT_IN - 0.05);
    const name = layout.texts.find((t) => t.text === VALUES.projectName)!;
    expect(name.baseline - TB_CSS.projName.sizePt / 72).toBeGreaterThan(TB_CSS.projPad.top);
  });

  it("matches the desk stylesheet's .proj-job rule", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "../src/styles/title-block.css"), "utf8");
    const rule = /\.proj-job\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toContain(`${TB_CSS.projJob.sizePt}pt/${TB_CSS.projJob.line}`);
    expect(rule).toContain(`margin-top: ${TB_CSS.projGap}in`);
  });

  it("prints the job number in the issued PDF only when the job has one", async () => {
    expect(await pdfText(job("EDC-2291"))).toContain("(Job Number: EDC-2291) Tj");
    expect(await pdfText(job())).not.toContain("Job Number");
  });

  it("still hides the job number on the cover when it is empty", () => {
    expect(coverLines(coverFacts(job())).map((l) => l.value).join(" ")).not.toMatch(/(Job|Project) Number/);
    expect(coverLines(coverFacts(job("  "))).map((l) => l.value).join(" ")).not.toMatch(/(Job|Project) Number/);
    // The cover words are front-of-set's, after Schneider's covers: "Project Number".
    expect(coverLines(coverFacts(job("EDC-2291"))).map((l) => l.value)).toContain("Project Number: EDC-2291");
  });

  // Isaiah, 2026-11-10: see the job number when there is one, and a clear way to add or drop it.
  it("makes the number a field of Title block mode, with its own commit input", () => {
    expect(fieldSpec("jobNumber")).toMatchObject({ kind: "text", wraps: false, label: "Job Number" });
    // Not in the list every strip prints: a job with no number prints no such field.
    expect(STRIP_FIELD_ORDER.some((spec) => spec.name === "jobNumber")).toBe(false);
    const doc = job("EDC-2291");
    const edit = titleBlockEditFields({ sheet: doc.sections[1]!.sheets[0]!, document: doc });
    expect(edit).toContain('data-tb-field="jobNumber" value="EDC-2291"');
    const none = job();
    expect(titleBlockEditFields({ sheet: none.sections[1]!.sheets[0]!, document: none })).toContain('data-tb-field="jobNumber" value=""');
  });

  it("clears the number with an empty edit, and the line is gone again", () => {
    const cleared = applyAction({ document: job("EDC-2291"), action: { type: "editFront", edit: { field: "jobNumber", value: "" } } });
    expect(jobNumberLine(cleared)).toBe("");
    expect(strip(cleared)).not.toContain("proj-job");
  });

  it("refuses a job number too long for its one line, and keeps the old one", () => {
    expect(jobNumberProblem("")).toBeNull();
    expect(jobNumberProblem("   ")).toBeNull();
    expect(jobNumberProblem("EDC-2291")).toBeNull();
    expect(jobNumberProblem("24-117 / PO 4500012345")).toBeNull();
    const long = "24-117 and a purchase order and a bid number and a school code";
    expect(jobNumberProblem(long)).toMatch(/^Too long to print on one line/);
    const doc = job("EDC-2291");
    expect(() => applyAction({ document: doc, action: { type: "editFront", edit: { field: "jobNumber", value: long } } })).toThrow(/Too long to print on one line/);
    expect(jobNumberLine(doc)).toBe("Job Number: EDC-2291");
    // What passes prints on one line of the project box.
    const fits = "24-117 / PO 4500012345";
    const layout = titleBlockPrintLayout({ ...VALUES, jobNumber: `Job Number: ${fits}` });
    expect(layout.texts.filter((t) => t.text.includes("24-117") || t.text.includes("4500012345"))).toHaveLength(1);
  });

  it("lists the job number in the Title block panel, under the address, with what it does", () => {
    const withNumber = job("EDC-2291");
    const sheet = withNumber.sections[1]!.sheets[0]!;
    const html = titleBlockPanelHtml(sheet, [], "EDC-2291");
    expect(html).toContain('data-pp-edit="front-jobNumber"');
    expect(html).toContain('value="EDC-2291"');
    expect(html).toContain("Clear it to leave it off");
    expect(html.indexOf("data-tbp-own-site")).toBeLessThan(html.indexOf("front-jobNumber"));
    expect(html.indexOf("front-jobNumber")).toBeLessThan(html.indexOf('data-tbp-field="drawingTitle"'));
    const none = titleBlockPanelHtml(sheet, [], "");
    expect(none).toContain('placeholder="None"');
    expect(none).toContain("No job number, so none prints");
  });
});
