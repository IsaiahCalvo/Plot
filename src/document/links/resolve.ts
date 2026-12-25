import { sharedTypicalHead } from "./shared-typical-head.ts";
import { floorTwo } from "../floor-label.ts";
import { isSwitchPort } from "../switch-port.ts";
import { placeholderOrder, replacePlaceholders } from "./label-placeholders.ts";
import { cableTypeByCode, findCableType, gaugeText, isExistingCable, type CableType } from "../cable-types.ts";
import { heavierLoopCable } from "../loop-cable.ts";
import { deviceField, type Device } from "../device.ts";
import { deviceById } from "../device-index.ts";
import { labelUnderRule, typicalWiring } from "../typical-gen-input.ts";
import type { Conductor, CableSpec as WiringCable } from "../typical-gen/types.ts";
import { findTypical, type Typical } from "../typicals.ts";
import { pimNumber } from "./pim-number.ts";
import { cableFollowsTag } from "./own-tag-cable.ts";
import { borrowedHeadNumber } from "./borrowed-head.ts";
import { tiesIntoExistingPaging } from "../systems/paging-tie-in.ts";
import type { SetIssue } from "../front-matter.ts";
import { tagNumber } from "./tag-number.ts";
import { plainZoneList } from "../zone-words.ts";
import { portViewOfEnd, type PortView } from "./patch.ts";
import { ownerGivesPort } from "./owners-switch.ts";
import { closetsOf, equipmentOf, runsOf, type CableRun, type Equipment, type LinkLists, type RunEnd } from "./types.ts";

/**
 * The read side of the links: what other parts of Plot (schedules, risers,
 * wall fields, panel layouts) call to follow a reference. All pure.
 */

export type ResolveHost = LinkLists & {
  readonly devices: readonly Device[];
  readonly cableTypes: readonly CableType[];
  readonly typicals: readonly Typical[];
};

/** A run list's Device runs by Device id, built once per list: a schedule asks for every Device. */
const runsByDevice = new WeakMap<readonly CableRun[], Map<string, CableRun[]>>();

export function runsOfDevice(doc: LinkLists, deviceId: string): CableRun[] {
  const runs = runsOf(doc);
  let index = runsByDevice.get(runs);
  if (!index) {
    index = new Map();
    for (const run of runs) {
      if (run.slot === undefined || run.a.kind !== "device") continue;
      const list = index.get(run.a.deviceId);
      if (list) list.push(run);
      else index.set(run.a.deviceId, [run]);
    }
    runsByDevice.set(runs, index);
  }
  return [...(index.get(deviceId) ?? [])];
}

export function runsAtEquipment(doc: LinkLists, equipmentId: string): CableRun[] {
  const on = (end: RunEnd): boolean => (end.kind === "port" || end.kind === "equipment") && end.equipmentId === equipmentId;
  return runsOf(doc).filter((run) => on(run.a) || on(run.b));
}

export function findEquipment(doc: LinkLists, id: string): Equipment | undefined {
  return equipmentOf(doc).find((item) => item.id === id);
}

/** Ports a switch's product name states: "8-Port PoE+ Switch", or Altronix's NETWAYSP8WP (the digits after SP). */
function portsInWords(text: string): number | undefined {
  // "24-port", a NetWay's SP8, or a maker's port count in the name: Aruba's "1930 24G Class4 PoE" (St John's gap 1).
  const found = /\b(\d{1,2})[- ]?port\b/i.exec(text) ?? /\bNETWAY\w*?SP(\d{1,2})/i.exec(text) ?? /\b(8|10|12|16|24|28|48|52)G\b/.exec(text);
  const count = found ? Number(found[1]) : 0;
  return count > 0 && count <= 96 ? count : undefined;
}

/**
 * How many ports a switch has: the count on its record, else the one its closet's Inside words give when the
 * closet holds this one switch and one switch line says so (Englewood's Snack Shop: "NETWAYSP8WP PoE+ Switch",
 * no count on the record, so cameras landed on ports 9 and 10 with no warning). Undefined when nothing says.
 */
