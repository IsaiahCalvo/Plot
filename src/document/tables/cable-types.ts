import type { PlotDocument } from "../model.ts";
import { cablesInSet } from "../front-data.ts";
import { plural, type ColumnSpec, type TableSpec } from "./spec.ts";

/**
 * The Cable Types table (BUILD-PLAN slice 15): the job's cable codes in the
 * Legend's own columns (Schneider SEC-A02), one row per Cable Type. Every
 * white cell writes that Cable Type, so a fix made here prints on the Legend,
 * the Cable Schedule, the bubbles and the Typicals at once. A02's right panel
 * opens it; it also sits in the Schedules pane and goes to and from Excel by
 * its Type code like every other table.
 */

const cell = (key: string, header: string, weight: number, field: "code" | "description" | "application" | "installation" | "maker" | "partNumber", align?: "center"): ColumnSpec => ({
  key,
  header,
  weight,
  edit: { kind: "cableType", field },
  ...(align ? { align } : {}),
});

export const CABLE_TYPE_COLUMNS: readonly ColumnSpec[] = [
  cell("code", "Type", 0.5, "code", "center"),
  cell("description", "Description", 1.4, "description"),
  cell("application", "Applications", 2.2, "application"),
  cell("installation", "Installation", 1.1, "installation"),
  cell("maker", "Manufacturer", 1.1, "maker"),
  cell("partNumber", "Part No.", 1.1, "partNumber"),
  { key: "legend", header: "On Legend", weight: 0.7, align: "center", why: "Plot prints a Cable Type on the Legend once a Device or a Typical in the set uses it." },
];

export const cableTypesSpec: TableSpec = {
  id: "cableTypes",
  title: "Cable Types",
  unit: "cable type",
  section: "A",
  source: "model",
  matchBy: "Type",
  sheetName: "Cable Types",
  count: (document) => plural(document.cableTypes.length, "cable type"),
  empty: "No Cable Types yet. Add one with its code, like A1.",
  data(document: PlotDocument) {
    const printed = new Set(cablesInSet(document).map((type) => type.id));
    return {
      columns: CABLE_TYPE_COLUMNS,
      rows: document.cableTypes.map((type) => ({
        key: type.id,
        refs: [],
        // The row writes its Cable Type; it finds no Device on the plan.
        target: type.id,
        cells: [type.code, type.description, type.application, type.installation, type.maker, type.partNumber, printed.has(type.id) ? "Yes" : ""],
      })),
    };
  },
};
