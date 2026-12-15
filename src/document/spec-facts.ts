import { findBlock, deviceField, onOwnGateway, type Device, type Stencil } from "./device.ts";
import type { CableSpec as DeviceCableSpec } from "./device-links.ts";
import { deviceTypical } from "./view-cone-resolve.ts";
import type { Typical } from "./typicals.ts";
import { authoredSheets, type PlotLike, type Sheet } from "./sheet.ts";
import { resolveHeights } from "./typical-gen/heights.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { CAMERAS } from "./typical-gen/camera-catalog.ts";
import { doorOfHardware } from "./door-schedule.ts";
import { isHeadEnd } from "./wall-fields/closets.ts";
import { isBellController } from "./systems/bell-controller.ts";
import { systemHead } from "./closet-homes.ts";
import { isWork } from "./device-status.ts";
import { isVerkadaDesk } from "./desk-station.ts";

/** A camera's power from the catalog ("802.3at"): PoE is its voltage. */
const POWERED = new Set(Object.values(CAMERAS).filter((item) => item.power).map((item) => `${item.maker} ${item.model}`));

/**
 * The facts Verkada's spec wants on each device's legend or schedule row
 * (Verkada A&E spec, shop drawings: "mounting height, back box, part number,
 * voltage, cabling, label text and panel termination"). Plot reads each from
 * the Device and its Typical; Issue lists the Devices missing one.
 */
export const SPEC_FACTS = ["mountHeight", "backBox", "partNumber", "voltage", "cable", "label", "termination"] as const;
export type SpecFact = (typeof SPEC_FACTS)[number];

export const SPEC_FACT_WORDS: Readonly<Record<SpecFact, string>> = {
  mountHeight: "mounting height",
  backBox: "back box",
  partNumber: "part number",
  voltage: "voltage",
  cable: "cable",
  label: "label",
  termination: "panel termination",
};

/** Kinds that are not devices: furniture never takes a row, nor does the GC's hand-hole (no Typical, nothing to spec). */
const NOT_DEVICES = new Set(["chair", "table", "sofa", "handhole", "cameraPole"]);
// A pedestal (D2's gate intercom, bughunt 23) is the Device's box: it mounts on the pedestal's own plate.
// A drop-in speaker's back can is its box (Bogen CSD2X2: wire nuts in its own electrical box, Hazlet 7).
const BOX = /back ?box|back ?can|junction box|gang box|j-box|\bbox\b|recessed|mount|pedestal/i;
/**
 * Words that give a voltage: "12 VDC", "120 VAC Cord", "PoE", "802.3at", or
 * "Battery" for a battery device (ruling 2026-10-03). Whole words only: the
 * old /vac/ read "Evacuate" on X4's button box as a voltage.
 */
/** A note that names the power or voltage TBD: "Dorm remote power: TBD", "LED ring voltage: TBD". */
const POWER_TBD = /\b(power|voltage)\b[^.:]{0,40}:\s*TBD\b/i;
const VOLTS = /\d+(\.\d+)? ?v(dc|ac)?\b|\bv(dc|ac)\b|\bpoe\b|802\.3|\bbatter(y|ies)\b/i;

type Host = PlotLike & { readonly devices: readonly Device[]; readonly stencil?: Stencil; readonly typicals?: readonly Typical[] };

function partWords(typical: Typical | null): string {
  if (!typical) return "";
  const keys = typical.parts.map((row) => `${row.description} ${row.partNumber}`);
  // The product name and terminal words often carry the voltage: "OSDP, +24 VDC", "E0 (PoE)".
  const wired = (typical.wiring?.parts ?? []).map((part) => [part.label, part.keyText ?? "", part.productId, ...part.terminals.map((t) => t.text ?? "")].join(" "));
  // Where a cable goes says how the device is fed: "To PoE Switch", "To 120 VAC Circuit", "12 VDC Barrel Cord".
  const cables = (typical.wiring?.cables ?? []).map((cable) => `${cable.home ?? ""} ${cable.tickText ?? ""}`);
  return [...keys, ...wired, ...cables].join(" | ");
}

