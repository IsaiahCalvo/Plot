import { deviceField, type Device } from "../device.ts";
import type { CableSpec, PartSpec, TypicalSpec } from "../typical-gen/types.ts";
import { findTypical } from "../typicals.ts";
import type { PanelFamily } from "./catalog.ts";
import type { JobDoor, PanelHost } from "./doors.ts";
import { feetAcrossSheets } from "../plan-space.ts";
import { paperInPerFt } from "../range-resolve.ts";
import type { Sheet } from "../sheet.ts";


/**
 * Wireless lock doors and their gateways (ruling 2026-10-03, decisions audit
 * 3 C1). A battery wireless lock (C1, Schlage AD-400; C3, Schlage LE on
 * ENGAGE) runs no cable, so it takes no door port: it lands by radio on its
 * gateway (M4, a Schlage PIM400-485; M10, a Schlage ENGAGE GWE). The gateways
 * share one RS-485 bus on one reader port of the panel, and each lock on them
 * is a door address on that panel.
 *
 * Sources:
 * - Schlage PIM400-485 data sheet 104447: up to 16 locks per PIM, 200 ft through normal walls.
 * - Schlage ENGAGE GWE data sheet 110842 (Rev 03/26): up to 5 locks a gateway, about 30 ft
 *   typical (50 ft line of sight), RS-485 at 9.6 kbps up to 4000 ft to the panel.
 * - Mercury LP1502 data sheet (Schneider iportal, LP1502-FINAL 7/9/18): up to 8
 *   PIMs multi-dropped on one RS-485 port, 16 locks each, 64 wireless locks a
 *   controller; the LP1502 manages up to 64 doors. Plot uses the same 8 for the MP1502 and for GWEs.
 * - Verkada, "Schlage AD Series Wireless Lock Setup" (help.verkada.com): the
 *   AC12 (Reader 1), AC41 (AUX cassette) and AC42 (Door 1) take PIMs, up to 4
 *   a controller; "The AC62 does not support Wireless locks."
 */

/** A wireless lock line: AD (900 MHz, on a PIM), ENGAGE (Bluetooth, on a GWE) or Verkada vLink (915 MHz, AL54 on a WH32). */
export type LockLine = "ad" | "engage" | "vlink";

/** One gateway product: what it is called, how many locks it serves, and how far it reaches. */
export interface GatewayProduct {
  /** "PIM400-485", "GWE". */
  readonly model: string;
  /** "Schlage PIM400-485". */
  readonly name: string;
  /** The library Type that draws it. */
  readonly type: string;
  readonly line: LockLine | null;
  /** Locks one gateway serves. Null: Plot does not know. */
  readonly locks: number | null;
  /** Lock to gateway, feet, through normal walls. */
  readonly reachFt: number | null;
  /**
   * How far out `gateway place` puts a lock from its gateway, when that is less than the maker's figure: EDC plans the
   * AD-400 radio at 150 ft ("150' Range to AD400 Locks", South River ES design p.1 and p.2, blind test set 5 job 02),
   * against Schlage's 200 ft "typical" through normal walls (data sheet 104447), and moved New Hanover's Bradley Creek
   * hub off a door spot 187 ft from its far lock "for better RF" (SOW Rev B). The coverage circle keeps the maker's.
   */
  readonly planFt?: number;
  /** Where the numbers came from. */
  readonly source: string;
  /** Its draw at 24 VDC, when its data sheet gives one (the GWE: 100 mA, against 330 mA at 12 VDC). */
  readonly mA24?: number;
  /** It is its own controller on the network (PIM400-1501, an LP1501 inside): it takes no panel port. */
  readonly ownController?: true;
}

const PIM400_GATEWAY: GatewayProduct = { model: "PIM400-485", name: "Schlage PIM400-485", type: "M4", line: "ad", locks: 16, reachFt: 200, planFt: 150, source: "Schlage data sheet 104447" };
/**
 * PIM400-1501: a PIM400 with a Mercury LP1501 inside, on PoE over CAT6, its own IP controller (South Amboy,
 * gap 3). Same AD radio as the PIM400-485 (16 locks, 200 ft); it lands on the network, never on a panel port.
 */
