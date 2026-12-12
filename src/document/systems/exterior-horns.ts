import { deviceBuilding } from "../closet-homes.ts";
import { isExisting, isWork } from "../device-status.ts";
import { deviceField, type Device } from "../device.ts";
import { isHornDevice } from "../plan-symbols.ts";
import { seriesPrefix, type SystemHost } from "./host.ts";
import { isPagingSpeaker } from "./paging-zones.ts";
import { jobHasOwnPagingHead } from "./paging-tie-in.ts";
import { pagingPlanOf } from "../paging-plan.ts";

/**
 * A school building paged inside with no horn outside, or with its outside horns all on one side (blind test set 3,
 * job 04 gap 1: the blind run hung 5 horns where EDC hung 14, and nothing asked about the outside). EDC hangs exterior
 * horns on its school paging jobs: Hawthorne Christian hangs 3 on the YMC's north wall, 1 at its front entrance and 6
 * round the Pavilion (zone diagram pp1, 2 and 5; proposal Rev 2.0 p3, 14 x LENSSPKR4 "Outdoor Wall Mounted Horn");
 * Kent Place hangs 19 SPT15A and 4 BDT30A outside (Bogen T-111.A, clickup-rebuilds gap 08); Fort Lee and Watchung
 * hang SPT15A outside (gaps 15 and 19). EDC's System Surveyor paging report gives each school building an Exterior page with
 * its outdoor speaker count, none included (Amity, blind test 04: "Outdoor Speakers Quantity: 0" at Bethany and at Orange,
 * PAGING reports p2), so the hint asks the question; it is never a fault. A warehouse or office job need
 * not: Simon & Schuster hangs every horn inside (blind test set 3, job 03), so the hint asks only on a school job.
 *
 * Once the job records a building's outdoor horn count (`paging outdoor`, from the survey or the sale's PA diagram:
 * Amity's "0 - Outdoor Speakers" on each campus's PA System Diagram, blind test 04 inputs), the hint follows it: none
 * wanted, no hint; some wanted, a hint only while fewer hang outside. Set 1's Amity replay fired on Bethany, where the
 * survey wants none (round 8 regress.md). Horns at every outside door: Hawthorne hangs most of its 14 by the exterior
 * doors (diagram pp1, 2 and 5), but Fort Lee hangs one SPT15A at Entrance 2 only (clickup-rebuilds gap 15), so the
 * evidence splits and the hint still clears once two sides have a horn (rule-evidence-audit.md, owner's call).
 */

const SCHOOL = /\b(school|schools|academy|campus|district|boe|board of education|elementary|college|university|high school)\b/i;
const EXTERIOR = /\b(exterior|outside|outdoor|ext\.?)\b/i;
/** A horn in one of these is inside (estimate.ts INDOOR_HORN_ROOM, the LENS tool's indoor horn rows). */
const INDOOR = /\b(gym|gymnasium|cafeteria|cafe|auditorium|multi-?purpose|kitchen|natatorium|pool|shop|warehouse|indoor|interior|hall|room|office|lobby|corridor)\b/i;

type Side = "north" | "south" | "east" | "west" | "front" | "rear";
export type ExteriorHornHint = { readonly building: string; readonly kind: "none" | "oneSide" | "short"; readonly horns: readonly string[]; readonly side?: Side; readonly wanted?: number };

const whereOf = (device: Device): string => `${deviceField(device, "location")} ${device.description ?? ""}`;
/** A paging horn, or a LENS wireless horn (WHN), which pages the outside too: Amity's ball fields (blind test 04). */
const isHorn = (host: SystemHost, device: Device): boolean => isHornDevice(host as never, device) || /^(HRN|WHN)$/i.test(seriesPrefix(host, device));

/** A horn hung outside: its words say so, or it names no indoor room. */
function outsideHorn(device: Device): boolean {
  const where = whereOf(device);
  return EXTERIOR.test(where) || !INDOOR.test(where);
}

function schoolJob(host: SystemHost & { readonly project?: { readonly name?: string } }): boolean {
  const titles = (host.sections ?? []).flatMap((section) => section.sheets).map((sheet) => `${sheet.building ?? ""} ${(sheet as { titleBlock?: { projectName?: string } }).titleBlock?.projectName ?? ""}`);
  return SCHOOL.test([host.project?.name ?? "", ...titles].join(" "));
}

/** The side a horn's Location names: "Exterior, north of Y102", "main entrance" (the front). */
function namedSide(device: Device): string | null {
  const where = whereOf(device).toLowerCase();
  const word = /\b(north|south|east|west|front|rear|back|entrance|entry)\b/.exec(where)?.[1];
  if (!word) return null;
  return word === "entrance" || word === "entry" ? "front" : word === "back" ? "rear" : word;
}

/**
 * The side a horn stands on: the side its Location names, else the edge of its plan's paging Devices it is nearest.
 * Hawthorne's YMC horns read "Exterior, north of Y102" and "north of Y135" at the plan's two north corners.
 */
