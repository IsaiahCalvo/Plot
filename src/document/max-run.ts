import { gaugeText, isExistingCable, type CableType } from "./cable-types.ts";
import { readerSwapOnly } from "./door-takeover.ts";
import { deviceField, hasExtender, type Device } from "./device.ts";
import { rawRunAllowanceFt } from "./cable-allowances.ts";
import { distance, type Point } from "./geom.ts";
import { deviceRunOn, nearestOnPolyline, planScaleOf, routeTowardEnd, roundingOf, SLACK_FT, type Pathway } from "./pathways.ts";
import { bubbleCodes, cableRunsOf, type CableRun } from "./set-schedules/cable.ts";
import { cableTypeOf, panelFor, typicalOf, type SetScheduleHost } from "./set-schedules/table.ts";
import { drawnReaderWire } from "./reader-models.ts";
import { statusOf } from "./device-status.ts";
import { panelAtDoor } from "./panel-at-door.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";
import { jobKey, sameJob } from "./job-key.ts";
import { setRunReach } from "./closet-homes.ts";
import { ESTIMATE_STEP_FT, estimatedRouteRawFeet } from "./set-schedules/route-estimate.ts";
import { closetsOf } from "./links/types.ts";

/**
 * How long one cable may run. Ethernet (CAT 5e, 6, 6A) stops at a 100 m
 * (328 ft) channel; the patch cords at both ends take up to 10 m, so the
 * installed run warns at 295 ft (TIA-568 permanent link, 90 m). Other cables
 * warn only when the Cable Type carries its own limit. Without a scale there
 * is no length, so no warning.
 */
export const ETHERNET_MAX_RUN_FT = 295;

/**
 * Extended-reach outdoor CAT 6 (A8, Paige GameChanger OSP): 2.5 Gbps and 100 W PoE to 656 ft, 200 m (Paige data sheet
 * 258320804). EDC runs it to pole cameras past 295 ft with no pole switch (Hillsdale Memorial Park, blind test set 2 job 06).
 */
export const EXTENDED_REACH_MAX_RUN_FT = 656;

/** Cable sold to run Ethernet and PoE past 100 m: its application says "Extended Reach". */
export function isExtendedReach(type: Pick<CableType, "application">): boolean {
  return /extended reach/i.test(type.application);
}

/** Extended-reach cable rated for outdoors or burial (A8), not the riser one run inside a building (A9). */
export function isOutdoorExtendedReach(type: Pick<CableType, "application" | "installation">): boolean {
  return isExtendedReach(type) && /outdoor|burial/i.test(`${type.application} ${type.installation}`);
}

/**
 * Indoor CAT 6 (or 5e) that stops at 295 ft: extended-reach riser CAT 6 (A9, Paige GameChanger 258310333, CMR) carries
 * 2.5 Gbps and 100 W PoE to 656 ft (Paige data sheet). EDC ran one camera on it past 295 ft inside a building, beside
 * standard CAT 6 for the rest (Kuhl Corporation, blind test 4 job 03: install note "C-1-08 will receive GameChanger
 * cable"; scope 2.2 "one new GameChanger extended-distance run"). CAT 6A stays out: the cable tops out at 2.5 Gbps.
 */
export function isIndoorEthernet(type: Pick<CableType, "description" | "application" | "installation">): boolean {
  return isEthernet(type) && !isExtendedReach(type) && !/outdoor|burial/i.test(`${type.application} ${type.installation}`) && gaugeText(type) !== "CAT 6A";
}

/** Outdoor or direct-burial Ethernet that stops at 295 ft: an extended-reach outdoor cable (A8) goes farther with no pole switch. */
export function isOutdoorEthernet(type: Pick<CableType, "description" | "application" | "installation">): boolean {
  return isEthernet(type) && !isExtendedReach(type) && /outdoor|burial/i.test(`${type.application} ${type.installation}`);
}

