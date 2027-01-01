import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets, DEFAULT_COMPANY_NAME, isEdcCompany } from "../src/document/sheet.ts";
import { NO_COMPANY } from "../src/document/template.ts";
import { makeFrontSheet } from "../src/document/front-sheets.ts";
import { coverFacts } from "../src/document/front-data.ts";
import { coverItems } from "../src/document/front-layout-cover.ts";
import { layoutBrand } from "../src/document/print-title-block-parts.ts";
import type { TbText } from "../src/document/print-title-block-css.ts";
import { titleStripHtml } from "../src/sheet/title-block.ts";

// A guest's Blank document printed Eastern DataComm's name, logo, address and legal line (tester report, 2026-12-08).
describe("a Blank document has no firm's title block", () => {
  const blank = () => newProjectDocument({ name: "Guest Job", company: NO_COMPANY });

  it("starts every Sheet with empty firm lines", () => {
    for (const sheet of allSheets(blank())) {
      const tb = sheet.titleBlock;
      expect([tb.companyName, tb.companyAddress, tb.companyPhone, tb.companySite, tb.legalLine]).toEqual(["", "", "", "", ""]);
    }
  });

  it("keeps them empty on a Sheet added later and on a Cover made again", () => {
    const doc = applyAction({ document: blank(), action: { type: "createSheet", section: "B", name: "Second Floor Plan", buildingFloor: 2 } });
    for (const sheet of allSheets(doc)) expect(sheet.titleBlock.companyName).toBe("");
    const cover = makeFrontSheet("A9", "cover", "Guest Job", doc.sections);
    expect(cover.titleBlock.companyName).toBe("");
    expect(cover.titleBlock.legalLine).toBe("");
  });

  it("shows no EDC logo, name or stray dot on the desk", () => {
    const doc = blank();
    const sheet = allSheets(doc).find((page) => page.kind === "plan")!;
    const html = titleStripHtml({ sheet, document: doc });
    expect(html).not.toContain("Eastern DataComm");
    expect(html).not.toContain(DEFAULT_COMPANY_NAME);
    expect(html).not.toContain("</span> · <span");
  });

  it("prints no EDC logo, name or stray dot", () => {
    expect(isEdcCompany("")).toBe(false);
    const texts: TbText[] = [];
    const values = { forRecord: false, revisions: [], companyName: "", companyAddress: "", companyPhone: "", companySite: "", legalLine: "" };
    expect(layoutBrand(values, texts, { x: 0, y: 0, w: 4.05, h: 2.32 }).w).toBe(0);
    expect(texts.map((t) => t.text).join("")).not.toMatch(/EASTERN|·/);
  });

  it("puts no EDC logo on the Cover", () => {
    const facts = coverFacts(blank() as never);
    expect(coverItems(facts, 32.5, 22.9).some((item) => item.kind === "logo")).toBe(false);
  });

  it("still gives Eastern DataComm's own jobs its title block and logo", () => {
    const doc = newProjectDocument({ name: "EDC Job" });
    for (const sheet of allSheets(doc)) expect(sheet.titleBlock.companyName).toBe(DEFAULT_COMPANY_NAME);
    expect(coverItems(coverFacts(doc as never), 32.5, 22.9).some((item) => item.kind === "logo")).toBe(true);
  });
});