function sideOf(device: Device, all: readonly Device[]): string | null {
  const at = device.placement;
  if (at.kind !== "placed") return null;
  const named = namedSide(device);
  if (named) return `${at.sheetId}:${named}`;
  const here = all.flatMap((one) => (one.placement.kind === "placed" && one.placement.sheetId === at.sheetId ? [one.placement] : []));
  const xs = here.map((p) => p.xIn);
  const ys = here.map((p) => p.yIn);
  const edges: [Side, number][] = [["west", at.xIn - Math.min(...xs)], ["east", Math.max(...xs) - at.xIn], ["north", at.yIn - Math.min(...ys)], ["south", Math.max(...ys) - at.yIn]];
  return `${at.sheetId}:${edges.sort((a, b) => a[1] - b[1])[0]![0]}`;
}

/** Each school building paged inside whose outside has no horn, or horns on one side only. Empty off a school job. */
export function exteriorHornHints(host: SystemHost): ExteriorHornHint[] {
  // A speaker-only add-on ties into the owner's paging and asks nothing of the outside (NWR7, blind test 05).
  if (!schoolJob(host) || !jobHasOwnPagingHead(host as never)) return [];
  const placed = host.devices.filter((device) => isWork(device) && device.placement.kind === "placed");
  const paging = placed.filter((device) => isPagingSpeaker(host, device));
  // A horn kept where it hangs (existing, not removed or a later phase's) still pages the outside: 11 kept horns on
  // Exterior Locations read "none hang outside" (KAL-612 set 10 job 03, an occupied school's remodel whose front and
  // rear exterior paging zones the job recorded with `paging outdoor --horns 11`).
  const standing = host.devices.filter((device) => (isWork(device) || isExisting(device)) && device.placement.kind === "placed");
  // An outdoor speaker hung outside pages the outside as a horn does: Worcester hangs 19 AXIS D4200-VE network strobe
  // speakers with weather visors on the outside walls of its four schools, and no horn (blind test set 11 job 02, bid
  // pages 63 to 66; round 2 bug B5 asked each building for a horn). Only a Location that says so: a speaker names no horn.
  const horns = standing.filter((device) => (isHorn(host, device) && outsideHorn(device)) || (isPagingSpeaker(host, device) && EXTERIOR.test(whereOf(device))));
  const byBuilding = new Map<string, Device[]>();
  for (const device of paging) byBuilding.set(deviceBuilding(host as never, device), [...(byBuilding.get(deviceBuilding(host as never, device)) ?? []), device]);
  const out: ExteriorHornHint[] = [];
  for (const [building, devices] of byBuilding) {
    const outside = horns.filter((device) => deviceBuilding(host as never, device) === building);
    const wanted = recordedOutdoorHorns(host, building);
    if (wanted !== null) {
      if (outside.length < wanted) out.push({ building, kind: "short", horns: outside.map((horn) => horn.name), wanted });
      continue;
    }
    if (devices.length < 4 && outside.length === 0) continue;
    if (outside.length === 0) {
      out.push({ building, kind: "none", horns: [] });
      continue;
    }
    const sides = new Set(outside.map((horn) => sideOf(horn, devices)).filter((side): side is string => side !== null));
    if (sides.size === 1) out.push({ building, kind: "oneSide", horns: outside.map((horn) => horn.name), side: [...sides][0]!.split(":")[1] as Side });
  }
  return out;
}

/** The outdoor horns the job records for a building (`paging outdoor`), else for the whole job, else null. */
export function recordedOutdoorHorns(host: SystemHost, building: string): number | null {
  const counts = pagingPlanOf(host as never).outdoorHorns ?? {};
  const key = Object.keys(counts).find((name) => name.trim().toLowerCase() === building.trim().toLowerCase());
  if (key !== undefined) return counts[key]!;
  return counts[""] ?? null;
}

/** The job check hint as one line, or null. A hint, never a fault. */
export function exteriorHornHint(host: SystemHost): string | null {
  const hints = exteriorHornHints(host);
  if (hints.length === 0) return null;
  const name = (hint: ExteriorHornHint) => hint.building || "The building";
  const lines = hints.map((hint) => (hint.kind === "none"
    ? `${name(hint)} has paging inside but no horn outside.`
    : hint.kind === "short"
      ? `The job records ${hint.wanted} outdoor horn${hint.wanted === 1 ? "" : "s"} for ${name(hint)}, and ${hint.horns.length || "none"} hang${hint.horns.length === 1 ? "s" : ""} outside.`
      : `${name(hint)}'s outside horns (${hint.horns.join(", ")}) all hang on its ${hint.side} side.`));
  const first = hints.find((hint) => hint.kind !== "short");
  // Words stay general: no customer, school or answer key (Plot is sold to any contractor).
  const record = first ? ` A school's paging survey counts the outdoor horns of each building, even when the answer is none. Record that count and Plot follows it: plot paging outdoor <job>${first.building ? ` --building "${first.building}"` : ""} --horns 0.` : "";
  return `${lines.join(" ")} Add horns where doors, play areas or fields need a page, or check with the owner that none are wanted.${record}`;
}
