import { readFileSync } from "node:fs";
import { parseDelimited } from "../document/delimited.ts";
import type { Block } from "../document/device.ts";
import { ArgsError } from "./args.ts";
import { parseCategoryMap } from "./survey-import.ts";

/**
 * `plot device import --verkada-csv export.csv` (Bunge, ClickUp job 83 gap 1): Verkada Command's Site Planner export
 * lists each device's SKU and its Device ID, and its licences and mounts on rows of their own with the same Device ID,
 * but no spot. Each device row becomes an unplaced Device on the Schedule, for the user to drop on the plan. The SKU's
 * model picks the Block by exact name only ("CD63-512E-HW" is the CD63-E); a model with no Block is listed, never
 * guessed. Licences and mounts come from the Typicals and the licence schedule, so they are counted, not added.
 */

export type VerkadaRow = { readonly sku: string; readonly model: string; readonly deviceId: string; readonly name: string; readonly serial: string; readonly line: string };
export type VerkadaPlan = { readonly rows: Record<string, string>[]; readonly blocks: Record<string, number>; readonly skipped: { readonly sku: string; readonly why: string }[]; readonly notDevices: Record<string, number> };

/**
 * Verkada's SKU as its model: "-HW" off, and the storage size out ("CD63-512E-HW" is CD63-E, "CY63-1TBE-HW" CY63-E,
 * "CB62-512TE-HW" CB62-TE). A SKU with no storage keeps its name ("TD33-HW" is TD33, "BZ11-HW" BZ11).
 */
export function verkadaModel(sku: string): string {
  const bare = sku.trim().toUpperCase().replace(/-HW$/, "");
  const m = /^([A-Z]{2}\d{2})-\d+(?:TB|GB)?(T?E)?$/.exec(bare);
  return m ? `${m[1]}${m[2] ? `-${m[2]}` : ""}` : bare;
}

/** Licences, mounts and other add-ons: bought through the Typicals and the licence schedule, never a Device. */
const NOT_A_DEVICE = /^(LIC|ACC|SVC|SUB)-/i;

export function readVerkadaCsv(file: string): VerkadaRow[] {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    throw new ArgsError(`There is no file ${file}`);
  }
  const [head, ...body] = parseDelimited(text, ",");
  const cols = (head ?? []).map((cell) => cell.trim().toLowerCase());
  const at = (...names: string[]) => cols.findIndex((c) => names.includes(c));
  const sku = at("sku");
  if (sku < 0) throw new ArgsError(`${file} has no SKU column. Give the CSV that Verkada Command's Site Planner exports.`);
  const id = at("device id", "deviceid");
  const name = at("device name", "name", "camera name");
  const serial = at("serial", "serial number", "serial no");
  const line = at("product line");
  return body
    .filter((row) => (row[sku] ?? "").trim())
    .map((row) => ({ sku: row[sku]!.trim(), model: verkadaModel(row[sku]!), deviceId: id >= 0 ? (row[id] ?? "").trim() : "", name: name >= 0 ? (row[name] ?? "").trim() : "", serial: serial >= 0 ? (row[serial] ?? "").trim() : "", line: line >= 0 ? (row[line] ?? "").trim() : "" }));
}

/** The `device add` rows: one unplaced Device per device row whose model names a Block exactly, or one --map gives. */
export function verkadaRows(rows: readonly VerkadaRow[], blocks: readonly Block[], have: ReadonlySet<string>, mapWords: string | undefined): VerkadaPlan {
  const map = parseCategoryMap(mapWords);
  const model = (block: Block): string => block.name.trim().toUpperCase().replace(/^VERKADA\s+/, "");
  const out: VerkadaPlan = { rows: [], blocks: {}, skipped: [], notDevices: {} };
  for (const row of rows) {
    if (NOT_A_DEVICE.test(row.sku)) {
      out.notDevices[row.sku] = (out.notDevices[row.sku] ?? 0) + 1;
      continue;
    }
    const named = map.get(row.model.toLowerCase()) ?? map.get(row.sku.toLowerCase());
    const block = named ? blocks.find((one) => one.name.toLowerCase() === named.block.toLowerCase() || model(one) === named.block.toUpperCase()) : blocks.find((one) => model(one) === row.model);
    if (!block) {
      out.skipped.push({ sku: row.sku, why: named ? `no Block ${named.block}` : `no Block named ${row.model}: give --map "${row.model}=<Block>"` });
      continue;
    }
    const key = row.deviceId || row.serial;
    if (key && have.has(key.toLowerCase())) {
      out.skipped.push({ sku: row.sku, why: "already on the job (its Device ID)" });
      continue;
    }
    out.rows.push({
      block: block.name,
      // A model on a Block of another name (a TD33 on the IC Block) is typed on the Device; a camera Block names its own.
      ...(named ? { model: row.model } : {}),
      ...(key ? { oldTag: key } : {}),
      ...(row.name ? { description: row.name } : {}),
      ...(named?.typical ? { typical: named.typical } : {}),
    });
    out.blocks[block.name] = (out.blocks[block.name] ?? 0) + 1;
  }
  return out;
}