/** Whether the wiring sets a height above the floor for any part (a ceiling camera's comes from the ceiling). */
function hasHeight(spec: TypicalSpec | undefined): boolean {
  if (!spec) return false;
  try {
    return Object.values(resolveHeights(spec).aff).some((aff) => aff > 0);
  } catch {
    return spec.parts.some((part) => part.mount.heightIn > 0);
  }
}

function hasCable(device: Device, typical: Typical | null): boolean {
  // On its own Wi-Fi gateway it needs no cable home (Denville, hub job 55).
  if (onOwnGateway(device)) return true;
  const spec: DeviceCableSpec | null | undefined = device.cable ?? typical?.defaultCable;
  return !!spec && spec.kind !== "blank";
}

/**
 * A lock or rack gear is in its own box: a lock sits in the door's prep, rack
 * gear in its cabinet (ruling 2026-10-03). A part whose role is "enclosure"
 * (a cabinet, a backboard, a weatherproof box) is the box the device is in.
 */
// A cellular antenna mounts on its own bracket or through the tile with its own nut, and takes only its coax: no box
// (Mantua, hub job 117: ANT-1-01/02 asked for a back box and a voltage). A coax splitter or tap is in-line on the
// trunk above the ceiling, held by its own flange tabs: no box either (Demarest ERCES, hub job 174: Wilson's 781001
// splitters S1 to S5 asked for one; EDC's Black Horse Pike details draw their taps with none).
const HOUSED = new Set(["lock", "exitDevice", "rack", "donorAntenna", "serverAntenna", "splitter"]);

/** The cables that leave the device for the field: a code, and not a cord or a wire inside a cabinet. */
function fieldCables(spec: TypicalSpec): TypicalSpec["cables"] {
  return spec.cables.filter((cable) => cable.code.trim() && !cable.inRack);
}

/**
 * A Device that takes no field cable: a battery wireless lock (C1) or clock
 * (Z2 to Z4), a repeater on its line cord (Z6), a head-end cabinet whose
 * wires all stay inside it (X7, X9). No cable to label, nothing landing on a
 * panel and no wires to box, so Issue does not ask for the label, the panel
 * termination or the back box (rulings 2026-10-03).
 */
function noCable(device: Device, typical: Typical | null): boolean {
  // He set its cable to "--": a head end the others land on, like Camden's solar Sentry (Camden gap 7).
  if (device.cable?.kind === "none" || onOwnGateway(device)) return true;
  if (!typical?.wiring || fieldCables(typical.wiring).length) return false;
  return (device.cable ?? typical.defaultCable).kind === "none";
}

const BOXES = new Set(["junctionBox", "mountKit"]);

/** The device's own parts: not its box, enclosure or strip, and not the head end drawn only in the wiring. */
function deviceParts(spec: TypicalSpec): TypicalSpec["parts"] {
  return spec.parts.filter((part) => (!part.role || part.role === "device" || part.role === "inEnclosure") && !BOXES.has(part.kind));
}

/** Every part a cable lands on or plugs into. */
function cableParts(cable: TypicalSpec["cables"][number]): string[] {
  return [...cable.conductors.flatMap((c) => c.to.map((to) => to.part)), cable.from ?? "", cable.plugTo ?? ""].filter(Boolean);
}

/**
 * The field cable lands on the head end the detail draws (ruling 2026-10-03):
 * a 70 V speaker on its amplifier's zone (V11), a LENS strobe on the cabinet's
 * strip that runs on to the I/O relay and fuse block (X5), a clock on its
 * converter (Z7), a bell tie-in on the PCMCPU (Z8). A head-end part is one
 * drawn only in the wiring (role remote) that is not another of the device
 * itself (V11's next speakers are not where the line ends).
 */
