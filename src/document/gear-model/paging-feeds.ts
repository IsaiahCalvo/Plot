import { inExistingRack } from "../set-schedules/bom-cabinets.ts";
import { isExisting, isWork } from "../device-status.ts";
import { isDcSignalTypical } from "../dc-signal.ts";
import { floorLabel } from "../floor-label.ts";
import type { Device } from "../device.ts";
import type { Typical } from "../typicals.ts";
import { deviceHome, systemHead, type HomeHost } from "../closet-homes.ts";
import { zoneFeeds, pastChannelFeeds, ampProduct, ampPartOf, deviceTapWatts, isAmplifier } from "../systems/paging-zones.ts";
import { typicalOfDevice, type SystemHost } from "../systems/host.ts";
import { isPurvisHead } from "../systems/paging-purvis-head.ts";

type AmpHost = Pick<SystemHost, "stencil" | "typicals">;
import { homeRunsOf, type Closet, type WallFieldHost } from "../wall-fields/closets.ts";
import { DEFAULT_TAP_W, PAGING_AMP, PAGING_INTERFACE, headEnds, tapOf, type HeadEndBox } from "./head-ends.ts";
import type { Equipment } from "../wall-fields/catalog.ts";
import { NQ_RACK } from "../typical-gen/presets/av-nyquist-parts.ts";
import { nqAmpUnits } from "../systems/paging-products.ts";

/**
 * Speaker lines on the wall layouts (bughunt 2, finding 13): a speaker whose
 * Zone an AMP on the plan feeds runs home to that AMP's closet, as strobes
 * run to the LENS cabinet. Only speakers no AMP feeds get a closet amplifier
 * of their own (head-ends.ts), so one AMP in the MDF never grows a second
 * amplifier in each IDF.
 */

export type PagingPlan = {
  /** Speakers whose U1 run leaves this closet for their AMP's closet. */
  readonly leaving: readonly Device[];
  /** Speakers homed elsewhere whose AMP is here. */
  readonly arriving: readonly Device[];
  /** The gear on this closet's wall. */
  readonly boxes: readonly HeadEndBox[];
  /** Speakers homed here whose zone an AMP lists past its channels: on no amplifier, and no stand-in feeds them. */
  readonly noChannel: readonly Device[];
};

// A speaker line on any gauge: 18/2 (U1), or 16/2 (U1H) and 14/2 (U1L) once Bogen's loss chart steps a zone up
// (paging-wire-step.ts). G01's Terminations left out every speaker on U1L (blind test set 3, job 04 bug 2).
const isU1 = (code: string) => /^U1[HL]?$/.test(code);

/** The closet an AMP on the plan sits in: the one that lists it, else the riser's home rule, else its floor's. */
export function ampCloset(host: WallFieldHost, closets: readonly Closet[], amp: Device): Closet | undefined {
  const listed = closets.find((c) => [...c.field, ...c.headEnds].some((d) => d.id === amp.id));
  if (listed) return listed;
  const home = deviceHome(host as unknown as HomeHost, amp);
  return closets.find((c) => c.key === home?.closet.id) ?? closets.find((c) => c.floor === amp.buildingFloor) ?? closets[0];
}

/**
 * A plan AMP as wall gear: the amplifier its Typed model names, else the one
 * the zones check counts (ampProduct: the AMP Block's V18, a Nyquist
 * NQ-A4060-G2). A Nyquist amplifier hangs in V18's 10U wall cabinet; only a
 * typed legacy TPU keeps the TPU60B box (decisions audit 3: the wall layout
 * drew every AMP as a TPU60B while its Typical and the zones check said
 * NQ-A4060-G2).
 */
/**
 * Most AC current each amplifier takes, amps: Bogen spec sheets 740-00153C (NQ-A G2: 4, 6, 12 A) and TPU600-G2
 * (100-240 VAC, 6.0 A). Watchung gap 10: the wall layouts read 0.00 A for every NQ-A4060-G2.
 */
