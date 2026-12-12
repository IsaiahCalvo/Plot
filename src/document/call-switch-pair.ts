import type { Device } from "./device.ts";
import type { Typical } from "./typicals.ts";
import { deviceTypical, type ResolveHost } from "./links/resolve.ts";
import type { CableSpec as WiringCable } from "./typical-gen/types.ts";
import { isVolumeLeg } from "./volume-leg.ts";

/**
 * A call switch drawn on its own Device (V39 on a speaker's CAN bus, V40 a dry contact on an IP speaker module's analog
 * call input) and the room speaker it lands on.
 *
 * Bogen NQ-GA10P spec sheet (750-00020): the module's CAN block takes the NQ-E7020 digital call switch, and it also takes
 * an analog call switch (Bogen CA15C or equivalent) on its call input. AtlasIED VPB-1A: a momentary normally-open dry
 * contact. So a V40 by a V38 speaker lands on that module's call input, in the room, and stands in for V38's own decora
 * NQ-E7020. Baxter ES (blind test set 9 job 02, round 5 bug 1): the gym's V40 ran its U3 to the closet switch, the plan
 * drew a speaker, labor counted a Nyquist device and the BOM still bought the gym's NQ-E7020. EDC E402 notes 3 and 9 give
 * the gym a vandal-resistant call switch in place of the classroom one.
 */

type PairHost = ResolveHost & { readonly devices: readonly Device[] };

const homeWords = (cable: WiringCable): string => (cable.home ?? "").replace(/^to\s+/i, "").trim();

/** A call switch cable that runs in the room to the speaker: V39's U2 to a CAN block, V40's U3 to a call input. */
export function toRoomSpeaker(cable: WiringCable): boolean {
  return /^U[23]$/i.test(cable.code) && /CAN Block|Call Switch Input/i.test(homeWords(cable));
}

/** A Typical that is a call switch alone: a call switch (and its box), and every cable runs in the room to a speaker. */
export function isLoneCallSwitch(typical: Typical | null | undefined): boolean {
  const wiring = typical?.wiring;
  if (!wiring || !wiring.parts.some((part) => part.kind === "callSwitch")) return false;
  if (!wiring.parts.every((part) => part.kind === "callSwitch" || part.kind === "mountKit" || part.kind === "junctionBox")) return false;
  return wiring.cables.length > 0 && wiring.cables.every(toRoomSpeaker);
}

/** The analog (dry contact) kind: it lands on a module's call input and replaces the room's digital switch. */
function analogSwitch(typical: Typical): boolean {
  return typical.wiring!.cables.some((cable) => /Call Switch Input/i.test(homeWords(cable)));
}

/** The part of a speaker's Typical a call switch lands on: the call input (analog), else the CAN block (CANH or CH). */
function landingPart(typical: Typical | null, analog: boolean): { label: string; kind: string } | null {
  const parts = typical?.wiring?.parts ?? [];
  const call = (name: string): boolean => /^CALL$/i.test(name);
  const can = (name: string): boolean => /^(CANH|CH)$/i.test(name);
  const hit = parts.find((part) => part.kind !== "callSwitch" && part.terminals.some((t) => (analog ? call(t.name) : can(t.name))));
  return hit ? { label: hit.kind === "speaker" ? "Speaker" : hit.label, kind: hit.kind } : null;
}

const fold = (words: string): string => words.trim().toLowerCase().replace(/\s+/g, " ");
const where = (device: Device): string => fold(device.fields?.location ?? "");

export type CallSwitchPair = {
  readonly callSwitch: Device;
  readonly speaker: Device;
  /** "IP Speaker Module, Call Switch Input" or "Speaker, CAN Block". */
  readonly landing: string;
  /** An analog switch replaces the speaker Typical's own digital call switch: that part is not bought. */
  readonly replaces: boolean;
};

const cache = new WeakMap<readonly Device[], { typicals: unknown; pairs: Map<string, CallSwitchPair> }>();

