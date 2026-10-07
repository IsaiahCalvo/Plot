import { floorLabel } from "../floor-label.ts";
import type { Device } from "../device.ts";
import type { Typical } from "../typicals.ts";
import { deviceHome, systemHead, type HomeHost } from "../closet-homes.ts";
import { zoneFeeds, pastChannelFeeds, ampProduct } from "../systems/paging-zones.ts";
import { homeRunsOf, type Closet, type WallFieldHost } from "../wall-fields/closets.ts";
import { DEFAULT_TAP_W, PAGING_AMP, PAGING_INTERFACE, headEnds, tapOf, type HeadEndBox } from "./head-ends.ts";
import type { Equipment } from "../wall-fields/catalog.ts";
import { NQ_RACK } from "../typical-gen/presets/av-nyquist-parts.ts";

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

const isU1 = (code: string) => code === "U1";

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
export function ampEquipment(amp: Device): Equipment {
  const product = ampProduct(amp);
  if (!product) return PAGING_AMP;
  const base = { ...PAGING_AMP, maker: product.maker, description: product.description, partNumber: product.model };
  if (!isNyquistAmp(product.model)) return base;
  const { w, h, d } = NQ_RACK.size;
  const { amps: _legacyAmps, ...rest } = base;
  return { ...rest, id: `NQ-CAB-${product.model}`, label: "Amplifier Cabinet", description: `${product.description}, in a 10U Wall Cabinet`, size: { h, w, d: d ?? 0 }, power: "Per model" };
}

/** A Nyquist amplifier takes its audio over the network; only a legacy TPU needs the UTI1 telephone interface. */
const isNyquistAmp = (model: string) => /^NQ-/i.test(model);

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
  local = local.filter((d) => !systemHead(host, d));
  const leaving = local.filter((d) => feeds.has(d.id) && !fedHere(d));
  // A zone past an AMP's channels is on no channel (decisions audit 6): no box lists its speakers; Issue warns.
  const past = pastChannelFeeds(host);
  const noChannel = local.filter((d) => past.has(d.id));
  const own = local.filter((d) => !feeds.has(d.id) && !past.has(d.id));
  const speakers = (list: readonly Device[]) => list.map((device) => ({ device, typical: typicalOf(device) }));
  const taken = new Set(host.devices.map((d) => d.name));
  const boxes = headEnds({ floor: closet.floor, speakers: speakers(own), taken }, warnings);
  const homed = new Set(closets.flatMap((c) => c.field.map((d) => d.id)));
  const fed = host.devices.filter((d) => fedHere(d) && homeRunsOf(host, d).some((r) => isU1(r.code)) && homed.has(d.id));
  const arriving = fed.filter((d) => !local.some((l) => l.id === d.id));
  const amps = [...new Set(fed.map((d) => feeds.get(d.id)!))];
  if (amps.some((amp) => !isNyquistAmp(ampEquipment(amp).partNumber)) && !boxes.some((b) => b.equipment.id === PAGING_INTERFACE.id)) boxes.unshift({ equipment: PAGING_INTERFACE, tag: `UTI-${floorLabel(closet.floor)}-01`, lands: [] });
  for (const amp of amps) {
    const lands = fed.filter((d) => feeds.get(d.id) === amp).map((d) => ({ deviceId: d.id, tag: d.name, at: `70 V (${tapOf(typicalOf(d)) ?? DEFAULT_TAP_W} W)` }));
    boxes.push({ equipment: ampEquipment(amp), tag: amp.name, deviceId: amp.id, lands });
  }
  return { leaving, arriving, boxes, noChannel };
}