const PIM1501_GATEWAY: GatewayProduct = { model: "PIM400-1501", name: "Schlage PIM400-1501", type: "", line: "ad", locks: 16, reachFt: 200, planFt: 150, source: "Schlage PIM400 data sheets", ownController: true };
const GWE_GATEWAY: GatewayProduct = { model: "GWE", name: "Schlage ENGAGE GWE", type: "M10", line: "engage", locks: 5, reachFt: 30, source: "Schlage ENGAGE GWE data sheet 110842", mA24: 100 };
/** Verkada WH32 in hub mode for AL54 locks (AL54 End-to-End Setup Guide: 16 locks a hub, 150 ft; Plumsted, hub job 75). */
const WH32_GATEWAY: GatewayProduct = { model: "WH32", name: "Verkada WH32", type: "M16", line: "vlink", locks: 16, reachFt: 150, source: "Verkada AL54 End-to-End Setup Guide" };
/** Verkada's own hubs, a GWE and a PIM400-485 sold under its name (Norwood, hub job 113): the same radios, their own Typicals. */
const VERKADA_GWE_GATEWAY: GatewayProduct = { ...GWE_GATEWAY, model: "ACCX-HUB-GWE", name: "Verkada ACCX-HUB-GWE", type: "M17" };
const VERKADA_PIM_GATEWAY: GatewayProduct = { ...PIM400_GATEWAY, model: "ACCX-HUB-PIM", name: "Verkada ACCX-HUB-PIM", type: "M18" };
/** ASSA ABLOY Aperio AH30 RS-485 hub (Aperio HUB data sheet: 16 locks, 25 m; South River HS, hub job 115). */
const AH30_GATEWAY: GatewayProduct = { model: "AH30", name: "ASSA ABLOY Aperio AH30", type: "M19", line: null, locks: 16, reachFt: 82, source: "Aperio HUB data sheet" };
/** Every gateway Plot knows, and the words that name it on a Typical's part. */
const GATEWAYS: readonly (readonly [RegExp, GatewayProduct])[] = [
  [/ACCX-HUB-GWE/i, VERKADA_GWE_GATEWAY],
  [/ACCX-HUB-PIM/i, VERKADA_PIM_GATEWAY],
  [/\bAH30\b/i, AH30_GATEWAY],
  [/\bWH32\b/i, WH32_GATEWAY],
  [/PIM400-?1501/i, PIM1501_GATEWAY],
  [/PIM400/i, PIM400_GATEWAY],
  [/\bGWE\b|ENGAGE Gateway/i, GWE_GATEWAY],
];
/** "(PIM400 mode)", "in PIM400-485 emulation": a GWE's RS-485 setting, not the part it is. */
const MODE_WORDS = /\(?\b(?:in\s+)?PIM400(?:-?485)?\s+(?:mode|emulation)\)?/gi;
/** A lock gateway Plot has no row for: a part named a lock gateway, a lock hub or a panel interface module. */
const GATEWAY_WORDS = /\block\b.*\b(gateway|hub)\b|\b(gateway|hub)\b.*\block|\bpanel interface module\b/i;

/** Locks one PIM400-485 serves (Schlage 104447). Kept for older callers; use `gatewayProductOf`. */
export const LOCKS_PER_GATEWAY = PIM400_GATEWAY.locks!;
/** Door addresses one Mercury LP1502 manages, wired and wireless together. */
export const MERCURY_ADDRESSES = 64;
/** PIMs on one Verkada controller (Verkada's AD Series setup page). */
export const VERKADA_GATEWAYS = 4;
/** Gateways multi-dropped on one Mercury RS-485 reader port (LP1502 data sheet: up to 8 PIMs). */
export const MERCURY_GATEWAYS = 8;
/** Wireless locks one Verkada controller manages, on all its hubs together (AL54 FAQ; ENGAGE integration: "up to 16 wireless locks"). */
export const VERKADA_WIRELESS_LOCKS = 16;
/** Verkada controllers that take a PIM400-485. */
export const VERKADA_WIRELESS = /^AC(12|41|42)$/;