/**
 * A door's cables (bughunt 21, Left 5; ruling 2026-10-13): Verkada's wire guide for its access controllers
 * ("Recommended Wires for Access Controllers") rates a reader 250 ft on 22 AWG, 300 ft on 20 AWG and 500 ft
 * on 18 AWG, power 600 ft on 22 AWG and 1,500 ft on 18 AWG, a REX and a door contact 1,500 ft. A reader
 * cable is held to its thinnest conductor; a door composite (L, LW) names no gauge, so its 22 AWG reader
 * pair sets it at 250 ft.
 */
const READER_FT: Readonly<Record<number, number>> = { 18: 500, 20: 300, 22: 250 };
const POWER_FT: Readonly<Record<number, number>> = { 18: 1500, 22: 600 };
export const DOOR_PART_MAX_FT = 1500;

function thinnestAwg(description: string): number | null {
  const gauges = [...description.matchAll(/(\d+)\s*AWG/gi)].map((m) => Number(m[1]));
  return gauges.length ? Math.max(...gauges) : null;
}

/**
 * An OSDP reader on a panel other than Verkada's (KAL-612 fixes 158; blind test set 9 job 02, set 8 job 03). Its data
 * runs on RS-485, which the reader makers rate far past Wiegand: HID's Signo install guide (PLT-03704) gives OSDP a
 * 4,000 ft bus and 1,640 ft between nodes on 24 AWG, against Wiegand's 500 ft on 18 AWG and 300 ft on 20 AWG; Mercury's
 * LP1502 install manual gives the RS-485 reader pair 2,000 ft on 24 AWG (TTL and F/2F readers 500 ft on 18 AWG), with
 * 12 to 24 VDC and 300 mA a reader port. What is left is the reader's power pair: OSDP cable (L1 and its composite L)
 * carries the data on a 22 AWG pair and power on 18 AWG (cable-types.ts), and Verkada's wire guide rates powered field
 * devices 1,500 ft on 18 AWG and 600 ft on 22 AWG. So the reader stops where its power pair stops, never past HID's
 * 1,640 ft. The engineer's Baxter ES set (RSA, E002 access distances) runs reader C33-1 352 ft to TR1 on a new panel;
 * Plot's 250 ft failed it. Verkada's readers keep Verkada's own 250 ft on 22 AWG.
 */
export const OSDP_NODE_MAX_FT = 1640;

function thickestAwg(description: string): number | null {
  const gauges = [...description.matchAll(/(\d+)\s*AWG/gi)].map((m) => Number(m[1]));
  return gauges.length ? Math.min(...gauges) : null;
}

/** True when the Device's Typical draws an RS-485 (OSDP) reader on a panel that is not Verkada's. */
function osdpReaderDoor(host: Host, device: Device): boolean {
  const wiring = typicalOf(host, device)?.wiring;
  // "OSDP card reader (e.g. HID Signo, Verkada AD34)" names Verkada only as an example: the door is still a Mercury one.
  if (!wiring || wiring.parts.some((part) => /verkada/i.test((part.productId ?? "").replace(/\(e\.g\.[^)]*\)/gi, "")))) return false;
  return wiring.parts.some((part) => part.kind === "cardReader" && drawnReaderWire(part) === "osdp");
}