export function portCountOf(doc: LinkLists, equipment: Equipment | null | undefined): number | undefined {
  if (!equipment) return undefined;
  if (equipment.portCount) return equipment.portCount;
  if (equipment.kind !== "switch" || !equipment.closetId) return undefined;
  const first = equipmentOf(doc).filter((item) => item.kind === "switch" && item.closetId === equipment.closetId);
  // The model he gave the closet's first switch on its wall layout (`gear set sw1 --model JL684B`): a typed 24-port
  // switch took drops on ports 25 to 32 (St John's gap 1). A catalog pick names its size (SW24).
  if (first[0]?.id === equipment.id) {
    const typed = ((doc as { overrides?: Record<string, { value?: unknown }> }).overrides ?? {})[`wall/${equipment.closetId}/sw1/model`]?.value as { id?: string; partNumber?: string; description?: string } | undefined;
    const ports = typed ? (typed.id ? Number(/^SW(\d+)/i.exec(typed.id)?.[1]) || undefined : portsInWords(`${typed.description ?? ""} ${typed.partNumber ?? ""}`)) : undefined;
    if (ports) return ports;
  }
  if (first.length !== 1) return undefined;
  const closet = closetsOf(doc).find((item) => item.id === equipment.closetId);
  const lines = (closet?.contents ?? []).filter((line) => /switch/i.test(line) && !/by others/i.test(line));
  return lines.length === 1 ? portsInWords(lines[0]!) : undefined;
}

/** Composite codes name their parts in the description: L is "L1, L2, L3, L4". */
export function cableParts(type: CableType, types: readonly CableType[]): string[] {
  const parts = type.description.split(",").map((part) => part.trim());
  return parts.length > 1 && parts.every((code) => types.some((item) => item.code === code)) ? parts : [type.code];
}

