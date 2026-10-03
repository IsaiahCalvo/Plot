import { findBlock, deviceField, type Device, type Stencil } from "./device.ts";
import type { CableSpec as DeviceCableSpec } from "./device-links.ts";
import { deviceTypical } from "./view-cone-resolve.ts";
import type { Typical } from "./typicals.ts";
import { authoredSheets, type PlotLike, type Sheet } from "./sheet.ts";
import { resolveHeights } from "./typical-gen/heights.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { CAMERAS } from "./typical-gen/camera-catalog.ts";
import { doorOfHardware } from "./door-schedule.ts";
import { isHeadEnd } from "./wall-fields/closets.ts";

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

/** Kinds that are not devices: furniture never takes a row. */
const NOT_DEVICES = new Set(["chair", "table", "sofa"]);
const BOX = /back ?box|junction box|gang box|j-box|\bbox\b|recessed|mount/i;
const VOLTS = /\d+ ?v(dc|ac)?\b|vdc|vac|poe|802\.3/i;

type Host = PlotLike & { readonly devices: readonly Device[]; readonly stencil?: Stencil; readonly typicals?: readonly Typical[] };

function partWords(typical: Typical | null): string {
  if (!typical) return "";
  const keys = typical.parts.map((row) => `${row.description} ${row.partNumber}`);
  // The product name and terminal words often carry the voltage: "OSDP, +24 VDC", "E0 (PoE)".
  const wired = (typical.wiring?.parts ?? []).map((part) => [part.label, part.keyText ?? "", part.productId, ...part.terminals.map((t) => t.text ?? "")].join(" "));
  return [...keys, ...wired].join(" | ");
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
  const spec: DeviceCableSpec | null | undefined = device.cable ?? typical?.defaultCable;
  return !!spec && spec.kind !== "blank";
}

/**
 * A lock or rack gear is in its own box: a lock sits in the door's prep, rack
 * gear in its cabinet (ruling 2026-10-03). A part whose role is "enclosure"
 * (a cabinet, a backboard, a weatherproof box) is the box the device is in.
 */
const HOUSED = new Set(["lock", "exitDevice", "rack"]);

/**
 * A Device whose Typical draws no cable at all and takes none (a battery
 * wireless lock, C1): no cable to label and nothing landing on a panel, so
 * the label and panel termination facts do not apply (ruling 2026-10-03).
 */
function noCable(device: Device, typical: Typical | null): boolean {
  if (!typical?.wiring || typical.wiring.cables.length) return false;
  return (device.cable ?? typical.defaultCable).kind === "none";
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
      BOX.test(words),
    partNumber: !!deviceField(device, "model").trim() || !!typical?.parts.some((row) => row.partNumber.trim()) || !!wiring?.parts.some((part) => /\S+ \S+/.test(part.productId)),
    voltage: !!wiring?.parts.some((part) => part.poe || part.drawMa || part.kind === "powerSupply" || POWERED.has(part.productId)) || VOLTS.test(words),
    cable: hasCable(device, typical),
    label: !!typical?.cableLabelRule.trim() || noCable(device, typical),
    termination:
      !!deviceField(device, "panel").trim() ||
      !!(device.patch.switch && device.patch.switchPort) ||
      !!device.homeClosetId ||
      !!wiring?.cables.some((cable) => cable.home) ||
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
    for (const device of group) {
      if (deviceTypical(typicals, device)) continue;
      const wants = DOOR_PART[findBlock(host.stencil, device.blockId)?.figure ?? ""] ?? [];
      if (wants.some((kind) => kinds.has(kind))) out.add(device.id);
    }
  }
  return out;
}

/** Per fact, the tags of the placed Devices missing it, in tag order. */
export function specGaps(host: Host): { fact: SpecFact; tags: string[] }[] {
  const stencil = host.stencil;
  if (!stencil) return [];
  const authored = authoredSheets(host);
  const sheets = new Set(authored.map((sheet) => sheet.id));
  const covered = coveredByDoor({ ...host, stencil }, authored);
  const gaps = new Map<SpecFact, string[]>();
  for (const device of host.devices) {
    if (device.placement.kind !== "placed" || !sheets.has(device.placement.sheetId)) continue;
    const figure = findBlock(stencil, device.blockId)?.figure;
    if (!figure || NOT_DEVICES.has(figure)) continue;
    // An ACP or a switch prints on its panel layout or rack elevation (Sections H and G), not on a device row.
    if (isHeadEnd(stencil, device) || covered.has(device.id)) continue;
    for (const fact of missingFacts({ ...host, stencil }, device)) gaps.set(fact, [...(gaps.get(fact) ?? []), device.name]);
  }
  return SPEC_FACTS.filter((fact) => gaps.has(fact)).map((fact) => ({ fact, tags: gaps.get(fact)!.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) }));
}