/**
 * Verkada controllers that take no PIM400-485, the only ones the check warns on
 * (ruling 2026-10-03, audit 3 rulings): the AC62 and the AC43. Every other
 * Verkada board (AC12, AC41, AC42) takes it with no message.
 */
export const VERKADA_NO_WIRELESS = /^AC(62|43)$/;

const words = (p: PartSpec): string => `${p.productId ?? ""} ${p.keyText ?? ""}`;

type FoundGateway = { part: PartSpec; product: GatewayProduct } | null;
const found = new WeakMap<TypicalSpec, FoundGateway>();

/** The gateway part in a wiring: a PIM400-485, a GWE, or any part named a lock gateway. */
function gatewayPart(spec: TypicalSpec): FoundGateway {
  if (found.has(spec)) return found.get(spec)!;
  const hit = findGateway(spec);
  found.set(spec, hit);
  return hit;
}

function findGateway(spec: TypicalSpec): FoundGateway {
  // The part number speaks first: "MC-GWE" is a GWE even when its key text says it runs in
  // "PIM400 mode" (South Amboy M1, Nov 9 audit). Key text is read with that mode phrase cut out.
  for (const read of [(p: PartSpec) => p.productId ?? "", (p: PartSpec) => `${words(p)} ${p.label}`.replace(MODE_WORDS, " ")]) {
    for (const part of spec.parts) {
      if (part.kind === "lock") continue;
      const known = GATEWAYS.find(([re]) => re.test(read(part)));
      if (known) return { part, product: known[1] };
    }
  }
  const part = spec.parts.find((p) => p.kind !== "lock" && GATEWAY_WORDS.test(`${p.label} ${words(p)}`));
  if (!part) return null;
  const model = part.productId?.replace(/^\S+\s+/, "").trim() || part.label;
  return { part, product: { model, name: part.productId?.trim() || part.label, type: "", line: null, locks: null, reachFt: null, source: "" } };
}

/** The gateway part itself in a wiring, or null. */
export function gatewayPartOf(spec: TypicalSpec | undefined): PartSpec | null {
  return spec ? gatewayPart(spec)?.part ?? null : null;
}

/** The gateway product a wiring draws, or null when it draws none. */
export function gatewayProductOf(spec: TypicalSpec | undefined): GatewayProduct | null {
  return spec ? gatewayPart(spec)?.product ?? null : null;
}

/**
 * A gateway that powers the next one on its chain: a Verkada WH32 gives 36 VDC, 550 mA on its RS-485 Output "when DC
 * input is present" (WH32 install guide, Technical Specifications), so a second WH32 on an AC12 reader port takes its
 * power down the chain, not from a supply of its own (job 171 gap 6). A PIM or GWE does not (Verkada: "Each hub must
 * be powered individually").
 */
export function hubChainsPower(spec: TypicalSpec | undefined): boolean {
  const part = gatewayPartOf(spec);
  return !!part && /\bWH32\b/i.test(`${part.productId ?? ""} ${part.keyText ?? ""} ${part.label}`);
}

/** A wiring that draws a gateway: an M4 or M10, or a C2 door with its PIM drawn in. */
export function hasGateway(spec: TypicalSpec | undefined): boolean {
  return !!spec && gatewayPart(spec) !== null;
}
/** Older name for `hasGateway`. */
export const hasPim = hasGateway;

/** A door whose lock talks by radio and runs no cable to the panel (C1). */
export function isWirelessDoor(door: Pick<JobDoor, "wiring">): boolean {
  const spec = door.wiring;
  return !!spec && spec.cables.length === 0 && spec.parts.some((p) => p.kind === "lock" && /wireless/i.test(`${p.label} ${p.keyText ?? ""}`));
}

