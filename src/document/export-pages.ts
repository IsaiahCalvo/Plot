import { attachedPageCount } from "./print-attachments.ts";
import { isLayerHidden, LAYER_CLOUDS, LAYER_CUSTOMER_MARKS, LAYER_FIELD_MARKS, LAYER_SHAPES, setLayerStateOn } from "./layers.ts";
import { issuedSheets, sheetHasCustomerMarks, type PrintDocument, type PrintScope } from "./print.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Export PDF's choices (Survey's utils/exportPdfModes.js, KAL-1001 E51). Plot
 * has two of Survey's three mark choices: its marks are drawn into the page,
 * so a PDF with marks that stay editable is not one Plot can make.
 */
export type ExportMarkMode = "flattened" | "plain";
export type ExportPageChoice = "all" | "current" | "marked" | "custom";

export const EXPORT_MARK_MODES: readonly { readonly id: ExportMarkMode; readonly label: string; readonly short: string }[] = [
  { id: "flattened", label: "Flattened", short: "Marks are burned into the page, so nobody can move or delete them." },
  { id: "plain", label: "Plain", short: "Just the drawing, with no marks at all." },
];

/** What someone marked over a plan: Annotations and clouds, the field's red lines, and the marks the plan's PDF came with. */
const MARK_LAYERS = [LAYER_SHAPES, LAYER_CLOUDS, LAYER_FIELD_MARKS, LAYER_CUSTOMER_MARKS] as const;

/** "1-3, 6, 9-7" as 1, 2, 3, 6, 7, 8, 9, or why not, in Survey's words. */
export function parsePageList(text: string, numPages: number): { readonly pages: readonly number[] } | { readonly error: string } {
  const raw = text.trim();
  if (!raw) return { error: "Type the pages to export, like 1-3, 6." };
  const set = new Set<number>();
  // "1 - 3" is one range, not three words.
  for (const part of raw.replace(/\s*[-–]\s*/g, "-").split(/[,;\s]+/).filter(Boolean)) {
    const match = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!match) return { error: `"${part}" is not a page or a range like 2-5.` };
    const a = Number(match[1]);
    const b = match[2] ? Number(match[2]) : a;
    if (Math.min(a, b) < 1 || Math.max(a, b) > numPages) return { error: `This PDF has pages 1 to ${numPages}.` };
    for (let page = Math.min(a, b); page <= Math.max(a, b); page += 1) set.add(page);
  }
  return { pages: [...set].sort((x, y) => x - y) };
}

/** Pages in the whole set's PDF: the Sheets, then the attached PDFs. */
export function exportPageCount(document: PrintDocument): number {
  return issuedSheets(document).length + attachedPageCount(document.front?.attachments);
}

/** The open page's place in the set's PDF, or null for a draft, which never goes out with the set. */
export function exportPageOf(document: PrintDocument, sheetId: string | null): number | null {
  const index = issuedSheets(document).findIndex((sheet) => sheet.id === sheetId);
  return index < 0 ? null : index + 1;
}

/** A page Plot draws keeps its shapes: they are the drawing there, not marks over a plan. */
const takesMarks = (sheet: Sheet): boolean => sheet.kind === "plan";

/** The pages (1 is the first) with a mark that prints. The marks a plan's PDF came with are read from the file. */
export async function pagesWithMarks(document: PrintDocument): Promise<number[]> {
  const pages: number[] = [];
  for (const [index, sheet] of issuedSheets(document).entries()) {
    if (!takesMarks(sheet)) continue;
    const drawn = sheet.shapes.some((shape) => (MARK_LAYERS as readonly string[]).includes(shape.layerId) && !isLayerHidden(sheet.layerStates, shape.layerId));
    if (drawn || await sheetHasCustomerMarks(sheet, document.layers)) pages.push(index + 1);
  }
  return pages;
}

/** The set with its marks left off every plan, for Plain. */
export function withoutMarks<T extends PrintDocument>(document: T): T {
  return {
    ...document,
    sections: document.sections.map((section) => ({
      ...section,
      sheets: section.sheets.map((sheet) => takesMarks(sheet)
        ? { ...sheet, layerStates: MARK_LAYERS.reduce((states, id) => setLayerStateOn(states, id, { hidden: true }), sheet.layerStates) }
        : sheet),
    })),
  };
}

/** One name rule: "Maple.pdf", and "Maple-p3.pdf" or "Maple-p3-7.pdf" for some of its pages. */
export function exportFileName(stem: string, extension: string, scope: PrintScope): string {
  const pages = scope.kind === "pages" ? scope.pages : [];
  const range = pages.length === 0 ? "" : pages.length === 1 ? `-p${pages[0]}` : `-p${pages[0]}-${pages[pages.length - 1]}`;
  return `${stem}${range}.${extension}`;
}
