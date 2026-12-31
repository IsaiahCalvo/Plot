import { parseQty, type BomItemField } from "./bom-items.ts";
import { parseFloor } from "./floor-label.ts";
import { applyActionHoldingPages, applyActionsHoldingAll, type PlotAction, type PlotDocument } from "./model.ts";
import { tableText, TOLD } from "./delimited.ts";
import { ipBlockForTag } from "./patching.ts";
import Papa from "papaparse";
import { readXlsxSheet, readXlsxSheets } from "./xlsx.ts";

export const TABULAR_EXTENSIONS = ["xlsx", "xls", "csv", "tsv"] as const;
const WORKBOOK = /\.(xlsx|xls|ods)$/i;

export const MAX_TABULAR_ROWS = 50_000;
export const MAX_TABULAR_COLS = 200;

function checkTabularSize(rows: number, columns: number): void {
  if (columns > MAX_TABULAR_COLS) throw new Error("Use a spreadsheet with at most 200 columns.");
  if (rows > MAX_TABULAR_ROWS + 1) throw new Error("Use a spreadsheet with at most 50,000 data rows and one header row.");
}

export function parseScheduleCsv(text: string): string[][] {
  const bare = text.replace(/^\uFEFF/, "").replace(TOLD, "").replace(/(?:\r\n|[\r\n])$/, "");
  if (!bare) return [];
  const candidates = [",", "\t", ";"].map((delimiter) => {
    const sample = Papa.parse<string[]>(bare, { delimiter, preview: 1, skipEmptyLines: "greedy", fastMode: false });
    return { delimiter, width: sample.errors.length ? 0 : sample.data[0]?.length ?? 0 };
  });
  candidates.sort((a, b) => b.width - a.width);
  const rows: string[][] = [];
  Papa.parse<string[]>(bare, {
    delimiter: candidates[0]!.delimiter,
    fastMode: false,
    step({ data, errors }) {
      const error = errors.find((item) => item.type === "Quotes");
      if (error) throw new Error(`Check the quotes on record ${rows.length + 1} and try again.`);
      checkTabularSize(rows.length + 1, data.length);
      rows.push(data);
    },
  });
  return rows;
}

export async function readTabularRows(name: string, bytes: Uint8Array): Promise<string[][]> {
  if (bytes.length > 20 * 1024 * 1024) throw new Error("Use a spreadsheet under 20 MB.");
  return WORKBOOK.test(name) ? readXlsxSheet(bytes, checkTabularSize) : parseScheduleCsv(tableText(bytes));
}

export const COLUMN_ALIASES = {
  Tag: ["device id", "device tag", "device name", "block name", "item"],
  Type: ["category", "block", "device type", "system"],
  Model: ["part", "part number", "sku"],
  Manufacturer: ["maker", "brand", "mfr", "vendor"],
  Location: ["room", "room number"],
  Floor: ["sheet", "level"],
  Closet: ["idf", "mdf"],
  Cable: ["cable type", "cable tag"],
  Notes: ["note", "remarks", "comment"],
  Qty: ["quantity", "count"],
  "Unit Cost": ["unit price", "price", "cost"],
  Description: ["device description", "item description"],
} as const;

export type ImportColumn = keyof typeof COLUMN_ALIASES;
export const IMPORT_COLUMNS = Object.keys(COLUMN_ALIASES) as ImportColumn[];
export type ColumnMapping = Partial<Record<ImportColumn, number>>;
const fold = (value: string) => value.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");

export function inferColumnMapping(headers: readonly string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  for (const column of IMPORT_COLUMNS) {
    const at = headers.findIndex((header) => [fold(column), ...COLUMN_ALIASES[column]].includes(fold(header)));
    if (at >= 0) mapping[column] = at;
  }
  return mapping;
}