/** The n-th run of a code in a Device's list (1 for "A1#1"). */
function slotIndex(run: CableRun): number {
  const n = Number(/#(\d+)$/.exec(run.slot ?? "")?.[1]);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

/** The Typical a Device uses, or null. */
export function deviceTypical(host: ResolveHost, device: Device): Typical | null {
  return device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) ?? null : null;
}

/**
 * The wiring cables a run lands on at the Device: the n-th wiring cable with
 * its code, or every part of a composite. Null when the Typical has no wiring.
 */
export function wiringCablesOf(host: ResolveHost, run: CableRun, typical: Typical | null): WiringCable[] | null {
  const wiring = typical ? typicalWiring(typical) : null;
  if (!wiring) return null;
  const type = run.cableTypeId ? findCableType(host.cableTypes, run.cableTypeId) : undefined;
  if (!type) return [];
  const codes = cableParts(type, host.cableTypes);
  // A plain run comes after the composites that carry its code: A10's "L, L3" puts the door contact in L
  // and the interlock contact on the extra L3, not the door contact twice (bughunt 19).
  const ahead = codes.length === 1 && run.a.kind === "device" ? compositesWith(host, run.a.deviceId, codes[0]!) : 0;
  return codes.flatMap((code) => {
    let same = wiring.cables.filter((cable) => cable.code === code);
    if (same.length === 0) same = wiring.cables.filter((cable) => sameConductors(host.cableTypes, code, cable.code));
    // The job's reused copy of a cable under a code of its own (A1X for A1, marked existing) is that cable at the
    // Device: it lands and is tagged as the Typical's own. Waldo's reused CAT6 took the door's reader tag, and two
    // cables on one door printed CR-D-01-01 (ClickUp job 59 gap 2).
    const copyOf = isExistingCable(cableTypeByCode(host.cableTypes, code)) ? /^([A-Z]+\d+)[A-Z]+$/i.exec(code)?.[1] : undefined;
    if (same.length === 0 && copyOf) same = wiring.cables.filter((cable) => cable.code.toUpperCase() === copyOf.toUpperCase());
    // A data run swapped to another CAT cable (A7 outdoor for a run between buildings, A4 CAT 6A) still lands
    // where the Typical's own Ethernet cable does: one outdoor run needs no copy of the Typical (S17-3).
    if (same.length === 0 && isEthernet(cableTypeByCode(host.cableTypes, code) ?? type)) {
      same = wiring.cables.filter((cable) => {
        const other = cableTypeByCode(host.cableTypes, cable.code);
        return other !== undefined && isEthernet(other);
      });
    }
    // A zone moved to 16/2 (U1H) because Bogen's wire loss chart says 18/2 is too long still lands on the
    // speaker's line terminals, where the Typical's own 18/2 (U1) does (Saddle River and Kent Place, Nov 9 audit).
    // So does a speaker run on the job's classroom station cable (West Penn 25357B, U5) on a speaker Typical that has none:
    // Fox Lane's spec runs every speaker on 25357, and its three speaker Typicals each needed a wiring edit (blind test 8 job 01).
    if (same.length === 0 && (isSpeakerLine(cableTypeByCode(host.cableTypes, code) ?? type) || isStationLine(cableTypeByCode(host.cableTypes, code) ?? type))) {
      same = wiring.cables.filter((cable) => {
        const other = cableTypeByCode(host.cableTypes, cable.code);
        return other !== undefined && isSpeakerLine(other);
      });
    }
    // An alarm point's loop or zone cable typed heavier, with the same conductors (E2 18/2 for G1 22/1P, D1 18/4 for D4
    // 22/4), lands where the Typical's own does: NAPCO and Bosch give a loop's length by its wire size (loop-cable.ts).
    if (same.length === 0 && typical?.kind === "alarm") same = wiring.cables.filter((cable) => cable.code && heavierLoopCable(host.cableTypes, code, cable.code));
    const pick = same[Math.min(slotIndex(run) + ahead, same.length) - 1];
    return pick ? [pick] : [];
  });
}

/** A 25 V / 70 V speaker line (U1, U1H): the heavier gauge stands in for the lighter at the speaker. */
function isSpeakerLine(type: CableType): boolean {
  return /^Speaker Line\b/i.test(type.application);
}

/** The classroom station cable (U5): a speaker pair and a call switch pair, so it carries a speaker line. */
export function isStationLine(type: CableType): boolean {
  return /^Classroom Station\b/i.test(type.application);
}

/**
 * A CAT data cable (A1, A4, A7): one Ethernet run stands in for another at the Device. An owner's own CAT 5e may name
 * its use and not "Ethernet" ("IP cameras and intercoms"): its CAT words count (KAL-612 fixes 114, a door station's run
 * on the job's CAT 5e took the reader's tag).
 */
function isEthernet(type: CableType): boolean {
  return /^Ethernet\b/i.test(type.application) || /^CAT /.test(gaugeText(type));
}

/**
 * A run of one cable in place of the wiring's cable with the same conductors
 * lands where that one does: the outdoor CAT6 (A7) a camera across the lot
 * needs in place of its Typical's A1 (YMCA Camp Mason 3): the same
 * conductors ("23AWG – 4P") for the same use, only rated for outdoors.
 */
function sameConductors(types: readonly CableType[], code: string, wiringCode: string): boolean {
  const a = types.find((type) => type.code === code);
  const b = types.find((type) => type.code === wiringCode);
  const use = (type: CableType) => type.application.replace(/,\s*outdoor\s*$/i, "").trim().toLowerCase();
  return !!a && !!b && a.description.trim() !== "" && a.description.trim() === b.description.trim() && use(a) === use(b);
}

/** How many of a Device's composite runs carry this code. */
function compositesWith(host: ResolveHost, deviceId: string, code: string): number {
  return runsOfDevice(host, deviceId).filter((other) => {
    const type = other.cableTypeId ? findCableType(host.cableTypes, other.cableTypeId) : undefined;
    const parts = type ? cableParts(type, host.cableTypes) : [];
    return parts.length > 1 && parts.includes(code);
  }).length;
}

/** Terminal words for each conductor a run lands at the Device end: "Red: Lock +". */
export function deviceTerminals(host: ResolveHost, run: CableRun, typical: Typical | null): string[] {
  const cables = wiringCablesOf(host, run, typical) ?? [];
  const words = (conductor: Conductor): string => conductor.to.map((ref) => `${ref.part} ${ref.terminal}`).join(", ") || (conductor.spare ? "spare" : "not landed");
  return cables.flatMap((cable) =>
    cable.conductors.length === 0 && cable.plugTo
      ? [`${cable.code}: plugs into ${cable.plugTo}`]
      : cable.conductors.map((conductor) => `${cable.code} ${conductor.color}: ${words(conductor)}`),
  );
}

/**
 * A zone's leading number is its zone number when it reads like one ("3 Halls", "12"). A wing or room number ("300
 * Classrooms", "500") is a name: that zone counts by its channel like any worded zone, so one job's tags follow one rule
 * (Rumson, hub job 145 gap 3 printed ZN-01-300 beside ZN-02-01).
 */
function zoneNumberWord(zone: string): boolean {
  return /^\d{1,2}$/.test(zone);
}

function two(value: number): string {
  return String(Math.max(0, value)).padStart(2, "0");
}

/**
 * An amplifier's channel line (V17, V18: "ZN-yy-01", "ZN-yy-02") is tagged for the zone its Zone field
 * gives that channel, so an amplifier on zones "3, 4" runs ZN-01-03 and ZN-01-04, the tags its zones'
 * speakers carry (ruling 2026-10-03, one 70 V line per zone; decisions audit 5). No zone: the channel's.
 */
function zoneChannelLabel(device: Device, label: string | undefined): string | undefined {
  const channel = label ? /^(ZN-yy-)(0[1-9]|[1-9]\d)$/i.exec(label) : null;
  if (!channel) return label;
  const zones = plainZoneList(deviceField(device, "zone")).split(/[,;]/).map((z) => z.trim().split(/\s+/)[0] ?? "").filter(Boolean);
  const zone = zones[Number(channel[2]) - 1] ?? "";
  return zoneNumberWord(zone) ? `${channel[1]}${two(Number(zone))}` : label;
}

/**
 * An amplifier that runs several zone lines off one drawn cable ("(5)U1H" on a one-output amplifier, its detail's
 * one "ZN-yy-zz" line): each line is its own cable, so the n-th takes the n-th channel's label, as V18's two drawn
 * lines do. Specialty Steel's five home runs all read ZN-01-01 (look pass 11).
 */
function zoneLineLabel(host: ResolveHost, run: CableRun, device: Device, label: string | undefined): string | undefined {
  // A head end or amplifier that lists more zones than its detail draws lines ("(30)U1" on V17's two): the lines past the
  // drawn ones each take their own channel too. Fox Lane MS's head end listed 30 room zones, and 29 lines read ZN-01-02
  // (blind test set 9 job 01 bug 2).
  const drawn = label ? /^ZN-yy-(0[1-9])$/i.exec(label) : null;
  if (!label || !(drawn || /^ZN-yy-zz$/i.test(label)) || !isZoneAmp(device) || run.a.kind !== "device") return label;
  const lines = runsOfDevice(host, run.a.deviceId).filter((one) => one.cableTypeId === run.cableTypeId);
  const at = lines.findIndex((one) => one.id === run.id);
  if (drawn) return at + 1 > Number(drawn[1]) ? `ZN-yy-${two(at + 1)}` : label;
  return lines.length > 1 && at >= 0 ? `ZN-yy-${two(at + 1)}` : label;
}

/**
 * A speaker's line on a zone an amplifier or head end feeds takes the zone's tag, ZN-(amp)-(zone), whatever speaker
 * Typical it is on: V11's own rule. The 2x2 (V20, V37) and wall (V22) speakers' rule is SPK-xx-yy, so one job's zones
 * printed two tag styles side by side (Fox Lane MS, blind test set 9 job 01 bug 4: ZN-01-01 on the round speakers,
 * SPK-01-03 on the 2x2s of the next room). Null for any other cable.
 */
function speakerZoneTag(host: ResolveHost, device: Device, head: string | undefined, code: string): string | null {
  if (!head || !/^(SPK|HRN)$/i.test(head)) return null;
  const type = cableTypeByCode(host.cableTypes, code);
  if (!type || !(isSpeakerLine(type) || isStationLine(type))) return null;
  const zoneWords = plainZoneList(deviceField(device, "zone")).trim();
  if (!zoneWords) return null;
  const fedBy = zoneAmp(host.devices, zoneWords);
  if (!fedBy) return null;
  const zone = zoneWords.split(/\s+/)[0] ?? "";
  const zoneNo = zoneNumberWord(zone) ? Number(zone) : fedBy.channel;
  return `ZN-${two(ampNumber(host.devices, fedBy.amp))}-${two(zoneNo)}`;
}

/** An AMP, or a head end with its own amplifier (V17) whose Zone field lists zones (paging-zones.ts isAmplifier). */
function isZoneAmp(device: Device): boolean {
  return /^AMP-/i.test(device.name) || (/^PA-/i.test(device.name) && deviceField(device, "zone").trim() !== "");
}

/**
 * The amplifier number in a zone tag (the yy of ZN-yy-zz): its place among every amplifier on the job, floor
 * then tag order, so AMP-1-01 is 1 and a head end PA-1-01 that feeds zones too is 2 (bughunt 18). One amplifier
 * reads 1, as it always did.
 */
export function ampNumber(devices: readonly Device[], amp: Device): number {
  const at = zoneAmpsOf(devices).place.get(amp.id);
  return at ?? amp.sequence;
}

/**
 * A job's zone amplifiers, found once per list: every zone cable's tag asked for them again, and each ask read
 * every Device's name and Zone (14 ms of a page settle on a job of 537 Devices, 2026-11-10).
 */
const zoneAmps = new WeakMap<readonly Device[], { readonly inList: readonly Device[]; readonly place: ReadonlyMap<string, number> }>();

function zoneAmpsOf(devices: readonly Device[]): { readonly inList: readonly Device[]; readonly place: ReadonlyMap<string, number> } {
  let known = zoneAmps.get(devices);
  if (!known) {
    const inList = devices.filter(isZoneAmp);
    const place = new Map<string, number>();
    [...inList].sort((a, b) => a.buildingFloor - b.buildingFloor || a.name.localeCompare(b.name, undefined, { numeric: true })).forEach((device, at) => {
      if (!place.has(device.id)) place.set(device.id, at + 1);
    });
    known = { inList, place };
    zoneAmps.set(devices, known);
  }
  return known;
}

/**
 * The amplifier whose Zone field lists this zone, and the channel it is on: the zone's whole words
 * ("First Floor"), else its first word ("2" for "2 Gym"). Two worded zones on one amplifier read
 * apart, where "First Floor" and "First Aid" once shared the first word (bughunt 17).
 */
function zoneAmp(devices: readonly Device[], words: string): { amp: Device; channel: number } | null {
  const key = words.trim().toLowerCase().replace(/\s+/g, " ");
  if (!key) return null;
  const first = key.split(" ")[0]!;
  const amps = zoneAmpsOf(devices).inList;
  for (const match of [(z: string) => z === key, (z: string) => z.split(" ")[0] === first]) {
    for (const amp of amps) {
      // A Zone list entry's line voltage ("Gym @ 70 V") is no part of its name (Linwood, hub job 112 gap 4).
      const at = plainZoneList(deviceField(amp, "zone")).split(/[,;]/).map((z) => z.replace(/\s*(?:@\s*|\(\s*)(70|25)\s*V\s*\)?\s*$/i, "").trim().toLowerCase().replace(/\s+/g, " ")).findIndex(match);
      if (at >= 0) return { amp, channel: at + 1 };
    }
  }
  return null;
}

/**
 * What each placeholder in a label rule stands for, from the Typical's label
 * legend ("yy-Floor Number", "zz-Port Number"). With no legend: xx is the
 * floor and yy the Device number, as on Schneider's door details.
 */
function placeholders(legend: readonly string[] | undefined, order: readonly string[] = []): Map<string, string> {
  const lines: [string, string][] = [];
  for (const line of legend ?? []) {
    const match = /^([a-z]{2})\s*-\s*(.+)$/i.exec(line.trim());
    if (match) lines.push([match[1]!.toLowerCase(), match[2]!.toLowerCase()]);
  }
  // A legend whose letters are not the rule's means them in order: "yy-Floor, zz-Device" under IC-xx-yy is xx the
  // floor and yy the Device (Mt Vernon K1 read yy as the floor, so six stations on a floor all printed IC-02-02).
  if (order.length > 0 && lines.length === order.length && lines.some(([ph]) => !order.includes(ph))) return new Map(lines.map(([, what], at) => [order[at]!, what]));
  // No legend: cableTag reads each placeholder by its place (xx-yy is floor, then Device).
  return new Map(lines);
}

/**
 * A speaker line's tag starts as the Device's own tag does: a horn drawn as SPK-1-02 on the SPK Block runs SPK-01-02,
 * not its horn Typical's HRN-01-02, and a horn on the HRN Block runs HRN (Fort Lee gap 7). Any other label keeps its
 * head (a door's CR-D, an amplifier's ZN).
 */
export function speakerHead(device: Pick<Device, "name">, head: string | undefined): string | undefined {
  const SPEAKER_HEADS = /^(SPK|HRN|HS|WSP)$/i;
  // A vape or air quality sensor tagged ES, AQ or SV takes its own letters, not the M5 rule's VS (Beaufort, hub job 111 gap 5).
  const SENSOR_HEADS = /^(VS|ES|AQ|SV|VAPE|ENV|EVS)$/i;
  const own = /^([A-Z]+)-/i.exec(device.name)?.[1];
  if (head && own && SENSOR_HEADS.test(head) && SENSOR_HEADS.test(own)) return own.toUpperCase();
  // A volume control's line out to its speakers (V9's "SPK-xx-yy") is the control's own cable: it takes the control's
  // letters, or it printed SPK-01-01 beside speaker SPK-1-01's own run (blind test set 9 job 01 bug 3).
  if (head && own && SPEAKER_HEADS.test(head) && /^VC$/i.test(own)) return own.toUpperCase();
  return head && own && SPEAKER_HEADS.test(head) && SPEAKER_HEADS.test(own) ? own.toUpperCase() : head;
}

/**
 * A run's cable tag. A tag he typed wins. A Device's cable takes its
 * Typical's label rule: the wiring cable's head (CR, DC), then the rule's
 * tail with its placeholders filled from the legend (floor, Device number,
 * the port or panel the far end lands on). A placeholder Plot cannot fill
 * stays as written. With no rule: the Device tag, plus the code when the
 * Device runs more than one code. A second cable of one code shares the
 * first one's tag, with no "-2": EDC and Schneider show the count on the
 * Device's tag instead, as "(2)A1" (Isaiah, 2026-10-02).
 */
export function cableTag(host: ResolveHost, run: CableRun): string {
  if (run.label) return run.label;
  const code = run.cableTypeId ? findCableType(host.cableTypes, run.cableTypeId)?.code ?? "" : "";
  if (run.a.kind !== "device") return code;
  const deviceId = run.a.deviceId;
  const device = deviceById(host.devices, deviceId);
  if (!device) return code;
  // A speaker-only add-on's speaker has no amplifier or zone (paging-tie-in.ts): its cable takes its own tag, so SPK-021
  // runs SPK-021 after a job-wide renumber, not ZN-LL-21 (NWR7, blind test 05 round 3 gap 4).
  if ("stencil" in host && tiesIntoExistingPaging(host as never, device) && !issuedUnderRule(host, device)) return ownTagCable(host, device, code);
  const typical = deviceTypical(host, device);
  const own = zoneChannelLabel(device, zoneLineLabel(host, run, device, wiringCablesOf(host, run, typical)?.find((cable) => cable.label)?.label?.trim()));
  // The label the detail prints for this cable (typical-gen-input.ts): the rule's tail, unless the label is different on purpose (A9's IC-xx-yy).
  const ruleText = typical?.cableLabelRule.trim() ?? "";
  const cables = typical ? typicalWiring(typical)?.cables ?? [] : [];
  const rule = own ? labelUnderRule(own, ruleText, cables) : ruleText;
  const tail = /^[^-]+-(.+)$/.exec(rule)?.[1];
  const head = sharedTypicalHead(host, device, speakerHead(device, rule.split("-")[0]), rule);
  // A voice-activated strobe (V36) rides its zone's line as a speaker does, so it takes the zone's tag too: its own
  // ZN-yy-zz numbered the beacons by floor and Device, onto another zone's tag (blind test set 11 job 03 bug 3).
  const relay = !isZoneAmp(device) && !!typical && (typicalWiring(typical)?.parts ?? []).some((p) => p.kind === "pagingInterface" && p.terminals.some((t) => t.name === "70V") && p.terminals.some((t) => t.role === "relayNO"));
  const zoned = speakerZoneTag(host, device, relay ? "SPK" : head, code);
  if (zoned) return zoned;
  // Its strobe pair stays on the wall, one Device's own: the Device's tag names it, so two beacons on one zone no longer
  // print one "ZN-01-01-U3" twice.
  if (relay && code && !/^U1/i.test(code)) return ownTagCable(host, device, code);
  // A tag he typed (INT-1, EXT-FE-1) names its cables, as EDC's Bellmawr set does (KAL-692, own-tag-cable.ts).
  if (tail && head && cableFollowsTag(device.name, head, tail, [code, ...cables.map((cable) => cable.code)]) && !issuedUnderRule(host, device)) return ownTagCable(host, device, code);
  if (tail && head) {
    const order = placeholderOrder(tail);
    const meaning = placeholders(typical ? typicalWiring(typical)?.labelLegend : undefined, order);
    const far = portViewOfEnd(host, run.b);
    const farEq = run.b.kind === "port" || run.b.kind === "equipment" ? findEquipment(host, run.b.equipmentId)?.name ?? "" : "";
    const farKind = run.b.kind === "port" || run.b.kind === "equipment" ? findEquipment(host, run.b.equipmentId)?.kind : undefined;
    // A placeholder the legend does not name goes by its place, Schneider's way: the last
    // is the Device number, the one before it the floor (N6's C-YY-ZZ printed C-12-ZZ).
    const zoneWords = plainZoneList(deviceField(device, "zone")).trim();
    const zone = zoneWords.split(/\s+/)[0] ?? "";
    const fedBy = zoneAmp(host.devices, zoneWords);
    // A zone named in words ("First Floor") takes its channel on its amplifier as its number (bughunt 17).
    const zoneNo = zoneNumberWord(zone) ? zone : fedBy ? String(fedBy.channel) : "";
    // A PIM run takes the floor's PIM number, shared by C2 doors and M4 gateways (pim-number.ts).
    // Any other takes the Device's tag number: its own, unless another Device's tag has it (tag-number.ts).
    // A zone line's yy is its amplifier's number across every amplifier on the job (bughunt 18), so a head end and an AMP both numbered 1 never share ZN-01-01.
    const seq = /^PIM$/i.test(head) ? pimNumber(host, device) : /^ZN$/i.test(head) && isZoneAmp(device) ? ampNumber(host.devices, device) : tagNumber(host, device);
    // A Device tagged with letters for its floor or area (C-CH-01 in the church, C-C-10 on floor "C") keeps them, and its
    // own number, in its cable's tag: they printed C-01-29 and C-LL-10 (St John's gap 2).
    // Only when the cable's tag starts as the Device's does (C-CH-07's camera cable C-xx-yy): there the Device tags,
    // which never repeat, keep its cable tags apart. A tag typed in another shape says nothing of its floor: EDC's
    // DM-ANT-13 and PAN-ANT-13 on IN-yy-zz both printed IN-ANT-13, "ANT" read as the floor (hub job 169 gap 11).
    // Those take the floor and Plot's own number, which tag-number.ts keeps apart.
    const shaped = /^[A-Z]+-([A-Z][A-Z0-9]*)-(\d+)$/i.exec(device.name.trim());
    const ownTag = /^PIM$|^ZN$/i.test(head) || !shaped || !device.name.trim().toUpperCase().startsWith(`${head.toUpperCase()}-`) ? null : shaped;
    const floorWord = ownTag ? ownTag[1]!.toUpperCase() : floorTwo(device.buildingFloor);
    const seqWord = ownTag ? two(Number(ownTag[2])) : two(seq);
    // A tie-in cable under another Device's letters (a LENS's PA-yy-zz beside head end PA-1-01) numbers after them (borrowed-head.ts).
    const borrowed = ownTag ? null : borrowedHeadNumber(host, device, head);
    const byPlace = (ph: string): string => {
      const at = order.indexOf(ph.toLowerCase());
      return at === order.length - 1 ? (borrowed === null ? seqWord : two(borrowed)) : at === order.length - 2 ? floorWord : ph;
    };
    // A placeholder whose meaning Plot cannot fill yet (the head end's own rack and port) goes by
    // its place too, so the schedule never prints "PA-yy-zz" (Schneider fidelity audit).
    const fill = (ph: string): string => {
      const done = named(ph);
      return done === ph ? byPlace(ph) : done;
    };
    const named = (ph: string): string => {
      const at = order.indexOf(ph.toLowerCase());
      const what = meaning.get(ph.toLowerCase()) ?? (at === order.length - 1 ? "device" : at === order.length - 2 ? "floor" : "");
      if (/floor/.test(what)) return floorWord;
      // "Port or Zone": a landed port wins (V17's uplink on switch port 6 is PA-01-06).
      // Words that are no port ("By school IT", which Issue flags) never go into a cable's tag (Fort Lee gap 9).
      const port = [far.patchPanelPort, far.switchPort].find((value) => value && isSwitchPort(value)) ?? "";
      // An amplifier's own uplink ("AMP-yy-zz", zz "Port or Zone") is no zone line: it takes the amplifier's number,
      // so AMP-1-03 on zone 4 and AMP-1-04 on zones "5, 13" no longer both print AMP-01-04 (Watchung gap 6).
      // It wins over a landed port too: distributed amps each land on port 1 of their own IDF switch, and the
      // port would print AMP-01-01 for all of them (Watchung after Land all).
      if (/zone/.test(what) && isZoneAmp(device) && !/^ZN$/i.test(head)) return two(seq);
      if (/port/.test(what) && port) return /^\d+$/.test(port) ? two(Number(port)) : port;
      if (/zone/.test(what)) return zoneNo ? two(Number(zoneNo)) : ph;
      if (/amp/.test(what)) return fedBy ? two(ampNumber(host.devices, fedBy.amp)) : ph;
      if (/device/.test(what) && !/pim/.test(what)) return seqWord;
      if (/device|pim/.test(what)) return two(seq);
      if (/port/.test(what)) return port || ph;
      // A rack or board number comes from the far end's name, never a switch's: "PA-SW-MDF-01" read as a rack (CLI-E2E-2).
      if (/rack|board|panel/.test(what)) return farEq && farKind !== "switch" ? farEq : ph;
      return ph;
    };
    // A wiring cable with no label of its own, on a Typical whose rule already names another of its cables: the
    // rule's tag would print twice on one door. St Leos G03 read CR-D-01-02 on the reader's cable and again on the
    // maglock's two junction box cables (look pass 12, Nov 10). The code joins the tag, as it does with no rule.
    const mine = wiringCablesOf(host, run, typical) ?? [];
    const twice = mine.length > 0 && mine.every((cable) => !cable.label?.trim()) && cables.some((cable) => !mine.includes(cable) && cable.label?.trim() && labelUnderRule(cable.label.trim(), ruleText, cables) === ruleText);
    return `${head}-${replacePlaceholders(tail, fill)}${twice && code ? `-${code}` : ""}`;
  }
  return ownTagCable(host, device, code);
}

/** The Device's tag as its cable's tag. The code joins it only when the Device runs more than one kind of cable. */
function ownTagCable(host: ResolveHost, device: Device, code: string): string {
  const many = new Set(runsOfDevice(host, device.id).map((item) => item.cableTypeId)).size > 1;
  return many && code ? `${device.name}-${code}` : device.name;
}

/**
 * A set already issued with this Device's cables under its Type's rule keeps them (an issue keeps the cable tags it
 * went out with): the next issue lists the change only once he retags the Device.
 */
function issuedUnderRule(host: ResolveHost, device: Device): boolean {
  const issued = (host as { readonly issues?: readonly SetIssue[] }).issues?.at(-1)?.cableTags?.[device.id];
  if (!issued || issued.length === 0) return false;
  const own = device.name.trim().toUpperCase();
  return !issued.some((tag) => tag.toUpperCase() === own || tag.toUpperCase().startsWith(`${own}-`));
}

export type DeviceCable = {
  readonly run: CableRun;
  readonly cableType: CableType | null;
  readonly tag: string;
  /** Where the far end lands, through a patch panel cord to the switch. */
  readonly home: PortView & { readonly equipment: Equipment | null };
  /** How a schedule prints the far end: "SW1 port 12", "ACP-2", "not landed". */
  readonly homeText: string;
  /** The Device-end terminals from the Typical's wiring. */
  readonly terminals: readonly string[];
};

export function endText(doc: LinkLists, end: RunEnd): string {
  if (end.kind === "open") return "not landed";
  if (end.kind === "device") return "a Block";
  const eq = findEquipment(doc, end.equipmentId);
  const name = eq?.name || (eq ? "unnamed equipment" : "missing equipment");
  if (end.kind === "equipment") return end.terminal ? `${name} ${end.terminal}` : name;
  // The owner's switch: its IT gives the port (Isaiah, 2026-10-02; Land all numbers none there, land-all.ts).
  return end.port ? `${name} port ${end.port}` : ownerGivesPort(doc, eq) ? `${name}, ${OWNER_PORT}` : `${name}, port not chosen`;
}

/** Where a cable on the owner's switch lands: the owner's IT gives the port. */
export const OWNER_PORT = "port by owner IT";

/** Every cable of one Device, resolved. */
export function deviceCables(host: ResolveHost, deviceId: string): DeviceCable[] {
  const device = deviceById(host.devices, deviceId);
  const typical = device ? deviceTypical(host, device) : null;
  return runsOfDevice(host, deviceId).map((run) => {
    const equipmentId = run.b.kind === "port" || run.b.kind === "equipment" ? run.b.equipmentId : null;
    return {
      run,
      cableType: run.cableTypeId ? findCableType(host.cableTypes, run.cableTypeId) ?? null : null,
      tag: cableTag(host, run),
      home: { ...portViewOfEnd(host, run.b), equipment: equipmentId ? findEquipment(host, equipmentId) ?? null : null },
      homeText: endText(host, run.b),
      terminals: deviceTerminals(host, run, typical),
    };
  });
}
