import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PLOT_EXTENSION, type PlotDocument } from "./model.ts";
import { readPlot, writePlot } from "./plot-store.ts";
import { issueFileName, renderDraftPdf, renderIssuePdf, type PrintScope } from "./print.ts";
import { packPdf } from "./pdf-pack.ts";

export function ensurePlotPath(filePath: string): string {
  return filePath.endsWith(PLOT_EXTENSION) ? filePath : `${filePath}${PLOT_EXTENSION}`;
}

export function plotExists(filePath: string): boolean {
  return existsSync(ensurePlotPath(filePath));
}

export function preparePlotForSave(document: PlotDocument): PlotDocument {
  return document;
}

/** Atomic, with a backup of the file it replaces. `plot-store.ts` has the rules. */
export function savePlot(input: { document: PlotDocument; path: string; baseRevision?: string | null }): string {
  const filePath = ensurePlotPath(input.path);
  writePlot({ document: preparePlotForSave(input.document), path: filePath, baseRevision: input.baseRevision });
  return filePath;
}

export function saveNewPlot(input: { document: PlotDocument; path: string }): string {
  const filePath = ensurePlotPath(input.path);
  writePlot({ document: preparePlotForSave(input.document), path: filePath, create: true });
  return filePath;
}

export function openPlot(input: { path: string }): PlotDocument {
  return readPlot(ensurePlotPath(input.path)).document;
}

/** The set, or with `draftSheetId` that one Sheet marked as a draft (slice 19). */
export async function issuePlot(input: { document: PlotDocument; path: string; scope?: PrintScope; draftSheetId?: string }): Promise<string> {
  const outPath = input.path.toLowerCase().endsWith(".pdf")
    ? input.path
    : path.join(path.dirname(input.path), issueFileName(input.document.project.name));
  mkdirSync(path.dirname(outPath), { recursive: true });
  // The file that goes out is packed (pdf-pack.ts): the same pages, a fraction of the size.
  writeFileSync(outPath, await packPdf(input.draftSheetId ? await renderDraftPdf(input.document, input.draftSheetId) : await renderIssuePdf(input.document, input.scope)));
  return outPath;
}

export function listPlotsInJobFolder(input: { folder: string }): string[] {
  return readdirSync(input.folder)
    .filter((name) => name.endsWith(PLOT_EXTENSION))
    .map((name) => path.join(input.folder, name))
    .sort();
}
