import type { PlotDocument } from "../model.ts";
import { panelJob, type PanelHost } from "../panel-layout/index.ts";
import { tagSuffix } from "../panel-layout/build.ts";
import { enclosureScheduleRows } from "../wall-fields/sheets.ts";
import { plural, rowKeys, type ColumnSpec, type TableSpec } from "./spec.ts";

/**
 * The Enclosure Schedule (Schneider SEC-G01): every enclosure on every
 * closet wall, one row each, the rows G01 prints. Read off the closets' gear
 * and the panels, so nothing here takes typing; each column says why.
 */

const GEAR_WHY = "Plot reads this from the closet's gear on its wall layout (G Sheets). Change the closet or its ACP to change it.";

const col = (key: string, header: string, weight: number, why: string, align?: "center"): ColumnSpec => ({ key, header, weight, why, ...(align ? { align } : {}) });

export const ENCLOSURE_COLUMNS: readonly ColumnSpec[] = [
  col("floor", "Floor", 0.5, "Plot reads this from the closet's floor.", "center"),
  col("location", "Location", 1.1, "Plot reads this from the closet's name.", "center"),
  col("name", "Enclosure Name", 1.1, "Plot names the enclosure from its panel's tag.", "center"),
  col("description", "Description", 2.2, GEAR_WHY),
  col("partNumber", "Enclosure Part Number", 1.4, GEAR_WHY, "center"),
  col("panelType", "Panel Type", 0.6, "Plot reads this from the panel layouts (H Sheets).", "center"),
  col("drawing", "Panel Layout Drawing", 0.9, "Plot reads this from the H Sheet that draws this Panel Type.", "center"),
  col("notes", "Notes", 1.6, GEAR_WHY),
];

function enclosureRowsOf(document: PlotDocument) {
  return enclosureScheduleRows(document as unknown as Parameters<typeof enclosureScheduleRows>[0]);
}

export const enclosureSpec: TableSpec = {
  id: "enclosure",
  title: "Enclosure Schedule",
  unit: "enclosure",
  section: "G",
  source: "model",
  matchBy: "Enclosure Name",
  sheetName: "Enclosure Schedule",
  count: (document) => plural(enclosureRowsOf(document).length, "enclosure"),
  empty: "No enclosures yet. Place an ACP on a floor plan.",
  data: (document) => {
    const rows = enclosureRowsOf(document);
    const builds = panelJob(document as unknown as PanelHost).builds;
    // Picking a row finds its panel: the ACP whose tag the enclosure carries.
    const panelOf = (name: string): string =>
      (builds.find((build) => build.panel.tag === name) ?? builds.find((build) => name.endsWith(`-${tagSuffix(build.panel.tag)}`)))?.panel.device.id ?? "";
    const refs = rows.map((row) => panelOf(row.name));
    const keys = rowKeys(rows.map((row) => ({ first: row.name ? `enclosure:${row.name}` : "" })));
    return {
      columns: ENCLOSURE_COLUMNS,
      rows: rows.map((row, index) => ({
        key: keys[index]!,
        refs: refs[index] ? [refs[index]!] : [],
        cells: [row.floor, row.location, row.name, row.description, row.partNumber, row.panelType, row.drawing, row.notes],
      })),
    };
  },
};
