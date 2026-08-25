import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parsePlot, PLOT_EXTENSION, serializePlot, type PlotDocument } from "./model.ts";
import { patchingXlsxPathFor, serializePatchingXlsx, snapshotPatching } from "./patching.ts";
import { issueFileName, renderIssuePdf, type PrintScope } from "./print.ts";

export function ensurePlotPath(filePath: string): string {
  return filePath.endsWith(PLOT_EXTENSION) ? filePath : `${filePath}${PLOT_EXTENSION}`;
}

export function plotExists(filePath: string): boolean {
  return existsSync(ensurePlotPath(filePath));
}

export function preparePlotForSave(document: PlotDocument): PlotDocument {
  return {
    ...document,
    scheduleCopies: {
      ...document.scheduleCopies,
      patching: snapshotPatching(document),
    },
  };
}

export function savePlot(input: { document: PlotDocument; path: string }): string {
  const filePath = ensurePlotPath(input.path);
  mkdirSync(path.dirname(filePath), { recursive: true });
  const prepared = preparePlotForSave(input.document);
  writeFileSync(filePath, serializePlot(prepared), "utf8");
  writeFileSync(patchingXlsxPathFor(filePath), serializePatchingXlsx(prepared));
  return filePath;
}

export function saveNewPlot(input: { document: PlotDocument; path: string }): string {
  const filePath = ensurePlotPath(input.path);
  if (existsSync(filePath)) {
    throw new Error(`A PLT named ${path.basename(filePath)} already exists in this job folder`);
  }
  return savePlot(input);
}

export function openPlot(input: { path: string }): PlotDocument {
  const filePath = ensurePlotPath(input.path);
  return parsePlot(readFileSync(filePath, "utf8"));
}

export function issuePlot(input: { document: PlotDocument; path: string; scope?: PrintScope }): string {
  const outPath = input.path.toLowerCase().endsWith(".pdf")
    ? input.path
    : path.join(path.dirname(input.path), issueFileName(input.document.project.name));
  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, renderIssuePdf(input.document, input.scope));
  return outPath;
}

export function listPlotsInJobFolder(input: { folder: string }): string[] {
  return readdirSync(input.folder)
    .filter((name) => name.endsWith(PLOT_EXTENSION))
    .map((name) => path.join(input.folder, name))
    .sort();
}