/*
 * The 2-channel NQ-A G2 from Bogen spec sheet 740-00152D: maximum AC current 2, 3 and 6 A; NQ-A2060-G2 and NQ-A2120-G2
 * are 1/2 rack width x 1RU, NQ-A2300-G2 2RU. G01 printed "Per model" for an NQ-A2060-G2 and left it out of the closet's
 * current (blind test set 3, job 04 bug 3).
 */
const AMP_AC_A: Readonly<Record<string, number>> = { "NQ-A4060-G2": 4, "NQ-A4120-G2": 6, "NQ-A4300-G2": 12, "NQ-A2060-G2": 2, "NQ-A2120-G2": 3, "NQ-A2300-G2": 6, "TPU600-G2": 6 };


export function ampEquipment(amp: Device, host?: AmpHost): Equipment {
  const product = ampProduct(amp, host);
  if (!product) return PAGING_AMP;
  // The school's existing PA (Hazlet 1): drawn as it is, existing to remain, with nothing made up for it.
  if (product.id === "amp:existing") {
    const { amps: _guess, ...plain } = PAGING_AMP;
    // A model typed on it prints as typed (NWR7, blind test 05 gap 2); none, and the box says only that it is existing.
    return { ...plain, id: "existing-pa", label: "Existing PA", maker: "", description: "Existing paging head end (existing to remain)", partNumber: product.model === "Existing PA" ? "" : product.model, power: "Existing" };
  }
  // The amplifier its own Typical draws keeps that drawing's box and words (Specialty Steel gap 1: a TPU600-G2 head
  // end was drawn as an NQ-A4060-G2 cabinet).
  const part = host ? ampPartOf(host, amp) : undefined;
  const size = part?.size ? { h: part.size.h, w: part.size.w, d: part.size.d ?? 0 } : PAGING_AMP.size;
  const acA = AMP_AC_A[product.model];
  const base = { ...PAGING_AMP, ...(acA !== undefined ? { amps: acA } : {}), id: product.model, label: part?.label ?? PAGING_AMP.label, maker: product.maker, description: product.description, partNumber: product.model, size };
  // A Nyquist rack amplifier hangs in V18's 10U cabinet; an NQ-GA PoE amplifier mounts on its own (Kent Place gap 7).
  if (!/^NQ-A\d/i.test(product.model)) return base;
  // One its Typical puts in the school's existing rack goes there, with no cabinet (Linwood, hub job 112 gap 6).
  const typical = host ? typicalOfDevice(host, amp) : undefined;
  if (inExistingRack(typical)) {
    const { amps: _legacy, ...plain } = base;
    const units = nqAmpUnits(product.model);
    return { ...plain, ...(acA !== undefined ? { amps: acA } : { power: "Per model" }), units, ...(units !== 2 ? { size: { ...size, h: units * 1.75 } } : {}), description: `${product.description}, in the existing rack` };
  }
  const { w, h, d } = NQ_RACK.size;
  const { amps: _legacyAmps, ...rest } = base;
  return { ...rest, ...(acA !== undefined ? { amps: acA } : { power: "Per model" }), id: `NQ-CAB-${product.model}`, label: "Amplifier Cabinet", description: `${product.description}, in a 10U Wall Cabinet`, size: { h, w, d: d ?? 0 } };
}

/**
 * Two Nyquist amplifiers in one 10U cabinet: V18 draws the space for a second, and the Bill of Materials buys one
 * cabinet a pair (bughunt 19, bom-cabinets.ts). Saddle River gap 13: G01 drew a cabinet for each.
 */
export function pairedAmpCabinet(first: Equipment, firstTag: string, second: Equipment, secondTag: string): Equipment {
  const amps = (first.amps ?? 0) + (second.amps ?? 0);
  const models = first.partNumber === second.partNumber ? `2 x ${first.partNumber}` : `${first.partNumber} and ${second.partNumber}`;
  const { power: _p, amps: _a, ...rest } = first;
  return { ...rest, id: `NQ-CAB-PAIR-${first.partNumber}`, description: `${models} (${firstTag}, ${secondTag}), in a 10U Wall Cabinet`, ...(amps > 0 ? { amps } : { power: "Per model" }) };
}