export function inspectTabular(rows: string[][]) {
  checkTabularSize(rows.length, 0);
  for (const row of rows) checkTabularSize(0, row.length);
  const headerAt = rows.findIndex((row) => row.some((cell) => cell.trim()));
  if (headerAt < 0) throw new Error("The file has no column headers.");
  const headers = [...rows[headerAt]!];
  const records = rows.slice(headerAt + 1).flatMap((cells, index) => cells.some((cell) => cell.trim()) ? [{ cells, row: headerAt + index + 2 }] : []);
  const width = records.reduce((maximum, { cells }) => Math.max(maximum, cells.length), headers.length);
  while (headers.length < width) headers.push("");
  return { headers, records, mapping: inferColumnMapping(headers) };
}

export type TabularData = ReturnType<typeof inspectTabular>;

/** The sheets he can bring in from a file (a CSV is one, with no name) and the one Plot picks first. */
export async function readTabularSheets(name: string, bytes: Uint8Array): Promise<{ sheets: { name: string; data: TabularData }[]; pick: number }> {
  if (bytes.length > 20 * 1024 * 1024) throw new Error("Use a spreadsheet under 20 MB.");
  if (!WORKBOOK.test(name)) return { sheets: [{ name: "", data: inspectTabular(await readTabularRows(name, bytes)) }], pick: 0 };
  const { sheets, pick } = await readXlsxSheets(bytes, checkTabularSize);
  if (!sheets.length) throw new Error("The file has no column headers.");
  return { sheets: sheets.map(({ name: sheet, rows }) => ({ name: sheet, data: inspectTabular(rows) })), pick };
}

export type ImportDestination = "devices" | "table" | "bom";

export function mappedCell(cells: readonly string[], mapping: ColumnMapping, field: ImportColumn): string {
  return cells[mapping[field] ?? -1]?.trim() ?? "";
}

export function importDestination(value: string): ImportDestination {
  if (value === "devices" || value === "table" || value === "bom") return value;
  throw new Error("Choose devices, table, or bom.");
}

export type ImportStep = PlotAction | ((document: PlotDocument) => readonly PlotAction[]);

export function applyTabularSteps(document: PlotDocument, steps: readonly ImportStep[]): PlotDocument {
  return applyActionsHoldingAll(document, (apply) => {
    let next = document;
    for (const step of steps) {
      for (const action of typeof step === "function" ? step(next) : [step]) next = apply(next, action);
    }
    return next;
  });
}

type ImportWarning = { row: number; why: string; skipped?: true };
const BOM_COLUMNS: Partial<Record<ImportColumn, BomItemField>> = {
  Tag: "item", Type: "system", Description: "description", Manufacturer: "maker", Model: "partNumber", Qty: "qty", Notes: "note",
};
const DEVICE_COLUMNS = { Description: "description", Model: "model", Location: "location" } as const;