/** Which door limit a cable falls under, or null when it is not a door's cable. `osdp`: the door is an OSDP reader on a non-Verkada panel. */
function doorLimit(type: Pick<CableType, "description" | "application">, osdp = false): { maxFt: number; words: string } | null {
  const app = type.application;
  const awg = thinnestAwg(type.description);
  if (osdp && /card reader/i.test(app) && /\bOSDP\b|RS-?485/i.test(app)) {
    const power = thickestAwg(type.description) ?? 18;
    const maxFt = Math.min(OSDP_NODE_MAX_FT, POWER_FT[power] ?? (power > 18 ? 600 : 1500));
    return { maxFt, words: `An OSDP card reader on ${power} AWG power` };
  }
  if (/card reader/i.test(app)) {
    const gauge = awg ?? 22;
    const maxFt = READER_FT[gauge] ?? (gauge > 22 ? 250 : 500);
    return { maxFt, words: `A card reader on ${gauge} AWG` };
  }
  if (/door lock/i.test(app)) {
    const gauge = awg ?? 18;
    return { maxFt: POWER_FT[gauge] ?? (gauge > 18 ? 600 : 1500), words: `A door lock on ${gauge} AWG` };
  }
  if (/request to exit|door contact/i.test(app)) return { maxFt: DOOR_PART_MAX_FT, words: /exit/i.test(app) ? "A request to exit" : "A door contact" };
  return null;
}

/** The limit in feet, or null when this cable has none. 0 on the type means "no limit". */
export function cableMaxRunFt(type: Pick<CableType, "description" | "application"> & { readonly maxRunFt?: number }, osdp = false): number | null {
  if (typeof type.maxRunFt === "number" && Number.isFinite(type.maxRunFt)) return type.maxRunFt > 0 ? type.maxRunFt : null;
  const cat = /^CAT (5e|6|6A|6E)$/.test(gaugeText(type));
  if (cat && /ethernet|data/i.test(type.application)) return isExtendedReach(type) ? EXTENDED_REACH_MAX_RUN_FT : ETHERNET_MAX_RUN_FT;
  return doorLimit(type, osdp)?.maxFt ?? null;
}

/** What a warning calls the cable: "CAT 6", "A card reader on 22 AWG", or the gauge or code. */
export function cableLimitWords(type: Pick<CableType, "code" | "description" | "application"> & { readonly maxRunFt?: number }, osdp = false): string {
  // A limit he typed is his, not Verkada's: name the cable, not the rule.
  if (typeof type.maxRunFt === "number") return gaugeText(type) || type.code;
  if (isExtendedReach(type) && /^CAT /.test(gaugeText(type))) return `Extended-reach ${gaugeText(type)}`;
  return doorLimit(type, osdp)?.words ?? (gaugeText(type) || type.code);
}

/** True for a door's own cable, so a warning says to land it on a nearer panel (not a nearer closet). */
export function isDoorCable(type: Pick<CableType, "description" | "application">): boolean {
  return doorLimit(type) !== null;
}

/** A Device whose routed cable is longer than its cable allows. */
export type RunOver = {
  readonly deviceId: string;
  readonly tag: string;
  readonly sheetId: string;
  readonly pathwayId: string;
  readonly code: string;
  /** "CAT 6", or the code when the cable has no gauge words. */
  readonly cableWords: string;
  readonly lengthFt: number;
  readonly maxFt: number;
  readonly overFt: number;
  /** Ethernet with no extender yet, so the warning can offer one. */
  readonly ethernet?: true;
  /** Outdoor CAT 6 (A7) that extended-reach outdoor CAT 6 (A8) would carry the whole way, so the warning offers it. */
  readonly farther?: string;
  /** Indoor CAT 6 (A1) that extended-reach riser CAT 6 (A9) would carry the whole way, so the warning offers it. */
  readonly reach?: string;
};

type Host = SetScheduleHost;

/**
 * The limit once a PoE extender sits midway (Device field `extender`): Ethernet gets a second 100 m channel from the
 * extender on, so the run may go twice as far. Other cables keep their own limit.
 */
function withExtender(device: Pick<Device, "fields">, type: Pick<CableType, "description" | "application"> & { readonly maxRunFt?: number }, maxFt: number | null): number | null {
  return maxFt !== null && hasExtender(device) && isEthernet(type) ? maxFt * 2 : maxFt;
}

/** CAT 5e, 6 or 6A carrying data: the cable a PoE extender lengthens. */
export function isEthernet(type: Pick<CableType, "description" | "application">): boolean {
  return /^CAT (5e|6|6A|6E)$/.test(gaugeText(type)) && /ethernet|data/i.test(type.application);
}