function landsOnHeadEnd(spec: TypicalSpec): boolean {
  // AV trunks name the source jack separately from conductor landings.
  // A second speaker on the same run is a drop, not its head end.
  const field = new Set(fieldCables(spec).map((cable) => cable.id));
  if (spec.avLines?.some(({ cable, from }) => {
    if (!from || !field.has(cable)) return false;
    const source = spec.parts.find((part) => part.id === from.part);
    return source?.slot === "backboard" && source.id !== spec.leadPart &&
      from.lands.some((name) => name && source.terminals.some((pin) => pin.name === name));
  })) return true;
  const own = new Set(deviceParts(spec).map((part) => part.kind));
  // A remote part of the device's own kind is still a head end when it is another product: an alarm keypad
  // or expander (I2, I3) lands on the BP52, all three "other" parts (Davion, 2026-11-02).
  const ownProducts = new Set(deviceParts(spec).map((part) => part.productId).filter(Boolean));
  const head = new Set(spec.parts.filter((part) => part.role === "remote" && (!own.has(part.kind) || (!!part.productId && !ownProducts.has(part.productId)))).map((part) => part.id));
  const strips = new Set(spec.parts.filter((part) => part.role === "passThrough").map((part) => part.id));
  const reached = new Set(head);
  for (const cable of spec.cables) {
    const parts = cableParts(cable);
    if (parts.some((id) => head.has(id))) for (const id of parts) if (strips.has(id)) reached.add(id);
  }
  return fieldCables(spec).some((cable) => cableParts(cable).some((id) => reached.has(id)));
}

const DRY_KINDS = new Set(["pushButton", "doorContact", "rex"]);
/** A booster's coax parts past the amplifier: antennas, splitters and taps take no power of their own. */
const PASSIVE_RF = new Set(["donorAntenna", "serverAntenna", "splitter"]);
const DRY_ROLES = new Set(["relayC", "relayNO", "relayNC", "signal"]);

/**
 * A device that takes no power of its own (ruling 2026-10-03): a data outlet
 * (J1 to J3) or a dry-contact button (X3, X4, wetted by the panel). Its parts,
 * leaving out boxes, enclosures, strips and the head end, are jacks or dry
 * contacts; a part with no terminals (a faceplate) does not count either way.
 */
function unpowered(spec: TypicalSpec): boolean {
  const parts = deviceParts(spec).filter((part) => part.terminals.length);
  const passive = (part: TypicalSpec["parts"][number]) =>
    part.kind === "telecomOutlet" ||
    (DRY_KINDS.has(part.kind) && !part.drawMa && part.terminals.every((t) => !!t.role && DRY_ROLES.has(t.role))) ||
    // Another system's dry relay by others: E3's lockdown system output (Nyack schools, hub job 162 gap 2).
    (part.kind === "other" && part.byOthers === true && !part.drawMa && !part.poe && part.terminals.every((t) => !!t.role && DRY_ROLES.has(t.role))) ||
    // A cellular antenna, splitter or tap: passive RF, its coax only (Mantua, hub job 117; Black Horse Pike's
    // -7 dB tap 859114, job 169 gap 4).
    (PASSIVE_RF.has(part.kind) && !part.drawMa && !part.poe && part.terminals.every((t) => !t.role || t.role === "data" || t.role === "ground")) ||
    // A passive loudspeaker or mic plate: audio terminals only, nothing to power (V28, V29; 2026-11-13).
    (!part.drawMa && !part.poe && part.terminals.every((t) => t.role === "audioIn" || t.role === "audioOut" || t.role === "videoIn" || t.role === "videoOut" || t.role === "ground"));
  return parts.length > 0 && parts.every(passive);
}

