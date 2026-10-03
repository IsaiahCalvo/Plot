import { deviceField, type Device } from "../device.ts";
import type { CableSpec, TypicalSpec } from "../typical-gen/types.ts";
import { findTypical } from "../typicals.ts";
import type { PanelFamily } from "./catalog.ts";
import type { JobDoor, PanelHost } from "./doors.ts";

/**
 * Wireless lock doors and their gateways (ruling 2026-10-03, decisions audit
 * 3 C1). A battery wireless lock (C1, Schlage AD-400) runs no cable, so it
 * takes no door port: it lands by radio on its gateway, a Schlage PIM400-485
 * (M4). The gateway takes one RS-485 reader port on the panel, and each lock
 * on it is a door address on that panel.
 *
 * Sources:
 * - Schlage PIM400-485 data sheet 104447: up to 16 locks per PIM.
 * - Mercury LP1502 data sheet (Schneider iportal, LP1502-FINAL 7/9/18): up to 8
 *   PIMs multi-dropped on one RS-485 port, 16 locks each, 64 wireless locks a
 *   controller; the LP1502 manages up to 64 doors.
 * - Verkada, "Schlage AD Series Wireless Lock Setup" (help.verkada.com): the
 *   AC12 (Reader 1), AC41 (AUX cassette) and AC42 (Door 1) take PIMs, up to 4
 *   a controller; "The AC62 does not support Wireless locks."
 */

/** Locks one PIM400-485 serves (Schlage 104447). */
export const LOCKS_PER_GATEWAY = 16;
/** Door addresses one Mercury LP1502 manages, wired and wireless together. */
export const MERCURY_ADDRESSES = 64;
/** PIMs on one Verkada controller (Verkada's AD Series setup page). */
export const VERKADA_GATEWAYS = 4;
/** Verkada controllers that take a PIM400-485. */
export const VERKADA_WIRELESS = /^AC(12|41|42)$/;

/**
 * Verkada controllers that take no PIM400-485, the only ones the check warns on
 * (ruling 2026-10-03, audit 3 rulings): the AC62 and the AC43. Every other
 * Verkada board (AC12, AC41, AC42) takes it with no message.
 */
export const VERKADA_NO_WIRELESS = /^AC(62|43)$/;

const PIM = /PIM400/i;

/** A wiring that draws a PIM400-485: an M4 gateway, or a C2 door with its PIM drawn in. */
export function hasPim(spec: TypicalSpec | undefined): boolean {
  return !!spec && spec.parts.some((p) => PIM.test(`${p.productId ?? ""} ${p.keyText ?? ""}`));
}

/** A door whose lock talks by radio and runs no cable to the panel (C1). */
export function isWirelessDoor(door: Pick<JobDoor, "wiring">): boolean {
  const spec = door.wiring;
  return !!spec && spec.cables.length === 0 && spec.parts.some((p) => p.kind === "lock" && /wireless/i.test(`${p.label} ${p.keyText ?? ""}`));
}

/** A gateway's own wiring (M4): a PIM400 and no lock. C2 draws its PIM with the lock, so it stays a door. */
export function isGatewaySpec(spec: TypicalSpec | undefined): boolean {
  return !!spec && spec.parts.some((p) => PIM.test(`${p.productId ?? ""} ${p.keyText ?? ""}`)) && !spec.parts.some((p) => p.kind === "lock");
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

function distance(a: Device, b: Device): number {
  const p = a.placement;
  const q = b.placement;
  if (p.kind !== "placed" || q.kind !== "placed" || p.sheetId !== q.sheetId) return Number.POSITIVE_INFINITY;
  return Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn);
}

/** The gateway each wireless lock talks to: its Panel field naming a gateway, else the nearest on its plan, else one on its floor. */
export function pairLocks(locks: readonly JobDoor[], gateways: readonly JobDoor[]): Map<string, JobDoor> {
  const out = new Map<string, JobDoor>();
  for (const lock of locks) {
    const named = gateways.find((g) => g.name.toLowerCase() === lock.panelText.toLowerCase());
    const near = [...gateways].sort((a, b) => distance(lock.lead, a.lead) - distance(lock.lead, b.lead)).find((g) => Number.isFinite(distance(lock.lead, g.lead)));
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