// Homing asks how far an Ethernet run reaches each closet, so a pick past 295 ft can take a nearer closet in the
// building (closet-homes.ts reachHome, KAL-612 fixes 126). A run with a PoE extender or extended-reach cable has no
// 295 ft limit here.
setRunReach({
  limit: (host, device) => {
    // Homing runs on lighter hosts too (a delete's, a bare test's): with no Cable Types there is no cable to hold.
    const full = host as Partial<Host>;
    if (!Array.isArray(full.cableTypes) || !Array.isArray(full.sections) || !Array.isArray(full.typicals) || !full.stencil) return null;
    const limit = deviceMaxRun(host as Host, device);
    return limit?.ethernet && limit.maxFt <= ETHERNET_MAX_RUN_FT ? limit.maxFt : null;
  },
  feet: (host, device, closet) => {
    const landing = closetsOf(host as Host).find((item) => item.id === closet.id) ?? null;
    // The cable as installed: the route plus the slack and drop the job sets (closet slack, Device slack, ceiling drop)
    // (#657). TIA-568's 90 m counts every foot of horizontal cable, service loops too. The old padded estimate
    // always added 10 ft: 30 ft of closet slack took a 280 ft route to 300 ft with no move, and 0 ft still moved 286 ft.
    // Rounded as the schedule rounds an estimate, to 5 ft steps with its 0.1 ft give, so a job with no settings keeps
    // its closets: a 285.05 ft route stays at 295 ft, within the limit (Codex on PR 663).
    const raw = landing ? estimatedRouteRawFeet(host as Host, device, landing) : null;
    return raw === null ? null : Math.max(ESTIMATE_STEP_FT, Math.ceil((raw + SLACK_FT + rawRunAllowanceFt(host as Host, deviceField(device, "mountHeight")) - 0.1) / ESTIMATE_STEP_FT) * ESTIMATE_STEP_FT);
  },
});

/** The tightest limit among the Device's cables, with the code that sets it. */
export function deviceMaxRun(host: Host, device: Device): { code: string; words: string; maxFt: number; ethernet?: true } | null {
  let best: { code: string; words: string; maxFt: number; ethernet?: true } | null = null;
  // Cable already in the walls is no new run to hold to a limit: a takeover door's wiring, a Cable Type marked existing (KAL-699 gap 2).
  if (readerSwapOnly(device)) return null;
  const osdp = osdpReaderDoor(host, device);
  for (const { code, composite } of bubbleCodes(host, device)) {
    const type = cableTypeOf(host, code);
    if (isExistingCable(type) || (composite && isExistingCable(cableTypeOf(host, composite)))) continue;
    const maxFt = type ? withExtender(device, type, cableMaxRunFt(type, osdp)) : null;
    if (type && maxFt !== null && (!best || maxFt < best.maxFt)) best = { code, words: hasExtender(device) && isEthernet(type) ? `${cableLimitWords(type)} with a PoE extender midway` : cableLimitWords(type, osdp), maxFt, ...(isEthernet(type) && !hasExtender(device) ? { ethernet: true as const } : {}) };
  }
  return best;
}

/**
 * The length the Cable Schedule prints for each Device's cable, by code: the
 * drawn route with the backbone leg on to the closet it lands in, or a length
 * typed on the run. The limit check reads these, so a reader homed to IDF 1
 * that lands in the MDF is held to its whole length, as G04 prints it (bughunt 35).
 */
function scheduleFeet(host: Host): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  for (const row of cableRunsOf(host)) {
    if (row.feet === null) continue;
    const codes = out.get(row.deviceId) ?? new Map<string, number>();
    codes.set(row.code, Math.max(codes.get(row.code) ?? 0, row.feet));
    out.set(row.deviceId, codes);
  }
  return out;
}