/**
 * A wireless lock that stands alone, set up at the lock or in its own app with no gateway or panel (an owner's
 * ENGAGE BE467F in basic mode, Mt Vernon gap 2): its wiring's notes or the lock's words say so. Not a lock the
 * "No gateway" check asks a gateway for.
 */
export function isStandaloneLock(spec: TypicalSpec | undefined): boolean {
  if (!spec) return false;
  const lock = spec.parts.find((p) => p.kind === "lock");
  const text = [lock?.label ?? "", lock?.keyText ?? "", ...(spec.notes?.paragraphs ?? [])].join(" ");
  return /\bstands? ?-?alone\b|\bstandalone\b|\boffline\b|\bno gateway\b/i.test(text);
}

/** Which radio a wireless lock speaks: AD-400/AD-300 on a PIM, LE/NDE/Control on ENGAGE. Null: not known. */
export function lockLineOf(spec: TypicalSpec | undefined): LockLine | null {
  const lock = spec?.parts.find((p) => p.kind === "lock");
  if (!lock) return null;
  const text = `${lock.label} ${words(lock)}`;
  // Model words are capitals (LEB, NDEB, LEMS): "Lever" is not an LE.
  if ((/ENGAGE|Bluetooth/i.test(text) || /\b(LE|NDE)B?[A-Z]{0,3}\b/.test(text)) && !/\bAD-?\d00/i.test(text)) return "engage";
  if (/\bAD-?\d00|\bAD Series|900 MHz/i.test(text)) return "ad";
  if (/\bAL54\b|vLink/i.test(text)) return "vlink";
  return null;
}

/** A gateway's own wiring (M4, M10): a gateway and no lock. C2 draws its PIM with the lock, so it stays a door. */
export function isGatewaySpec(spec: TypicalSpec | undefined): boolean {
  return hasGateway(spec) && !spec!.parts.some((p) => p.kind === "lock");
}

/**
 * "Schlage GWE (Type M10)" for the gateway this lock line needs, for the "No gateway" check. On a job whose panels are
 * Verkada, Verkada's own hub for that radio (M18 for AD-400, M17 for LE and NDE): EDC buys ACCX-HUB-GWE and
 * ACCX-HUB-PIM on its Verkada lock jobs (South River ES calculator, blind test set 5 job 02: 24 GWE and 2 PIM hubs;
 * Norwood, hub job 113; Somers Point, hub job 148; Montgomery, hub job 81), the hubs Verkada sells to pair Schlage
 * locks with its AC12 and AC42. Avon (hub job 05) kept Schlage's own GWE and PIM400-485: an owner's call in
 * docs/research/rule-evidence-audit.md.
 */
export function gatewayForLine(line: LockLine | null, family?: PanelFamily | null): GatewayProduct | null {
  if (family === "verkada" && line === "ad") return VERKADA_PIM_GATEWAY;
  if (family === "verkada" && line === "engage") return VERKADA_GWE_GATEWAY;
  return line === "ad" ? PIM400_GATEWAY : line === "engage" ? GWE_GATEWAY : line === "vlink" ? WH32_GATEWAY : null;
}

/** "the PIM400-485" or "the gateway" for a door that lands a gateway, for messages. */
export function gatewayModel(door: Pick<JobDoor, "wiring">): string {
  return gatewayProductOf(door.wiring)?.model ?? "gateway";
}

/** Every gateway Device in the job, shaped as a door so it lands on a reader port like one. */
export function jobGateways(host: PanelHost): JobDoor[] {
  return host.devices.flatMap((lead): JobDoor[] => {
    const link = lead.typical;
    const typical = link?.kind === "ref" ? findTypical(host.typicals, link.typicalId) : undefined;
    if (!isGatewaySpec(typical?.wiring)) return [];
    return [{ id: lead.id, name: lead.name, floor: lead.buildingFloor, lead, members: [lead], typical, wiring: typical!.wiring, panelText: deviceField(lead, "panel").trim(), gateway: true }];
  });
}

