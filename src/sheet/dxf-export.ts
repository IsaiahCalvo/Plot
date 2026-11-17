import { canExportDxf, pageDxf } from "../document/dxf-page.ts";
import { drawingNumber, findSheet } from "../document/sheet.ts";
import { sheetHost } from "./sheet-manage.ts";

/**
 * Export as DXF on a Page's menu (KAL-749): the Page as a DXF file the
 * browser saves, and one line that says what went in and what did not.
 */

/** The browser saves the text as a file of that name. */
function saveText(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/dxf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Whether the Page has a drawing to export, so the menu can offer it. */
export function dxfOffered(sheetId: string): boolean {
  const doc = sheetHost.peek()?.document();
  const sheet = doc ? findSheet(doc, sheetId) : undefined;
  return Boolean(sheet && canExportDxf(sheet));
}

export function exportPageDxf(sheetId: string): void {
  const host = sheetHost.peek();
  const doc = host?.document();
  if (!host || !doc) return;
  try {
    const { text, report } = pageDxf(doc, sheetId);
    saveText(text, report.fileName);
    const units = report.units === "real" ? `in feet and inches at ${report.scale ?? "the Page's scale"}` : "in paper inches, since this Page has no scale";
    const plan = findSheet(doc, sheetId)?.viewport.underlay ? " The floor plan is not in the file, so send it along." : "";
    host.say(`Exported ${drawingNumber(sheetId)} as ${report.fileName}, ${units}.${plan}`);
  } catch (error) {
    host.say(`Plot couldn't export this Page as DXF. ${error instanceof Error ? error.message : ""}`.trim(), "error");
  }
}