/** Every routed Device over its cable's limit on this Sheet. None when the plan has no scale. */
export function runsOverOn(host: Host, sheet: Sheet): RunOver[] {
  if (!sheet.pathways?.length || !planScaleOf(sheet)) return [];
  // Each paint of a plan with routes asked again, and each answer read the
  // whole Cable Schedule: 6 to 8 ms of every click there (2026-10-21).
  const key = jobKey(host);
  if (!overCache || !sameJob(overCache.key, key)) overCache = { key, bySheet: new Map() };
  const known = overCache.bySheet.get(sheet);
  if (known) return [...known];
  const found = overOn(host, sheet);
  overCache.bySheet.set(sheet, found);
  return [...found];
}

let overCache: { key: readonly unknown[]; bySheet: Map<Sheet, readonly RunOver[]> } | null = null;

function overOn(host: Host, sheet: Sheet): RunOver[] {
  let printed: Map<string, Map<string, number>> | null = null;
  return host.devices.flatMap((device) => {
    const run = device.placement.kind === "placed" && device.placement.sheetId === sheet.id ? deviceRunOn(sheet, device, roundingOf(host), rawRunAllowanceFt(host, deviceField(device, "mountHeight"))) : null;
    if (!run || run.lengthFt === null) return [];
    const limit = deviceMaxRun(host, device);
    if (!limit) return [];
    printed ??= scheduleFeet(host);
    const lengthFt = printed.get(device.id)?.get(limit.code) ?? run.lengthFt;
    if (lengthFt <= limit.maxFt) return [];
    const farther = fartherCable(host, limit.code, lengthFt);
    const reach = limit.ethernet ? reachCable(host, limit.code, lengthFt) : null;
    return [{ deviceId: device.id, tag: device.name, sheetId: sheet.id, pathwayId: run.pathwayId, code: limit.code, cableWords: limit.words, lengthFt, maxFt: limit.maxFt, overFt: lengthFt - limit.maxFt, ...(limit.ethernet ? { ethernet: true as const } : {}), ...(farther ? { farther } : {}), ...(reach ? { reach } : {}) }];
  });
}

/** The job's extended-reach outdoor cable code when this outdoor CAT 6 run is past 295 ft and within its 656 ft, else null. */
export function fartherCable(host: Host, code: string, lengthFt: number): string | null {
  const type = cableTypeOf(host, code);
  if (!type || !isOutdoorEthernet(type) || lengthFt > EXTENDED_REACH_MAX_RUN_FT) return null;
  const types = (host as { readonly cableTypes?: readonly CableType[] }).cableTypes ?? [];
  return types.find((one) => isOutdoorExtendedReach(one) && isEthernet(one) && !one.existing && !one.byOthers)?.code ?? "A8";
}

/** The job's extended-reach riser cable code when this indoor CAT 6 run is past 295 ft and within its 656 ft, else null. */
export function reachCable(host: Host, code: string, lengthFt: number): string | null {
  const type = cableTypeOf(host, code);
  if (!type || !isIndoorEthernet(type) || lengthFt > EXTENDED_REACH_MAX_RUN_FT) return null;
  const types = (host as { readonly cableTypes?: readonly CableType[] }).cableTypes ?? [];
  return types.find((one) => isExtendedReach(one) && !isOutdoorExtendedReach(one) && isEthernet(one) && !one.existing && !one.byOthers)?.code ?? "A9";
}

/** "give it extended-reach CAT 6 (A9), which goes 656 ft" */
export const reachWords = (code: string): string => `give it extended-reach CAT 6 (${code}), which goes ${EXTENDED_REACH_MAX_RUN_FT} ft`;

/** Every Device over its limit, Sheet by Sheet. */
export function runsOver(host: Host): RunOver[] {
  return host.sections.flatMap((section) => section.sheets.flatMap((sheet) => runsOverOn(host, sheet)));
}

