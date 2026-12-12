import { deviceField, type Device } from "../document/device.ts";
import type { PlotDocument } from "../document/model.ts";
import { orderByPosition } from "../document/renumber.ts";
import { flag, type Args } from "./args.ts";
import { deviceRefWords, findBlockRef, findDeviceRef } from "./refs.ts";

/**
 * Which Devices `device renumber` numbers, and in what order (KAL-692).
 *
 * - Devices named after the job: those, in the order named (Visio's Number Shapes in click order).
 * - `--block SPK`: every Device of that Block's Series, on every Sheet.
 * - `--order old-tag`: by the number sales gave each one (its Old Tag), as EDC's NWR7 add-on runs SPK-001 to
 *   SPK-024 in sales' order (blind test 05, Elements list). `--order plan`: Sheet by Sheet, then across each plan
 *   row by row. `--order given`: as named. A `--block` pick with no `--order` takes old-tag when any of them has
 *   an Old Tag, else plan.
 */

export type RenumberOrderWord = "given" | "old-tag" | "plan";

const ORDERS: readonly RenumberOrderWord[] = ["given", "old-tag", "plan"];

/** "12" of an Old Tag "12" or "SPK-12"; null with no number. */
function oldNumber(device: Device): number | null {
  const found = /(\d+)\s*$/.exec(deviceField(device, "oldTag").trim());
  return found ? Number(found[1]) : null;
}

/** Sheet by Sheet in the set's order, then row by row across each plan; unplaced Devices last, by tag. */
function planOrder(document: PlotDocument, devices: readonly Device[]): Device[] {
  const sheets = document.sections.flatMap((section) => section.sheets.map((sheet) => sheet.id));
  const byId = new Map(devices.map((device) => [device.id, device]));
  const out: Device[] = [];
  for (const sheetId of sheets) {
    const spots = devices.flatMap((device) => (device.placement.kind === "placed" && device.placement.sheetId === sheetId ? [{ id: device.id, xIn: device.placement.xIn, yIn: device.placement.yIn }] : []));
    out.push(...orderByPosition(spots, "rows", 0.25).map((id) => byId.get(id)!));
  }
  const rest = devices.filter((device) => !out.includes(device)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return [...out, ...rest];
}

/** By Old Tag number; ties and Devices with none keep plan order after them. */
function oldTagOrder(document: PlotDocument, devices: readonly Device[]): Device[] {
  const plan = planOrder(document, devices);
  const at = new Map(plan.map((device, index) => [device.id, index]));
  const key = (device: Device): number => oldNumber(device) ?? Number.POSITIVE_INFINITY;
  return [...plan].sort((a, b) => key(a) - key(b) || at.get(a.id)! - at.get(b.id)!);
}

/** The Series `--block` gives its pick: a Device moved to the Block (`device block`) takes the Block's tags. */
export function renumberSeries(document: PlotDocument, args: Args): string | undefined {
  const blockRef = flag(args, "block");
  return blockRef ? findBlockRef(document, blockRef).seriesId : undefined;
}

export function renumberPick(document: PlotDocument, args: Args): string[] {
  const refs = args.positional.slice(1);
  const blockRef = flag(args, "block");
  const word = flag(args, "order");
  if (word !== undefined && !ORDERS.includes(word as RenumberOrderWord)) throw new Error(`--order takes ${ORDERS.join(", ")}.`);
  if (refs.length > 0 && blockRef) throw new Error("Name the Devices or give --block, not both.");
  let picked: Device[];
  if (blockRef) {
    const block = findBlockRef(document, blockRef);
    // A Device moved to this Block with `device block` keeps its old tags until renumbered (Brigantine, blind test
    // set 4 job 04 bug 6: "No Device uses ATS Signboard's tags yet" after 13 signs moved to it).
    picked = document.devices.filter((device) => device.seriesId === block.seriesId || device.blockId === block.id);
    if (picked.length === 0) throw new Error(`No Device uses ${blockRef}'s tags yet, so there is nothing to renumber.`);
  } else {
    if (refs.length === 0) throw new Error("Name at least one Device by its tag, like C-1-01, or give --block SPK");
    picked = deviceRefWords(document, refs).map((ref) => findDeviceRef(document, ref));
  }
  const order = (word as RenumberOrderWord | undefined) ?? (blockRef ? (picked.some((device) => oldNumber(device) !== null) ? "old-tag" : "plan") : "given");
  const sorted = order === "old-tag" ? oldTagOrder(document, picked) : order === "plan" ? planOrder(document, picked) : picked;
  return [...new Set(sorted.map((device) => device.id))];
}