/**
 * A Nyquist amplifier on the closet backboard, on Bogen's own wall mount, beside a head end cabinet that is full (EDC's
 * OWNCS p.1: "Wall-mount all five amps on the adjoining backboard", "(3) Supplied NQ Wall Mounts"). Bogen 740-00153C
 * and 740-00152D: 1/2 rack width, 2RU (1RU for the NQ-A2060-G2 and NQ-A2120-G2).
 */
export function ampOnBackboard(equipment: Equipment): Equipment {
  const units = nqAmpUnits(equipment.partNumber);
  return { ...equipment, id: `NQ-WALL-${equipment.partNumber}`, label: "Amplifier", description: `${equipment.partNumber}, on the backboard on Bogen's wall mount`, size: { h: units * 1.75, w: 9.5, d: 14 } };
}

/**
 * What feeds a non-Nyquist amplifier its audio: the paging interface its own Typical draws (Specialty Steel's
 * Algo 8301), else Bogen's UTI1 telephone interface, as V10 draws.
 */
export function ampInterface(amp: Device, host?: AmpHost): Equipment | null {
  if (ampProduct(amp, host)?.id === "amp:existing") return null;
  // A Purvis head end takes its pages from its own Station Control Unit, which plays them into its amplifier (V48's audio
  // pair, SCU to amplifier): no Bogen telephone interface. Purvis's bills buy none (Washoe County 2021, 2024). Blind test
  // set 11 job 03 bug 1: a UTI1 the job did not buy hung on the server room wall and priced as a second controller.
  if (host && isPurvisHead(host as never, amp)) return null;
  if (isNyquistAmp(ampEquipment(amp, host).partNumber)) return null;
  const part = host ? typicalOfDevice(host, amp)?.wiring?.parts.find((p) => p.kind === "pagingInterface" && !p.byOthers && p.role !== "remote") : undefined;
  if (!part) return PAGING_INTERFACE;
  const [maker = "", ...rest] = part.productId.split(/\s+/);
  const size = part.size ? { h: part.size.h, w: part.size.w, d: part.size.d ?? 0 } : PAGING_INTERFACE.size;
  const { amps: _uti, ...plain } = PAGING_INTERFACE;
  return { ...plain, id: part.productId, label: part.label, maker, description: part.label, partNumber: rest.join(" ") || part.productId, size, power: part.poe ? "PoE" : "Per model" };
}

/** The first "PA-1-NN" no Device on the plan has. */
function freeTag(head: string, taken: ReadonlySet<string>): string {
  for (let n = 1; ; n += 1) {
    const tag = `${head}-${String(n).padStart(2, "0")}`;
    if (!taken.has(tag)) return tag;
  }
}

/** A Nyquist amplifier takes its audio over the network; only a legacy TPU needs the UTI1 telephone interface. */
const isNyquistAmp = (model: string) => /^NQ-/i.test(model);

/**
 * The job's zoned Devices and its working amplifiers, once per job: each closet's wall walked all of the job's
 * Devices for both, 11 closets x 537 Devices on Watchung for every drag settle (2026-11-15).
 */
const zonedMemo = new WeakMap<readonly Device[], { typicals: unknown; feeds: unknown; zoned: Device[]; amps: Device[] }>();

function zonedAndAmps(host: WallFieldHost, feeds: ReadonlyMap<string, Device>): { zoned: Device[]; amps: Device[] } {
  const known = zonedMemo.get(host.devices);
  if (known && known.typicals === host.typicals && known.feeds === feeds) return known;
  const zoned = host.devices.filter((d) => feeds.has(d.id));
  const amps = host.devices.filter((d) => isWork(d) && isAmplifier(host as never, d));
  zonedMemo.set(host.devices, { typicals: host.typicals, feeds, zoned, amps });
  return { zoned, amps };
}