/** "C-1-03 is 405 ft. CAT 6 stops at 295 ft, so it is 110 ft over." */
export function runOverText(over: RunOver, withSheet = false): string {
  const where = withSheet ? ` on ${drawingNumber(over.sheetId)}` : "";
  return `${over.tag}${where} runs ${over.lengthFt} ft. ${over.cableWords} stops at ${over.maxFt} ft, so it is ${over.overFt} ft over.`;
}

/** The route past the limit: from the point where the cable reaches its limit to the closet end. */
export function overSection(pathway: Pathway, device: Point, maxFt: number, paperInPerWorldIn: number): Point[] {
  const budgetIn = (maxFt - SLACK_FT) * 12 * paperInPerWorldIn;
  // A closed loop is walked the shorter way round, as its cable is measured (pathways.ts toEndIn).
  const pts = routeTowardEnd(pathway.points, device);
  const near = nearestOnPolyline(pts, device);
  let left = budgetIn - near.distance;
  if (left <= 0) return [near.point, ...pointsAfter(pts, near.alongIn)];
  let walked = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const length = distance(a, b);
    const end = walked + length;
    if (end > near.alongIn) {
      const from = Math.max(walked, near.alongIn);
      const room = end - from;
      if (room >= left) {
        const t = (from - walked + left) / (length || 1);
        return [{ xIn: a.xIn + (b.xIn - a.xIn) * t, yIn: a.yIn + (b.yIn - a.yIn) * t }, ...pts.slice(i)];
      }
      left -= room;
    }
    walked = end;
  }
  return [];
}

function pointsAfter(points: readonly Point[], alongIn: number): Point[] {
  let walked = 0;
  for (let i = 1; i < points.length; i += 1) {
    walked += distance(points[i - 1]!, points[i]!);
    if (walked > alongIn) return points.slice(i);
  }
  return [];
}

/** A cable with no drawn route whose estimated length is past its cable's limit (bughunt 21). */
export type EstimateOver = {
  readonly deviceId: string;
  readonly tag: string;
  readonly cableTag: string;
  readonly sheetId: string;
  readonly cableWords: string;
  readonly lengthFt: number;
  readonly maxFt: number;
  readonly door?: true;
  readonly ethernet?: true;
  /** Outdoor CAT 6 that extended-reach outdoor CAT 6 would carry the whole way (RunOver's `farther`). */
  readonly farther?: string;
  /** Indoor CAT 6 that extended-reach riser CAT 6 would carry the whole way (RunOver's `reach`). */
  readonly reach?: string;
  /** Old cable kept, landing on a new panel: the panel it cannot reach (blind test 01, round 3 bug 6). */
  readonly reusedTo?: string;
};

/**
 * Plot's estimate prints on the Cable Schedule as a length; when it is past the limit (a WAP across a
 * plant, 365 ft of CAT 6), the set should not go out silently. A drawn route is checked by runsOverOn.
 */
export function estimatesOver(host: Host): EstimateOver[] {
  return cableRunsOf(host).flatMap((row) => {
    if (row.existing && row.reachFt !== undefined) return reusedOver(host, row);
    // Every estimate, not only "no route drawn": one along a home run that does not serve the Device is no drawn route either (bughunt 35).
    if (row.feet === null || row.existing || !/^Estimate:/i.test(row.pathway)) return [];
    const type = cableTypeOf(host, row.code);
    const device = host.devices.find((item) => item.id === row.deviceId);
    const osdp = !!device && osdpReaderDoor(host, device);
    const maxFt = type ? withExtender(device ?? {}, type, cableMaxRunFt(type, osdp)) : null;
    if (!type || maxFt === null || row.feet <= maxFt || device?.placement.kind !== "placed") return [];
    const farther = fartherCable(host, row.code, row.feet);
    const reach = isEthernet(type) && !hasExtender(device) ? reachCable(host, row.code, row.feet) : null;
    return [{ deviceId: row.deviceId, tag: row.device, cableTag: row.tag, sheetId: device.placement.sheetId, cableWords: cableLimitWords(type, osdp), lengthFt: row.feet, maxFt, ...(isDoorCable(type) ? { door: true as const } : {}), ...(isEthernet(type) && !hasExtender(device) ? { ethernet: true as const } : {}), ...(farther ? { farther } : {}), ...(reach ? { reach } : {}) }];
  });
}

