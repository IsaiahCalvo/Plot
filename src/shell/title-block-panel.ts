import type { PlotAction } from "../document/model.ts";
import type { SetIssue } from "../document/front-matter.ts";
import type { Sheet, TitleBlockTextField } from "../document/sheet.ts";
import { titleFieldFit, type FitField } from "../document/title-block-fit.ts";
import { ppKit } from "./selection-panel.ts";
import { revisionsSectionHtml } from "./revisions-panel.ts";

/**
 * Critique 4, finding 15: at Fit the title block's fields are rotated and 5 to
 * 16 px wide, so typing in them is blind. In Title block mode the right panel
 * lists the same fields the right way up at 12 px, the way an AutoCAD
 * attribute editor lists a block's attributes. Typing in either place writes
 * the same field.
 */

const FIELDS: readonly { field: TitleBlockTextField; label: string }[] = [
  { field: "systemsDescription", label: "Systems" },
  { field: "projectName", label: "Project" },
  { field: "site", label: "Site" },
  { field: "address", label: "Address" },
  { field: "drawingTitle", label: "Title" },
  { field: "companyName", label: "Our company" },
  { field: "companyAddress", label: "Our address" },
  { field: "companyPhone", label: "Phone" },
  { field: "companySite", label: "Website" },
];

const FITTED = new Set<string>(["systemsDescription", "projectName", "site", "address", "drawingTitle"]);

function valueOf(sheet: Sheet, field: TitleBlockTextField): string {
  const tb = sheet.titleBlock as unknown as Record<string, string>;
  return field === "drawingTitle" ? sheet.titleBlock.drawingTitle || sheet.name : String(tb[field] ?? "");
}

/**
 * Whose site and address this Sheet prints: the set's, typed once for every
 * Sheet, or its own, for a set that covers several schools (Sheet.ownSite).
 */
function ownSiteHtml(sheet: Sheet): string {
  const off = ppKit.canEdit() ? "" : "disabled";
  const pick = ppKit.selectBox(
    `data-tbp-own-site data-sheet-id="${ppKit.esc(sheet.id)}" ${off}`,
    [
      { value: "set", label: "Same on every Page", on: !sheet.ownSite },
      { value: "own", label: "This Page only", on: Boolean(sheet.ownSite) },
    ],
    "Site and address",
  );
  const note = sheet.ownSite
    ? `<p class="pp-note">This Page keeps its own site and address. Typing here changes no other Page.</p>`
    : `<p class="pp-note">You type the site and address once. Every Page prints them.</p>`;
  return ppKit.row("Site for", pick) + note;
}

/** The Site and address pick list into one action, or null when the select is not it. */
export function ownSiteSelectAction(field: HTMLSelectElement): { action: PlotAction; done: string } | null {
  if (field.dataset.tbpOwnSite === undefined || !field.dataset.sheetId) return null;
  const own = field.value === "own";
  return {
    action: { type: "setSheetOwnSite", sheetId: field.dataset.sheetId, own },
    done: own ? "This Page keeps its own site and address" : "This Page prints the set's site and address",
  };
}

/**
 * The job number, under the address where it prints. It is the set's, so it
 * goes through the cover's own edit (front-panel.ts `front-jobNumber`): typed
 * here or on the cover, it is one number.
 */
function jobNumberHtml(jobNumber: string): string {
  const field = ppKit.row("Job no.", ppKit.input({ edit: "front-jobNumber", kind: "name", value: jobNumber, label: "Job number. Prints under the address on every Page only when you type one", placeholder: "None" }));
  const note = jobNumber.trim()
    ? `<p class="pp-note">Prints under the address on every Page. Clear it to leave it off.</p>`
    : `<p class="pp-note">No job number, so none prints. Type one to print it on every Page.</p>`;
  return field + note;
}

export function titleBlockPanelHtml(sheet: Sheet, issues: readonly SetIssue[] = [], jobNumber = ""): string {
  const rows = FIELDS.map(({ field, label }) => {
    const value = valueOf(sheet, field);
    const fit = FITTED.has(field) ? titleFieldFit(field as FitField, value) : null;
    const note = fit?.overflows
      ? `<p class="pp-note is-warn">Too long for its box even on two lines. Shorten it.</p>`
      : fit && fit.scale < 1
        ? `<p class="pp-note">${fit.lines === 2 ? "Two lines" : "Shrunk"} at ${Math.round(fit.scale * 100)}% to fit its box.</p>`
        : "";
    const input = ppKit.row(label, ppKit.input({ edit: "tb-field", kind: field === "companyPhone" ? "phone" : "name", value, label, data: `data-tbp-field="${field}" data-sheet-id="${ppKit.esc(sheet.id)}"` })) + note;
    return field === "address" ? input + ownSiteHtml(sheet) + jobNumberHtml(jobNumber) : input;
  }).join("");
  return ppKit.section("title-block", "Title block", rows) + revisionsSectionHtml(sheet, issues);
}

/** The panel's edit for one of these fields, or null when the input is not one. */
export function titleBlockPanelEdit(field: HTMLInputElement): { action: PlotAction; done: string } | null {
  const name = field.dataset.tbpField as TitleBlockTextField | undefined;
  const sheetId = field.dataset.sheetId ?? "";
  if (!name || !sheetId) return null;
  return { action: { type: "editTitleBlockField", sheetId, edit: { field: name, value: field.value } }, done: "Changed the title block" };
}
