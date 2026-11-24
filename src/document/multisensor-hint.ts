import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { feetBetween } from "./range-resolve.ts";
import { allSheets } from "./sheet.ts";
import { ONE_POLE_FT } from "./set-schedules/bom-poles.ts";
import { cameraProductOf } from "./wall-fields/poe-injectors.ts";
import type { WallFieldHost } from "./wall-fields/closets.ts";

/**
 * Three or more single-view cameras on one pole: one four-sensor camera may do their work (blind test 3 job 01,
 * Carteret Chrome Park, gap 1). The Borough's sketch drew four camera views at each light pole; EDC hung one Verkada
 * CH63-E on each of 11 poles (INT p.2 legend "(11) External 4 X 8MP (44 Views)", calculator CH63-2TBE-HW x11) on
 * pendant caps, Plot's pole Typical R17, where Plot's run placed 44 bullets. A hint only: Plot changes nothing.
 */

/** Fewest single cameras on one pole that make the hint. */
export const MULTISENSOR_HINT_MIN = 3;

const SINGLE = new Set(["dome", "miniDome", "bullet", "corner", "modular"]);

/**
 * A telephoto or license plate bullet stays: a multisensor's wide lenses can't read a plate. EDC kept 4 CB62-TE beside
 * its 11 CH63-E at Carteret Chrome Park (Ext p.1 legend; calculator CB62-512TE-HW x4); Plot's hint swept 5 into the swap.
 */
const PLATE = /telephoto|license plate|\bLPR\b/i;

/** A Location that names a pole: "Pole 1, Football NW corner". */
const POLE_WORDS = /\bpole\b/i;

export type PoleGroup = { readonly where: string; readonly tags: readonly string[] };

/** Groups of single-view Verkada cameras that share a pole: one Location naming a pole, or within ONE_POLE_FT on a plan. */
export function sharedPoles(host: WallFieldHost): PoleGroup[] {
  const cameras = host.devices.filter((device) => {
    if (!isWork(device) || device.placement.kind !== "placed") return false;
    const product = cameraProductOf(host, device);
    return product?.maker === "Verkada" && SINGLE.has(product.form ?? "") && !PLATE.test(product.what);
  });
  const sheets = new Map(allSheets(host as never).map((sheet) => [sheet.id, sheet]));
  const parent = cameras.map((_, index) => index);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  const locationOf = (device: Device): string => (device.fields?.location ?? "").trim().toLowerCase();
  cameras.forEach((a, i) => {
    for (let j = 0; j < i; j += 1) {
      const b = cameras[j]!;
      const sameSheet = a.placement.kind === "placed" && b.placement.kind === "placed" && a.placement.sheetId === b.placement.sheetId;
      const named = POLE_WORDS.test(locationOf(a)) && locationOf(a) === locationOf(b);
      const sheet = sameSheet && a.placement.kind === "placed" ? sheets.get(a.placement.sheetId) : undefined;
      const feet = sheet ? feetBetween(sheet, a, b) : null;
      if ((sameSheet && named) || (feet !== null && feet <= ONE_POLE_FT)) parent[find(i)] = find(j);
    }
  });
  const groups = new Map<number, Device[]>();
  cameras.forEach((device, index) => groups.set(find(index), [...(groups.get(find(index)) ?? []), device]));
  return [...groups.values()]
    .filter((group) => group.length >= MULTISENSOR_HINT_MIN)
    .map((group) => {
      const tags = group.map((device) => device.name).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      const where = (group[0]!.fields?.location ?? "").trim() || tags[0]!;
      return { where, tags };
    })
    .sort((a, b) => a.tags[0]!.localeCompare(b.tags[0]!, undefined, { numeric: true }));
}

/** The job check hint, or null when no pole holds three or more single cameras. */
export function multisensorHint(host: WallFieldHost): string | null {
  const groups = sharedPoles(host);
  if (groups.length === 0) return null;
  const shown = groups.slice(0, 6).map((group) => `${group.where}: ${group.tags.join(", ")}`);
  const more = groups.length > shown.length ? ` and ${groups.length - shown.length} more` : "";
  return `${groups.length === 1 ? "One pole holds" : `${groups.length} poles each hold`} ${MULTISENSOR_HINT_MIN} or more single cameras (${shown.join("; ")}${more}). One Verkada CH63-E four-sensor camera may replace them on each pole, on pole Typical R17, as EDC did at Carteret Chrome Park. Plot changes nothing. To try it, place a CH63-E with plot device add <job> --block "Verkada CH63-E" --typical R17 and delete the cameras it replaces.`;
}