export function planTabularImport(input: {
  document: PlotDocument;
  data: TabularData;
  mapping: ColumnMapping;
  destination: ImportDestination;
  title: string;
  section: string;
}): { actions: ImportStep[]; warnings: ImportWarning[]; imported: number } {
  const { document, data, mapping, destination, title, section } = input;
  const actions: ImportStep[] = [];
  const warnings: ImportWarning[] = [];
  if (destination === "table") {
    const columns = data.headers.map((header, index) => IMPORT_COLUMNS.find((key) => mapping[key] === index) ?? header);
    if (data.records.length) actions.push({ type: "addCustomTable", section, title, headers: columns, rows: data.records.map(({ cells }) => cells) });
    return { actions, warnings, imported: data.records.length };
  }
  const edits: Extract<PlotAction, { type: "setBomItems" }>["edits"][number][] = [];
  let current = document;
  let imported = 0;
  const tags = new Set<string>();
  for (const { cells, row } of data.records) {
    const value = (field: ImportColumn) => mappedCell(cells, mapping, field);
    const tag = value("Tag");
    try {
      if (destination === "bom") {
        if (!tag && !value("Model") && !value("Description")) throw new Error("It has no Tag, Model or Description.");
        parseQty(value("Qty"));
        for (const [column, field] of Object.entries(BOM_COLUMNS)) {
          const text = value(column as ImportColumn);
          if (text) edits.push({ id: `import-row-${row}`, field, value: text });
        }
        const unused = IMPORT_COLUMNS.filter((column) => !BOM_COLUMNS[column] && value(column));
        if (unused.length) warnings.push({ row, why: `The bill of materials doesn't keep ${unused.join(", ")}, so Plot leaves that out.` });
      } else {
        if (!tag) throw new Error("It has no Tag.");
        if (tags.has(fold(tag))) throw new Error(`Tag ${tag} appears twice.`);
        const matches = current.devices.filter((device) => fold(device.name) === fold(tag));
        if (matches.length > 1) throw new Error(`More than one device uses tag ${tag}.`);
        let device = matches[0];
        const type = value("Type");
        const blocks = current.stencil.blocks;
        const exact = blocks.filter((block) => [block.id, block.name].some((name) => type && fold(name) === fold(type)));
        const category = current.stencil.categories.find((item) => type && [item.id, item.name].some((name) => fold(name) === fold(type)));
        const matching = exact.length ? exact : blocks.filter((block) => category && block.categoryId === category.id);
        const block = matching.length === 1 ? matching[0] : (!type ? ipBlockForTag(current.stencil, tag, current.devices) : undefined);
        let next = current;
        const steps: PlotAction[] = [];
        const apply = (action: PlotAction) => {
          next = applyActionHoldingPages({ document: next, action });
          steps.push(action);
        };
        let create: Extract<PlotAction, { type: "createUnplacedDevice" }> | undefined;
        if (!device) {
          if (!block) throw new Error(`Choose a Type that names one Block for ${tag}.`);
          const floorWord = value("Floor");
          const floor = floorWord ? parseFloor(floorWord) ?? current.sections.flatMap(({ sheets }) => sheets).find((sheet) => fold(sheet.id) === fold(floorWord))?.buildingFloor : undefined;
          if (floorWord && floor === undefined) throw new Error(`Could not find floor or sheet ${floorWord}.`);
          create = { type: "createUnplacedDevice", blockId: block.id, buildingFloor: floor };
          apply(create);
          const known = new Set(current.devices.map(({ id }) => id));
          device = next.devices.find(({ id }) => !known.has(id));
          if (!device) throw new Error("Plot could not create this device.");
          apply({ type: "editScheduleField", deviceId: device.id, field: "tag", value: tag });
        } else if (type && block && block.id !== device.blockId) {
          apply({ type: "setDevicesBlock", deviceIds: [device.id], value: block.name });
        }
        for (const [column, field] of Object.entries(DEVICE_COLUMNS)) {
          const text = value(column as ImportColumn);
          if (text) apply({ type: "editScheduleField", deviceId: device.id, field, value: text });
        }
        const unused = (["Manufacturer", "Closet", "Cable", "Notes", "Qty", "Unit Cost"] as const).filter((column) => value(column));
        if (unused.length) warnings.push({ row, why: `A device doesn't keep ${unused.join(", ")}, so Plot leaves that out.` });
        if (matches.length && value("Floor")) warnings.push({ row, why: "The existing device stays on its current floor." });
        if (matches.length && type && !block) warnings.push({ row, why: `Could not match Type ${type}. The existing Block stays in use.` });
        current = next;
        if (create) {
          const edits = steps.slice(1).filter((step) => step.type === "editScheduleField");
          actions.push(create, (after) => {
            // The create action appends a Device with a fresh id on each run.
            const id = after.devices.at(-1)?.id;
            if (!id) throw new Error("Plot could not create this device.");
            return edits.map((edit) => ({ ...edit, deviceId: id }));
          });
        } else {
          actions.push(...steps);
        }
        tags.add(fold(tag));
      }
      imported++;
    } catch (error) {
      warnings.push({ row, why: error instanceof Error ? error.message : String(error), skipped: true });
    }
  }
  if (edits.length) actions.push({ type: "setBomItems", edits });
  return { actions, warnings, imported };
}