/** Which of the spec's facts one Device's row has no source for. */
export function missingFacts(host: Host & { readonly stencil: Stencil }, device: Device): SpecFact[] {
  const typical = deviceTypical({ stencil: host.stencil, typicals: host.typicals ?? [] }, device);
  const wiring = typical?.wiring;
  const words = partWords(typical);
  const has: Record<SpecFact, boolean> = {
    mountHeight: !!deviceField(device, "mountHeight").trim() || hasHeight(wiring),
    backBox:
      !!wiring?.parts.some((part) => part.kind === "junctionBox" || part.mountRole === "box" || part.mountRole === "recessed" || HOUSED.has(part.kind) || part.role === "enclosure") ||
      // The lead equipment can be mounted directly on a backboard or in a rack.
      !!wiring?.parts.some((part) => part.id === wiring.leadPart && part.slot === "backboard") ||
      BOX.test(words) ||
      noCable(device, typical),
    partNumber: !!deviceField(device, "model").trim() || !!typical?.parts.some((row) => row.partNumber.trim()) || !!wiring?.parts.some((part) => /\S+ \S+/.test(part.productId)),
    voltage:
      !!wiring?.parts.some((part) => part.poe || part.drawMa || part.kind === "powerSupply" || POWERED.has(part.productId)) || VOLTS.test(words) || (!!wiring && unpowered(wiring)) ||
      // A factory AC adapter is specified on the power lead, not the data cable.
      !!wiring?.cables.some((cable) => cable.tickText === "Factory AC adapter" && !!cable.home && wiring.parts.some((part) =>
        part.terminals.some((pin) => pin.role === "mains" && cable.plugTo === part.id + ":" + pin.name))) ||
      // The Device's own words: "Cellular Gateway with 90 W PoE injector", Location "power: 120 V outlet on the pole" (Haledon, hub job 88).
      VOLTS.test(`${device.description ?? ""} ${deviceField(device, "location")}`) ||
      // A battery lock says so in its notes: "The lock runs on four AA batteries" (Mt Vernon gap 2, an owner's ENGAGE BE467F).
      /\bbatter(y|ies)\b/i.test([...(typical?.notes ?? []), ...(wiring?.notes?.paragraphs ?? [])].join(" ")) ||
      // A Typical that marks its power TBD on purpose, as a part number Plot prints TBD: no source gives it yet, and its
      // note says whom to get it from ("Dorm remote power: TBD. Get from Purvis whether the DRG port powers it.", V46;
      // blind test set 11 job 03 bug 6). The printed detail says TBD, so Issue does not fail on it.
      POWER_TBD.test([...(typical?.notes ?? []), ...(wiring?.notes?.paragraphs ?? [])].join(" ")),
    cable: hasCable(device, typical),
    label: !!typical?.cableLabelRule.trim() || noCable(device, typical),
    termination:
      !!deviceField(device, "panel").trim() ||
      !!(device.patch.switch && device.patch.switchPort) ||
      !!device.homeClosetId ||
      !!wiring?.cables.some((cable) => cable.home) ||
      (!!wiring && landsOnHeadEnd(wiring)) ||
      noCable(device, typical),
  };
  return SPEC_FACTS.filter((fact) => !has[fact]);
}

/** The wiring part kinds that stand for a piece of door hardware on its door's Typical. */
const DOOR_PART: Readonly<Record<string, readonly string[]>> = {
  cardReader: ["cardReader", "intercom"],
  contact: ["doorContact"],
  motion: ["rex"],
  button: ["pushButton"],
};

/**
 * Door hardware with no Typical of its own whose door's Typical draws it: a
 * door contact beside a reader on A1 is A1's door contact, and its facts are
 * on that door's row and detail (door-schedule.ts groups the door).
 */
function coveredByDoor(host: Host & { readonly stencil: Stencil }, sheets: readonly Sheet[]): Set<string> {
  const byId = new Map(host.devices.map((d) => [d.id, d]));
  const groups = new Map<string, Device[]>();
  for (const [id, door] of doorOfHardware(host.stencil, host.devices, sheets)) groups.set(door.id, [...(groups.get(door.id) ?? [door]), byId.get(id)!]);
  const typicals = { stencil: host.stencil, typicals: host.typicals ?? [] };
  const out = new Set<string>();
  for (const group of groups.values()) {
    const kinds = new Set<string>(group.flatMap((d) => deviceTypical(typicals, d)?.wiring?.parts.map((part) => part.kind) ?? []));
    // A Door Block whose reader carries the door's Typical is drawn by that Typical: it owes no Typical or spec row of its
    // own (blind test round 2 bug 1: Issue said D-1-01 had no Typical though both its readers had B5).
    const doorTypical = group.some((d) => deviceTypical(typicals, d)?.kind === "door");
    for (const device of group) {
      if (deviceTypical(typicals, device)) continue;
      const figure = findBlock(host.stencil, device.blockId)?.figure ?? "";
      if (figure === "door" && doorTypical) {
        out.add(device.id);
        continue;
      }
      const wants = DOOR_PART[figure] ?? [];
      if (wants.some((kind) => kinds.has(kind))) out.add(device.id);
    }
  }
  return out;
}