export function pagingPlan(
  host: WallFieldHost,
  closet: Closet,
  closets: readonly Closet[],
  local: readonly Device[],
  typicalOf: (device: Device) => Typical | undefined,
  warnings: string[],
): PagingPlan {
  const feeds = zoneFeeds(host);
  const homeOf = new Map<string, string | undefined>();
  const ampKey = (amp: Device) => {
    if (!homeOf.has(amp.id)) homeOf.set(amp.id, ampCloset(host, closets, amp)?.key);
    return homeOf.get(amp.id);
  };
  const fedHere = (d: Device) => {
    const amp = feeds.get(d.id);
    return amp ? ampKey(amp) === closet.key : false;
  };
  // The paging adapter (PA) brings a U1 too, but it feeds the line; it is no speaker.
  // A 24 VDC horn on a relay rides a U1 too, but it is no speaker: no amplifier or telephone interface for it (Covenant House, hub job 70).
  local = local.filter((d) => !systemHead(host, d) && !isDcSignalTypical(typicalOf(d)));
  const leaving = local.filter((d) => feeds.has(d.id) && !fedHere(d));
  // A zone past an AMP's channels is on no channel (decisions audit 6): no box lists its speakers; Issue warns.
  const past = pastChannelFeeds(host);
  const noChannel = local.filter((d) => past.has(d.id));
  const own = local.filter((d) => !feeds.has(d.id) && !past.has(d.id));
  const speakers = (list: readonly Device[]) => list.map((device) => ({ device, typical: typicalOf(device) }));
  const taken = new Set(host.devices.map((d) => d.name));
  const boxes = headEnds({ floor: closet.floor, speakers: speakers(own), taken }, warnings);
  const homed = new Set(closets.flatMap((c) => c.field.map((d) => d.id)));
  const job = zonedAndAmps(host, feeds);
  const fed = job.zoned.filter((d) => fedHere(d) && homeRunsOf(host, d).some((r) => isU1(r.code)) && homed.has(d.id));
  const arriving = fed.filter((d) => !local.some((l) => l.id === d.id));
  const amps = [...new Set(fed.map((d) => feeds.get(d.id)!))];
  // An amplifier homed here that feeds no new speaker (a head end swap on the school's existing 70 V wiring) still
  // hangs here and needs room (Linwood, hub job 112 gap 6: Equipment to fit listed only the head end).
  for (const amp of job.amps) {
    if (amps.includes(amp) || ampKey(amp) !== closet.key) continue;
    amps.push(amp);
  }
  // The owner's head end kept in this closet already feeds an amplifier added beside it its audio: no telephone
  // interface of EDC's (blind test 8 job 01: a UTI1 bought and priced beside an existing analog head end).
  const ownersHead = host.devices.some((d) => isExisting(d) && systemHead(host, d) === "pa" && ampCloset(host, closets, d)?.key === closet.key);
  for (const amp of ownersHead ? [] : amps) {
    const input = ampInterface(amp, host as unknown as AmpHost);
    if (input && !boxes.some((b) => b.equipment.id === input.id)) boxes.unshift({ equipment: input, tag: input === PAGING_INTERFACE ? `UTI-${floorLabel(closet.floor)}-01` : freeTag(`PA-${floorLabel(closet.floor)}`, taken), lands: [] });
  }
  for (const amp of amps) {
    const lands = fed.filter((d) => feeds.get(d.id) === amp).map((d) => ({ deviceId: d.id, tag: d.name, at: `70 V (${deviceTapWatts(d) ?? tapOf(typicalOf(d)) ?? DEFAULT_TAP_W} W)` }));
    boxes.push({ equipment: ampEquipment(amp, host as unknown as AmpHost), tag: amp.name, deviceId: amp.id, lands });
  }
  return { leaving, arriving, boxes, noChannel };
}
