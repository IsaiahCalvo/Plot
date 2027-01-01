import { canExportDxf, pageDxf, type PageDxf } from "../document/dxf-page.ts";
import { dxfPreviewFacts, dxfToPage } from "../document/dxf-preview-facts.ts";
import { readDxf } from "../document/dxf-read.ts";
import { loadPlanText } from "../document/plan-text-read.ts";
import { drawingNumber, findSheet } from "../document/sheet.ts";
import { pagePdfForPicture } from "./copy-picture.ts";
import { openDxfPreview } from "./dxf-preview.ts";
import { sheetHost } from "./sheet-manage.ts";

/**
 * Export as DXF on a Page's menu (KAL-749): the Page as a DXF file the
 * browser saves, and one line that says what went in and what did not. A
 * preview comes first (dxf-preview.ts), so you can check the file before you
 * send it.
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

/** Save the file and say what went in. */
function writeDxf(sheetId: string, { text, report }: PageDxf, underlay: boolean): void {
  const host = sheetHost.peek();
  saveText(text, report.fileName);
  const units = report.units === "real" ? `in feet and inches at ${report.scale ?? "the Page's scale"}` : "in paper inches, since this Page has no scale";
  const plan = underlay ? " The floor plan is not in the file, so send it along." : "";
  host?.say(`Exported ${drawingNumber(sheetId)} as ${report.fileName}, ${units}.${plan}`);
}

export async function exportPageDxf(sheetId: string): Promise<void> {
  const host = sheetHost.peek();
  const doc = host?.document();
  const sheet = doc ? findSheet(doc, sheetId) : undefined;
  if (!host || !doc || !sheet) return;
  try {
    // The plan's words, as the PDF takes them: a tag keeps off them, so it sits where the Page shows it.
    const words = await loadPlanText(sheet).catch(() => undefined);
    const dxf = pageDxf(doc, sheetId, words);
    let plan: ReturnType<typeof readDxf> | string;
    try {
      plan = readDxf(new TextEncoder().encode(dxf.text));
    } catch (error) {
      plan = error instanceof Error ? error.message : "it has nothing to draw.";
    }
    const make = pagePdfForPicture.peek();
    openDxfPreview({
      number: drawingNumber(sheetId),
      facts: dxfPreviewFacts(doc, sheetId, dxf),
      plan,
      toPage: dxfToPage(sheet),
      paper: { w: sheet.template.paper.widthIn, h: sheet.template.paper.heightIn },
      printPaper: doc.printPaper,
      pagePdf: make ? () => make(sheetId) : null,
      onExport: () => writeDxf(sheetId, dxf, Boolean(sheet.viewport.underlay)),
    });
  } catch (error) {
    host.say(`Plot couldn't export this Page as DXF. ${error instanceof Error ? error.message : ""}`.trim(), "error");
  }
}
