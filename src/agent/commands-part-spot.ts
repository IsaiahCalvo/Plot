import type { PlotAction, PlotDocument } from "../document/model.ts";
import { drawingNumber } from "../document/sheet.ts";
import { nextPartTag, partSpotOf } from "../document/part-spots.ts";
import { placeableParts } from "../document/part-spot-apply.ts";
import { arg, ArgsError, bool, flag, readJson, type Args } from "./args.ts";
import { findDeviceRef, findSheetRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { openJob } from "./session.ts";
import { cableRunsOf } from "../document/set-schedules/cable.ts";
import type { Device } from "../document/device.ts";

/** A head end's donor runs as the Cable Schedule prints them. */
function donorRunsOf(document: PlotDocument, device: Device) {
  return cableRunsOf(document as never).filter((run) => run.deviceId === device.id && run.donorPart);
}

/**
 * `plot device part`: put a part of a Device's Typical on a plan (KAL-698, Black Horse Pike gap 8). A booster's
 * donor antennas are parts of its head-end Typical, so they have no Device; EDC marks each on the roof aerial with
 * its tag (EXT-1) and aim (E or W). The spot stays tied to its head end and its part (part-spots.ts).
 */

const USAGE = "plot device part <job> <device> [<part> (--sheet B03 --at x,y | --tag EXT-1 | --aim E | --clear)] | --from rows.json";

type Row = { device: string; part: string; sheet?: string; at?: string | readonly number[]; tag?: string; aim?: string; clear?: boolean };

const round = (n: number): number => Math.round(n * 1000) / 1000;

/**
 * What the reply lists: the Typical's donor antennas and any part placed, each with its spot (null when it has none),
 * the other parts by id, and the donor runs as the Cable Schedule prints them.
 */
export function partsView(document: PlotDocument, ref: string) {
  const device = findDeviceRef(document, ref);
  const all = placeableParts(document, device);
  const shown = all.filter((part) => part.kind === "donorAntenna" || partSpotOf(device, part.id));
  const parts = shown.map((part) => {
    const spot = partSpotOf(device, part.id);
    return { part: part.id, label: part.label, spot: spot ? { sheet: drawingNumber(spot.sheetId), at: [round(spot.xIn), round(spot.yIn)], tag: spot.tag, aim: spot.aim ?? null } : null };
  });
  const others = all.filter((part) => !shown.includes(part)).map((part) => part.id);
  const runs = donorRunsOf(document, device).map((run) => ({ tag: run.tag, cable: run.code, terminations: run.terminations, length: run.length, pathway: run.pathway }));
  return { device: device.name, parts, ...(others.length ? { otherParts: others } : {}), ...(runs.length ? { donorRuns: runs } : {}) };
}

function pair(value: string | readonly number[] | undefined, what: string): { x: number; y: number } {
  const list = typeof value === "string" ? value.split(/[,\s]+/).filter(Boolean).map(Number) : value ? [...value] : [];
  if (list.length !== 2 || !list.every(Number.isFinite)) throw new ArgsError(`${what} takes two numbers, like 12.5,8`);
  return { x: list[0]!, y: list[1]! };
}

/** One row as the action it takes; tags it gives out are counted so a list numbers EXT-1, EXT-2 ... in order. */
function stepOf(doc: PlotDocument, row: Row, given: string[]): PlotAction {
  const device = findDeviceRef(doc, row.device);
  if (!row.part) throw new ArgsError(`Name the part of ${device.name}'s Typical to place, like DON. Its parts: ${placeableParts(doc, device).map((part) => part.id).join(", ") || "none"}.`);
  const part = placeableParts(doc, device).find((item) => item.id.toUpperCase() === row.part.toUpperCase());
  if (!part) throw new ArgsError(`${device.name}'s Typical has no part ${row.part}. Its parts: ${placeableParts(doc, device).map((item) => item.id).join(", ") || "none"}.`);
  if (row.clear) return { type: "setDevicePartSpot", deviceId: device.id, partId: part.id, spot: null };
  const was = partSpotOf(device, part.id);
  if (!was && (row.sheet === undefined || row.at === undefined)) throw new ArgsError(`${part.id} on ${device.name} has no spot yet: give --sheet and --at.`);
  const sheetId = row.sheet !== undefined ? findSheetRef(doc, row.sheet).id : was!.sheetId;
  const at = row.at !== undefined ? pair(row.at, "--at") : { x: was!.xIn, y: was!.yIn };
  const others = doc.devices.map((item) => (item.id === device.id ? { partSpots: item.partSpots?.filter((spot) => spot.partId !== part.id) } : item));
  const tag = row.tag?.trim() || was?.tag || nextPartTag([...others, { partSpots: given.map((one) => ({ partId: "", sheetId: "", xIn: 0, yIn: 0, tag: one })) }]);
  given.push(tag);
  const aim = row.aim ?? was?.aim;
  return { type: "setDevicePartSpot", deviceId: device.id, partId: part.id, spot: { sheetId, xIn: at.x, yIn: at.y, tag, ...(aim !== undefined ? { aim } : {}) } };
}

function rowsOf(args: Args): Row[] {
  const from = flag(args, "from");
  if (from !== undefined) {
    const list = readJson(from, "--from");
    if (!Array.isArray(list)) throw new ArgsError("--from takes a JSON list of rows, like [{\"device\":\"WP-1-01\",\"part\":\"DON\",\"sheet\":\"B03\",\"at\":\"12,8\",\"tag\":\"EXT-1\",\"aim\":\"E\"}]");
    return list.map((row, i) => {
      if (typeof row !== "object" || row === null || typeof row.device !== "string" || typeof row.part !== "string") throw new ArgsError(`Row ${i + 1} of --from needs a device and a part`);
      return row as Row;
    });
  }
  const one: Row = { device: arg(args, 1, "the Device whose Typical holds the part, like WP-1-01"), part: args.positional[2] ?? "" };
  if (flag(args, "sheet") !== undefined) one.sheet = flag(args, "sheet")!;
  if (flag(args, "at") !== undefined) one.at = flag(args, "at")!;
  if (flag(args, "tag") !== undefined) one.tag = flag(args, "tag")!;
  if (flag(args, "aim") !== undefined) one.aim = flag(args, "aim")!;
  if (bool(args, "clear")) one.clear = true;
  return [one];
}

export const PART_SPOT_COMMANDS: Command[] = [
  {
    name: "device part",
    usage: USAGE,
    summary:
      "Put a part of a Device's Typical on a plan, tied to that Device and part: a booster head end's donor antennas (DON, DON2) on the roof plan, each with its tag (EXT-1; blank gives the next EXT-n) and aim (E, W, NW or degrees from north). The plan prints the mark, its tag and its aim, and the donor run's Cable Schedule length is measured from the spot to the head end's closet (its spot on that plan, or its riser spot) plus the drop down the riser, in place of an estimate. --tag or --aim alone changes a placed part; --clear takes it off the plan. --from takes a JSON list of rows (device, part, sheet, at, tag, aim) as one undo step. With no part it lists the Typical's parts, their spots and the donor runs.",
    run: (ctx, args) => {
      const rows = rowsOf(args);
      const lone = rows.length === 1 && rows[0]!.part === "" ? rows[0]! : null;
      if (lone) return read(ctx, args, (doc) => partsView(doc, lone.device));
      const result = write(ctx, args, (doc) => {
        const given: string[] = [];
        return rows.map((row) => stepOf(doc, row, given));
      }, rows.length > 1 ? `Place ${rows.length} parts on plans` : "Place part on plan");
      if (bool(args, "dry-run")) return result;
      const doc = openJob(ctx.root, arg(args, 0, "the job")).document;
      const names = [...new Set(rows.map((row) => findDeviceRef(doc, row.device).name))];
      return { ...result, devices: names.map((name) => partsView(doc, name)) };
    },
  },
];
