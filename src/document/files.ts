import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PLOT_EXTENSION, type PlotDocument } from "./model.ts";
import { readPlot, writePlot } from "./plot-store.ts";
import { issueFileName, renderIssuePdf, type PrintScope } from "./print.ts";
import type { PrintPaper } from "./print-paper.ts";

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

export async function issuePlot(input: { document: PlotDocument; path: string; scope?: PrintScope; paper?: PrintPaper }): Promise<string> {
  const outPath = input.path.toLowerCase().endsWith(".pdf")
    ? input.path
    : path.join(path.dirname(input.path), issueFileName(input.document.project.name));
  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, await renderIssuePdf(input.document, input.scope, input.paper));
  return outPath;
}

export function listPlotsInJobFolder(input: { folder: string }): string[] {
  return readdirSync(input.folder)
    .filter((name) => name.endsWith(PLOT_EXTENSION))
    .map((name) => path.join(input.folder, name))
    .sort();
}