/**
 * Old wire kept at a door ends where the old controller was. When it lands on a new panel (not a Replace that stands
 * where the old one stood) farther than the cable goes, it cannot reach: round 1 of blind test 01 warned of CR-1-06 at
 * about 425 ft past 250 ft, and the warning went when the gym door kept its cable (round 3 bug 6). EDC put an AC12 by
 * the gym for that door, "with existing wiring" (Lopatcong MS, EDC p.1).
 */
function reusedOver(host: Host, row: CableRun): EstimateOver[] {
  const device = host.devices.find((item) => item.id === row.deviceId);
  const panel = device ? panelFor(host, device) : null;
  // A takeover door (Hardware "Existing, reused") hands its wiring to a panel that takes the old one's place: Mt Holly's
  // new AC62s stood in the Troves' rooms (KAL-699 gap 2). Its 285 ft estimates were false, so it is not asked.
  // A panel's own network cable home is no door wire on a panel: a panel outside the closet reused its old drop (KAL-775).
  if (!device || device.placement.kind !== "placed" || readerSwapOnly(device) || !panel || panel.id === device.id || statusOf(panel) !== "new" || panelAtDoor(panel)) return [];
  // The kept cable's own words (L1 reader, L4 lock): its existing twin says "Existing Cable Reused, ...".
  const own = cableTypeOf(host, row.code);
  const type = own && !isExistingCable(own) ? own : cableTypeOf(host, row.code.replace(/X$/i, "")) ?? own;
  const osdp = osdpReaderDoor(host, device);
  const maxFt = type ? cableMaxRunFt(type, osdp) : null;
  if (!type || maxFt === null || row.reachFt! <= maxFt) return [];
  return [{ deviceId: row.deviceId, tag: row.device, cableTag: row.tag, sheetId: device.placement.sheetId, cableWords: cableLimitWords(type, osdp), lengthFt: row.reachFt!, maxFt, ...(isDoorCable(type) ? { door: true as const } : {}), reusedTo: panel.name }];
}

/** "W-01-02 (WAP-1-02) on B01 is about 365 ft by Plot's estimate. CAT 6 stops at 295 ft. ..." */
export function estimateOverText(over: EstimateOver): string {
  if (over.reusedTo) return `${over.cableTag} (${over.tag}) on ${drawingNumber(over.sheetId)} keeps its old cable, but new panel ${over.reusedTo} is about ${over.lengthFt} ft away by Plot's estimate. ${over.cableWords} stops at ${over.maxFt} ft, so the old cable cannot reach it. Put a panel where the old controller was, or run new cable to ${over.reusedTo}.`;
  const fix = over.farther ? `Draw its route to measure it, or give it extended-reach outdoor CAT 6 (${over.farther}), which goes ${EXTENDED_REACH_MAX_RUN_FT} ft with no pole switch.` : over.door ? `Land ${over.tag} on a panel nearer the door, or draw its route to measure it.` : over.ethernet && over.reach ? `Draw its route to measure it, send ${over.tag} to a nearer closet, ${reachWords(over.reach)}, or select it and set Extender to PoE extender midway.` : over.ethernet ? `Draw its route to measure it, send ${over.tag} to a nearer closet, or select it and set Extender to PoE extender midway.` : `Draw its route to measure it, or send ${over.tag} to a nearer closet.`;
  return `${over.cableTag} (${over.tag}) on ${drawingNumber(over.sheetId)} is about ${over.lengthFt} ft by Plot's estimate. ${over.cableWords} stops at ${over.maxFt} ft. ${fix}`;
}
