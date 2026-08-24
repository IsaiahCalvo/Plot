import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parsePlot, PLOT_EXTENSION, serializePlot, type PlotDocument } from "./model.ts";

export function ensurePlotPath(filePath: string): string {
  return filePath.endsWith(PLOT_EXTENSION) ? filePath : `${filePath}${PLOT_EXTENSION}`;
}

export function savePlot(input: { document: PlotDocument; path: string }): string {
  const filePath = ensurePlotPath(input.path);
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, serializePlot(input.document), "utf8");
  return filePath;
}

export function openPlot(input: { path: string }): PlotDocument {
  const filePath = ensurePlotPath(input.path);
  return parsePlot(readFileSync(filePath, "utf8"));
}

export function listPlotsInJobFolder(input: { folder: string }): string[] {
  return readdirSync(input.folder)
    .filter((name) => name.endsWith(PLOT_EXTENSION))
    .map((name) => path.join(input.folder, name))
    .sort();
}