/** The placed Devices that owe a spec row: EDC's to install, not head-end gear, not hardware its door's Typical draws. */
function specDevices(host: Host & { readonly stencil: Stencil }): Device[] {
  const stencil = host.stencil;
  const authored = authoredSheets(host);
  const sheets = new Set(authored.map((sheet) => sheet.id));
  const covered = coveredByDoor({ ...host, stencil }, authored);
  const out: Device[] = [];
  for (const device of host.devices) {
    if (device.placement.kind !== "placed" || !sheets.has(device.placement.sheetId)) continue;
    // An Existing, Remove or Future Device is not EDC's to install now: no spec row to fill (Hazlet gap 2, S22-8).
    if (!isWork(device)) continue;
    const figure = findBlock(stencil, device.blockId)?.figure;
    if (!figure || NOT_DEVICES.has(figure)) continue;
    // An ACP or a switch prints on its panel layout or rack elevation (Sections H and G), not on a device row.
    // So do the LENS head end and its expansions: the wall layout draws the real cabinets (ruling 2026-10-02, decisions audit 3).
    // Existing and Remove Devices are not EDC's to mount, power, cable or land (River Edge gap 14).
    if (!isWork(device)) continue;
    if (isHeadEnd(stencil, device) || systemHead({ stencil }, device) === "lens" || covered.has(device.id)) continue;
    // An intercom desk station is an iPad on a desk stand: it sits on the desk, runs on the building Wi-Fi and
    // charges from its own USB-C charger (Hillsdale scope brief, Oct 1 2026). No height, box, cable or panel to give.
    if (figure === "deskStation" && !deviceTypical({ stencil, typicals: host.typicals ?? [] }, device)) continue;
    // EDC's bell controller (LENSBELLWM) lists with the head end on the wall layout and has no detail (bell-controller.ts).
    if (isBellController(device) && !deviceTypical({ stencil, typicals: host.typicals ?? [] }, device)) continue;
    out.push(device);
  }
  return out;
}

const byTag = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/**
 * Desk stations on no Typical that are not Verkada's iPad (a Nyquist phone or gooseneck mic on a hand-made PH Block):
 * they skip the spec rows an iPad on Wi-Fi needs none of, but they do run a cable home. With none the riser printed
 * "Cable not set" while job check passed (blind test 2 job 08, round 2 bug 2), so Issue names them under "No cable".
 */
function stationsWithNoCable(host: Host & { readonly stencil: Stencil }): Device[] {
  const stencil = host.stencil;
  const sheets = new Set(authoredSheets(host).map((sheet) => sheet.id));
  return host.devices.filter((device) => {
    if (device.placement.kind !== "placed" || !sheets.has(device.placement.sheetId) || !isWork(device)) return false;
    if (findBlock(stencil, device.blockId)?.figure !== "deskStation" || isVerkadaDesk(device)) return false;
    if (deviceTypical({ stencil, typicals: host.typicals ?? [] }, device)) return false;
    return !hasCable(device, null);
  });
}

/** Per fact, the tags of the placed Devices missing it, in tag order. */
export function specGaps(host: Host): { fact: SpecFact; tags: string[] }[] {
  const stencil = host.stencil;
  if (!stencil) return [];
  const gaps = new Map<SpecFact, string[]>();
  for (const device of specDevices({ ...host, stencil })) {
    for (const fact of missingFacts({ ...host, stencil }, device)) gaps.set(fact, [...(gaps.get(fact) ?? []), device.name]);
  }
  for (const device of stationsWithNoCable({ ...host, stencil })) gaps.set("cable", [...(gaps.get("cable") ?? []), device.name]);
  return SPEC_FACTS.filter((fact) => gaps.has(fact)).map((fact) => ({ fact, tags: gaps.get(fact)!.sort(byTag) }));
}

/**
 * The placed Devices with no Typical at all (none picked, not TBD): no parts or wiring yet (blind test 01: three
 * fire doors placed as a bare D). Issue and job check name them.
 */
export function noTypicalTags(host: Host): string[] {
  const stencil = host.stencil;
  if (!stencil) return [];
  const typicals = { stencil, typicals: host.typicals ?? [] };
  return specDevices({ ...host, stencil }).filter((device) => device.typical?.kind !== "tbd" && !deviceTypical(typicals, device)).map((device) => device.name).sort(byTag);
}
