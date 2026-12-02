import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import type { SetWarning } from "./issue-checks.ts";
import { isLayerHidden, LAYER_VIEW_CONES, isDeviceHidden } from "./layers.ts";
import { unrunDataCables, type CheckHost } from "./links/check.ts";
import { cableRunsOf } from "./set-schedules/cable.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import { drawingNumber, SET_WIDE_TITLE_FIELDS, type Sheet } from "./sheet.ts";
import { aimOptics, deviceViewCone } from "./view-cone-resolve.ts";

/**
 * The "better than SE-011" checks Issue can read off the job before the PDF is drawn
 * (docs/reference/beat-schneider.md; the command line's `plot job check` runs the same
 * ones on the printed set): title block lines that read two ways across the set, a
 * camera that shows no view on its plan, a cable whose Cable Schedule row names no far end.
 */

const TITLE_WORDS: Record<string, string> = {
  projectName: "Project name",
  systemsDescription: "Systems Description",
  site: "Site",
  address: "Address",
  companyName: "Company name",
  companyAddress: "Company address",
  companyPhone: "Company phone",
  companySite: "Company web site",
  legalLine: "Property notice",
};

type TitleSheet = Pick<Sheet, "ownSite" | "building">;

/**
 * The groups of Sheets a title block line must read the same across. A Sheet with its own site (a second school in
 * one set) prints its own Site and Address on purpose. On a campus job (two or more buildings named by `sheet
 * building`) the site and address belong to a building, as `sheet title` keeps them: each building's Sheets agree
 * among themselves, and the Sheets of no building (the cover, the riser) among themselves. Ringwood (blind test 2
 * job 07) typed each school's site on its own Sheet and failed job check until `sheet own-site` ran on each.
 */
export function titleLinePools<T extends TitleSheet>(sheets: readonly T[], field: string): T[][] {
  const site = field === "site" || field === "address";
  if (!site) return [[...sheets]];
  const key = (sheet: T) => (sheet.building ?? "").trim().toLowerCase();
  // A building with an own-site Sheet has its own site on every Sheet of it: own-site on B03 and not on B02, both
  // Facilities Maintenance, still warned that B02's site differs from the set's (set 9 job 04 bug 6).
  const ownBuildings = new Set(sheets.filter((sheet) => sheet.ownSite).map(key).filter(Boolean));
  const pool = sheets.filter((sheet) => !sheet.ownSite && !ownBuildings.has(key(sheet)));
  const buildings = new Set(pool.map(key).filter(Boolean));
  if (buildings.size < 2) return [pool];
  const groups = new Map<string, T[]>();
  for (const sheet of pool) groups.set(key(sheet), [...(groups.get(key(sheet)) ?? []), sheet]);
  return [...groups.values()];
}

/** Check 9: a set-wide title block line most Sheets agree on and a few do not. SE-011's job number reads three ways. */
export function titleLinesThatDiffer(sheets: readonly Sheet[]): SetWarning[] {
  const out: SetWarning[] = [];
  for (const field of ["projectName", ...SET_WIDE_TITLE_FIELDS] as const) for (const pool of titleLinePools(sheets, field)) {
    const groups = new Map<string, Sheet[]>();
    for (const sheet of pool) {
      const value = sheet.titleBlock[field].trim();
      groups.set(value, [...(groups.get(value) ?? []), sheet]);
    }
    if (groups.size < 2) continue;
    const ranked = [...groups].sort((a, b) => b[1].length - a[1].length);
    const [most, ...rest] = ranked;
    const odd = rest.flatMap(([, list]) => list);
    out.push({ kind: "titleDiffers", field, label: TITLE_WORDS[field] ?? field, most: most![0], others: rest.map(([value]) => value), sheetId: odd[0]!.id, numbers: odd.map((sheet) => drawingNumber(sheet.id)) });
  }
  return out;
}

type ConeHost = Parameters<typeof deviceViewCone>[0];

/** Check 6: a camera on a plan that prints no view, Sheet by Sheet. A Sheet with View cones hidden is his choice. */
export function camerasWithNoView(host: { readonly devices: readonly Device[] }, sheets: readonly Sheet[]): SetWarning[] {
  const out: SetWarning[] = [];
  const document = host as unknown as ConeHost;
  for (const sheet of sheets) {
    // A site Sheet with no plan under it is blank paper on purpose (Camden's pole Sheet).
    if (sheet.kind !== "plan" || !sheet.viewport.underlay || isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES)) continue;
    const blind = host.devices.filter((device) => {
      if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id || isDeviceHidden(sheet.layerStates, device)) return false;
      return aimOptics(document, device).kind === "lens" && !deviceViewCone(document, sheet, device);
    });
    if (blind.length > 0) out.push({ kind: "noView", sheetId: sheet.id, number: drawingNumber(sheet.id), tags: blind.map((device) => device.name), deviceId: blind[0]!.id });
  }
  return out;
}

/** Check 7: cables whose Cable Schedule row names no far end: a blank To and no closet. A switch by others leaves To blank on purpose. */
export function cablesWithNoEnd(host: SetScheduleHost): SetWarning[] {
  const work = new Map(host.devices.filter(isWork).map((device) => [device.id, device]));
  // A panel's network drop with no run already reads "Not landed" in the link problems: one warning, not two.
  const told = new Set(unrunDataCables(host as unknown as CheckHost).map((item) => item.deviceId));
  const open = cableRunsOf(host).filter((run) => !run.byOthers && !run.part && !run.to.trim() && !run.closet.trim() && run.code !== "TBD" && work.has(run.deviceId) && !(told.has(run.deviceId) && /^A\d+$/i.test(run.code)));
  if (open.length === 0) return [];
  const tags = [...new Set(open.map((run) => run.tag || run.device))];
  return [{ kind: "noFarEnd", tags, deviceId: open[0]!.deviceId }];
}