/** How far apart two Devices are, in the first one's Sheet inches; on two Sheets cut from one floor plan too. */
function distance(a: Device, b: Device, sheets: readonly Sheet[]): number {
  const p = a.placement;
  const q = b.placement;
  if (p.kind !== "placed" || q.kind !== "placed") return Number.POSITIVE_INFINITY;
  if (p.sheetId === q.sheetId) return Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn);
  const mine = sheets.find((sheet) => sheet.id === p.sheetId);
  const perFt = mine ? paperInPerFt(mine) : null;
  const feet = perFt ? feetAcrossSheets(sheets, a, b) : null;
  return feet === null || !perFt ? Number.POSITIVE_INFINITY : feet * perFt;
}

/**
 * The gateway each wireless lock talks to: its Panel field naming a gateway, else the nearest on its plan
 * (its own Sheet, or the next Sheet cut from the same floor plan: South Amboy, Nov 9 audit), else one on its floor. An ENGAGE lock only pairs with a GWE and an AD lock only with a PIM: a lock on a
 * floor with both never talks to the other kind (Avon by the Sea, LE locks and AD-400s on one floor).
 */
export function pairLocks(locks: readonly JobDoor[], all: readonly JobDoor[], sheets: readonly Sheet[] = []): Map<string, JobDoor> {
  const out = new Map<string, JobDoor>();
  for (const lock of locks) {
    const line = lockLineOf(lock.wiring);
    const gateways = line ? all.filter((g) => { const other = gatewayProductOf(g.wiring)?.line ?? null; return other === null || other === line; }) : all;
    const far = new Map(gateways.map((g) => [g.id, distance(lock.lead, g.lead, sheets)]));
    // A lock pinned to its hub (`device set <lock> --hub GW-1-02`, its Panel field) pairs with that hub. Two schools
    // each have a GW-1-01: the one on the lock's own plan wins (blind test set 4 job 01, gap 5: EDC's door map names
    // each lock's PIM, and the pin used to land on the first school's GW-1-01).
    const typed = lock.panelText.trim().toLowerCase();
    const pinned = typed ? all.filter((g) => g.name.toLowerCase() === typed) : [];
    const named = pinned.length > 1 ? [...pinned].sort((a, b) => distance(lock.lead, a.lead, sheets) - distance(lock.lead, b.lead, sheets))[0] : pinned[0];
    const near = [...gateways].sort((a, b) => (far.get(a.id) === far.get(b.id) ? 0 : far.get(a.id)! - far.get(b.id)!)).find((g) => Number.isFinite(far.get(g.id)!));
    const gateway = named ?? near ?? gateways.find((g) => g.floor === lock.floor);
    if (gateway) out.set(lock.id, gateway);
  }
  return out;
}

/** The PIM's RS-485 and power pair on this family's reader port (Mercury TR-/TR+, AMAG TX-/TX+). */
const PORT_TERMINALS: Partial<Record<PanelFamily, Readonly<Record<string, string>>>> = {
  mercury: { A: "D0/DAT/TR-", B: "D1/CLK/TR+", "+": "VO", "-": "GND" },
  ipro: { A: "D0/DAT/TR-", B: "D1/CLK/TR+", "+": "VO", "-": "GND" },
  amag: { A: "TX-", B: "TX+", "+": "12V", "-": "0V" },
};

/** The gateway's cable landed on this family's reader port words; Verkada keeps A, B, +, -. */
export function gatewayOnFamily(door: JobDoor, family: PanelFamily): JobDoor {
  const map = PORT_TERMINALS[family];
  if (!map || !door.wiring) return door;
  const cables = door.wiring.cables.map((c): CableSpec => (c.homeTerminals ? { ...c, homeTerminals: Object.fromEntries(Object.entries(c.homeTerminals).map(([color, at]) => [color, map[at] ?? at])) } : c));
  return { ...door, wiring: { ...door.wiring, cables } };
}