/** Each lone call switch's room speaker, keyed by the call switch's id: the nearest speaker in its Location, else the nearest on its Sheet with no Location. */
export function callSwitchPairs(host: PairHost): Map<string, CallSwitchPair> {
  const hit = cache.get(host.devices);
  if (hit && hit.typicals === host.typicals) return hit.pairs;
  const pairs = new Map<string, CallSwitchPair>();
  const switches = host.devices.filter((device) => isLoneCallSwitch(deviceTypical(host, device)));
  for (const device of switches) {
    const typical = deviceTypical(host, device)!;
    const analog = analogSwitch(typical);
    const spot = device.placement;
    const candidates = host.devices
      .filter((other) => other.id !== device.id && !isLoneCallSwitch(deviceTypical(host, other)))
      .map((other) => ({ other, part: landingPart(deviceTypical(host, other), analog) }))
      .filter((one): one is { other: Device; part: { label: string; kind: string } } => !!one.part);
    const room = where(device);
    const sameRoom = room ? candidates.filter((one) => where(one.other) === room) : [];
    const onSheet = (one: { other: Device }): boolean => spot.kind === "placed" && one.other.placement.kind === "placed" && one.other.placement.sheetId === spot.sheetId;
    // A switch in a named room never lands on a speaker in another named room.
    const pool = sameRoom.length ? sameRoom : candidates.filter((one) => onSheet(one) && (!room || !where(one.other)));
    const far = (one: { other: Device }): number => {
      const p = one.other.placement;
      return spot.kind === "placed" && p.kind === "placed" && p.sheetId === spot.sheetId ? Math.hypot(p.xIn - spot.xIn, p.yIn - spot.yIn) : Number.POSITIVE_INFINITY;
    };
    const best = [...pool].sort((a, b) => far(a) - far(b) || a.other.name.localeCompare(b.other.name, undefined, { numeric: true }))[0];
    if (!best) continue;
    pairs.set(device.id, { callSwitch: device, speaker: best.other, landing: `${best.part.label}, ${analog ? "Call Switch Input" : "CAN Block"}`, replaces: analog });
  }
  cache.set(host.devices, { typicals: host.typicals, pairs });
  return pairs;
}

/** The speakers whose own digital call switch an analog lone call switch in the room stands in for. */
export function replacedCallSwitchSpeakers(host: PairHost): Set<string> {
  return new Set([...callSwitchPairs(host).values()].filter((pair) => pair.replaces).map((pair) => pair.speaker.id));
}

/** A Typical's parts row that is its own call switch (V38's NQ-E7020), by the wiring part's product, else its words. */
export function isCallSwitchRow(typical: Typical | null | undefined, part: { readonly description: string; readonly partNumber: string }): boolean {
  const number = part.partNumber.trim().toUpperCase();
  const drawn = (typical?.wiring?.parts ?? []).filter((one) => one.kind === "callSwitch");
  if (number && drawn.some((one) => (one.productId ?? "").trim().toUpperCase().endsWith(number))) return true;
  return drawn.length > 0 && /\bcall switch\b/i.test(part.description);
}

/**
 * A call switch cable that stays in the room: V38's (V7's, V8's, V34's) CAN leg from the speaker to its own call switch,
 * or a lone call switch's cable to its room speaker. It never reaches a closet, so the riser draws no run of it (blind
 * test set 9 job 02 round 5 bug 2: C01 drew "(26) U2" into TR1, though every U2 ran 30 ft in its room).
 */
export function runsInTheRoom(typical: Typical | null | undefined, cable: WiringCable): boolean {
  if (toRoomSpeaker(cable)) return true;
  // A network volume controller's lead from its own speaker (V42) stays on the wall too (volume-leg.ts).
  if (isVolumeLeg(typical, cable)) return true;
  if (!/^U2$/i.test(cable.code) || homeWords(cable) || cable.inBox || cable.inRack) return false;
  const parts = new Set(cable.conductors.flatMap((one) => one.to.map((ref) => ref.part)));
  const wiring = typical?.wiring?.parts ?? [];
  // An AV preset may name U2's ends on its lines only, not on the conductors: read those too.
  for (const line of (typical?.wiring?.avLines ?? []).filter((one) => one.cable === cable.id)) {
    if (line.from) parts.add(line.from.part);
    for (const drop of line.drops) parts.add(drop.part);
  }
  return wiring.some((part) => part.kind === "callSwitch" && parts.has(part.id));
}
