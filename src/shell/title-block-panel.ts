import type { PlotAction } from "../document/model.ts";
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
  { field: "companyAddress", label: "Our address" },
  { field: "companyPhone", label: "Phone" },
  { field: "companySite", label: "Website" },
];

const FITTED = new Set<string>(["systemsDescription", "projectName", "site", "address", "drawingTitle"]);

function valueOf(sheet: Sheet, field: TitleBlockTextField): string {
  const tb = sheet.titleBlock as unknown as Record<string, string>;
  return field === "drawingTitle" ? sheet.titleBlock.drawingTitle || sheet.name : String(tb[field] ?? "");
}

export function titleBlockPanelHtml(sheet: Sheet): string {
  const rows = FIELDS.map(({ field, label }) => {
    const value = valueOf(sheet, field);
    const fit = FITTED.has(field) ? titleFieldFit(field as FitField, value) : null;
    const note = fit?.overflows
      ? `<p class="pp-note is-warn">Too long for its box even on two lines. Shorten it.</p>`
      : fit && fit.scale < 1
        ? `<p class="pp-note">${fit.lines === 2 ? "Two lines" : "Shrunk"} at ${Math.round(fit.scale * 100)}% to fit its box.</p>`
        : "";
    return ppKit.row(label, ppKit.input({ edit: "tb-field", value, label, data: `data-tbp-field="${field}" data-sheet-id="${ppKit.esc(sheet.id)}"` })) + note;
  }).join("");
  return ppKit.section("title-block", "Title block", rows) + revisionsSectionHtml(sheet);
}

/** The panel's edit for one of these fields, or null when the input is not one. */
export function titleBlockPanelEdit(field: HTMLInputElement): { action: PlotAction; done: string } | null {
  const name = field.dataset.tbpField as TitleBlockTextField | undefined;
  const sheetId = field.dataset.sheetId ?? "";
  if (!name || !sheetId) return null;
  return { action: { type: "editTitleBlockField", sheetId, edit: { field: name, value: field.value } }, done: "Changed the title block" };
}
