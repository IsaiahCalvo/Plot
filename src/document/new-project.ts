import { withEdcBlockDefaults } from "./block-defaults.ts";
import { frontOf } from "./front-matter.ts";
import { applyAction, createProject, type PlotDocument } from "./model.ts";
import { DEFAULT_COMPANY_NAME } from "./sheet.ts";
import type { CompanyChrome } from "./template.ts";

/**
 * A new Project, the same from the desk's New Project and `plot job new`:
 * the front of the set (A01 Cover, A02 Legend, A03 Drawing List, front-of-set
 * decision 1), the first floor plan B01 where the work starts (workflow audit
 * 14), and Blocks that carry EDC's default Typicals (typicals decision 5).
 *
 * New Project asks once for the Systems Description and the job number
 * (first-use ruling 2026-10-03), so they are not hidden in Title block mode.
 * The Systems Description goes on every Sheet's title block; the job number
 * prints only when typed (decision 7).
 */
export function newProjectDocument(input: { name: string; now?: Date; systemsDescription?: string; jobNumber?: string; site?: string; company?: CompanyChrome;
  /** False for a job made from a walk or another job file: its plans are the file's own, from B01. */
  firstPlan?: boolean }): PlotDocument {
  const blank = createProject(input);
  const seeded: PlotDocument = { ...blank, stencil: withEdcBlockDefaults(blank.stencil) };
  const front = applyAction({ document: seeded, action: { type: "createFrontSheets" }, now: input.now });
  let doc = input.firstPlan === false ? front : applyAction({ document: front, action: { type: "createSheet", section: "B", name: "First Floor Plan", buildingFloor: 1 }, now: input.now });
  const systems = input.systemsDescription?.trim() ?? "";
  if (systems && input.firstPlan !== false) doc = applyAction({ document: doc, action: { type: "editTitleBlockField", sheetId: "B1", edit: { field: "systemsDescription", value: systems } }, now: input.now });
  const jobNumber = input.jobNumber?.trim() ?? "";
  if (jobNumber) doc = { ...doc, front: { ...frontOf(doc), jobNumber } };
  if (input.company) doc = withCompany(doc, input.company);
  return withProjectSite(doc, input.site);
}

/**
 * Every Sheet's firm lines set to one firm's. The desk's Blank document passes NO_COMPANY, so a set made by anyone
 * but Eastern DataComm starts with no one's name, address or legal line; Sheets added later copy them
 * (sheet.ts SET_WIDE_TITLE_FIELDS, front-sheets.ts).
 */
export function withCompany(doc: PlotDocument, company: CompanyChrome): PlotDocument {
  const lines = {
    companyName: company.titleName ?? DEFAULT_COMPANY_NAME,
    companyAddress: company.address,
    companyPhone: company.phone,
    companySite: company.site,
    legalLine: company.legalLine,
  };
  return {
    ...doc,
    ...(company.logo ? { front: { ...frontOf(doc), companyLogo: company.logo } } : {}),
    sections: doc.sections.map((section) => ({
      ...section,
      sheets: section.sheets.map((sheet) => ({ ...sheet, titleBlock: { ...sheet.titleBlock, ...lines } })),
    })),
  };
}

export function withProjectSite(doc: PlotDocument, site?: string): PlotDocument {
  const value = site?.trim();
  if (!value) return doc;
  return {
    ...doc,
    sections: doc.sections.map((section) => ({
      ...section,
      sheets: section.sheets.map((sheet) => ({ ...sheet, titleBlock: { ...sheet.titleBlock, site: value } })),
    })),
  };
}
