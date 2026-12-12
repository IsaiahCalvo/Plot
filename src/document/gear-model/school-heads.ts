import type { Device } from "../device.ts";
import { BELL_CONTROLLER_PART, BELL_CONTROLLER_WORDS, isBellController } from "../systems/bell-controller.ts";
import { systemHead } from "../closet-homes.ts";
import type { Equipment } from "../wall-fields/catalog.ts";
import type { Closet, WallFieldHost } from "../wall-fields/closets.ts";
import { NQ_RACK } from "../typical-gen/presets/av-nyquist-parts.ts";
import { MASTER } from "../typical-gen/presets/clock-parts.ts";
import { libraryCodeOf } from "../typical-numbers.ts";
import type { Typical } from "../typicals.ts";
import type { HeadEndBox } from "./head-ends.ts";

/**
 * The paging head end and the master clock on the closet wall (decisions
 * audit 3: G02 drew neither, though the riser listed both). The PA Block's
 * default is V17, the Nyquist head end in a 10U wall cabinet (Middle
 * Atlantic MA-EWR-10-17SD) with its UPS on a shelf under it; the MC Block's
 * is Z1, the Sapling master clock on the backboard. The sizes are the ones
 * the V17 and Z1 details draw, so the wall and the details agree.
 */

const size = (s: { w: number; h: number; d?: number }) => ({ h: s.h, w: s.w, d: s.d ?? 0 });

export const PAGING_CABINET: Equipment = {
  id: "NQ-HEAD-10U", kind: "pagingHead", label: "Paging Cabinet", maker: "Middle Atlantic",
  description: "10U Wall Cabinet with the Bogen Nyquist Paging Head End (Type V17)", partNumber: "MA-EWR-10-17SD",
  size: size(NQ_RACK.size), power: "On the UPS",
};

export const MASTER_CLOCK: Equipment = {
  id: "SMA-3S0-1004-1", kind: "masterClock", label: "Master Clock", maker: "Sapling",
  description: "Master Clock, 900 MHz Transmitter, 4 Relays (Type Z1)", partNumber: "SMA-3S0-1004-1",
  size: size(MASTER.size), power: "Line cord",
};

/**
 * EDC's bell controller, LENSBELLWM (bell-controller.ts). The sale names Sapling but no model, so the wall keeps the
 * space of Sapling's wall mount master (SMA 3000 spec), Sapling's one wall unit whose relays run bells ("Master Clock
 * Programmable Relays for Bells", Sapling V1.2), and names it by EDC's number.
 */
export const BELL_CONTROLLER: Equipment = {
  id: BELL_CONTROLLER_PART, kind: "masterClock", label: "Bell Controller", maker: "Sapling",
  description: BELL_CONTROLLER_WORDS, partNumber: BELL_CONTROLLER_PART,
  size: size(MASTER.size), power: "Line cord",
};

/**
 * What a PA Device hangs on the wall. The Nyquist cabinet when its Typical is the Nyquist head end (V17, or any
 * Typical whose key lists the cabinet) or it has none yet. Any other Typical is another head end: the owner's
 * PA that a LENS tie-in lands on (CPC High Point's X6, look pass 11), drawn as a plain box named by its Typical
 * so the wall draws no cabinet the job does not buy.
 */
export function pagingHeadOf(host: WallFieldHost, device: Device): Equipment {
  const link = device.typical;
  const typical: Typical | undefined = link?.kind === "ref" ? host.typicals.find((t) => t.id === link.typicalId) : undefined;
  if (!typical || libraryCodeOf(typical) === "V17" || typical.parts.some((part) => part.partNumber.trim().toUpperCase() === PAGING_CABINET.partNumber)) return PAGING_CABINET;
  const title = (typical.subtitle.trim() || typical.title.trim()).replace(/^detail$/i, "");
  return { id: `PA-HEAD-${typical.id}`, kind: "pagingHead", label: "Paging Head End", maker: "", description: title ? `Paging Head End, ${title}` : "Paging Head End", partNumber: "", size: { h: 12, w: 16, d: 6 }, power: "See its detail" };
}

/** The paging cabinets (PA) and master clocks (MC) homed to this closet, in tag order. */
export function schoolHeads(host: WallFieldHost, closet: Closet): HeadEndBox[] {
  const seen = new Set<string>();
  const here: Device[] = [];
  for (const d of [...closet.headEnds, ...closet.field]) if (!seen.has(d.id)) { seen.add(d.id); here.push(d); }
  const of = (kind: "pa" | "mc") => here.filter((d) => systemHead(host, d) === kind).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return [
    ...of("pa").map((d) => ({ equipment: pagingHeadOf(host, d), tag: d.name, deviceId: d.id, lands: [] })),
    ...of("mc").map((d) => ({ equipment: isBellController(d) && d.typical?.kind !== "ref" ? BELL_CONTROLLER : MASTER_CLOCK, tag: d.name, deviceId: d.id, lands: [] })),
  ];
}

/** V17's own amplifier, an NQ-A4060-G2: 4.0 A (paging-feeds.ts AMP_AC_A). */
const HEAD_AMP_A = 4;

/**
 * The head end's cabinet holding one more amplifier in the space V17 leaves for it (bughunt 19, the rule the Bill
 * of Materials buys by: bom-cabinets.ts). Saddle River gap 13: G01 hung that amplifier in a cabinet of its own.
 */
export function pagingCabinetWith(amp: { tag: string; model: string; amps?: number }): Equipment {
  const { power: _ups, ...plain } = PAGING_CABINET;
  return {
    ...plain,
    description: `${PAGING_CABINET.description}, with amplifier ${amp.tag} (${amp.model}) in its spare space`,
    // The head end's own NQ-A4060-G2 (4.0 A, Bogen's published AC current) draws beside the one riding in its spare
    // space: G01 read 4 A for the pair (Berkeley Heights, hub job 139 gap 4).
    ...(amp.amps !== undefined ? { amps: HEAD_AMP_A + amp.amps } : { power: "On the UPS" }),
  };
}
