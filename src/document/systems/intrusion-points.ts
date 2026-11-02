import { deviceField, findBlock, type Device } from "../device.ts";
import { seriesPrefix, typicalCodeOf, typicalOfDevice, type SystemHost } from "./host.ts";

/**
 * What each Device is in a Verkada wired intrusion alarm (Davion, 2026-11-02),
 * and where it lands: the zone or RS-485 port the Intrusion Zone Schedule,
 * the wall layout and the checks all read. Facts and pages:
 * docs/reference/products/verkada-alarms.md.
 * - BP52 panel: 32 zones, 4 RS-485 ports (install guide pp. 15-16).
 * - BE32 expander: 8 zones, rides RS-485, at most 4 on one chain (datasheet p. 3).
 * - Contacts and motions take a zone; keypads, strobes and expanders take a port.
 * Plot lands a zone on the nearest board on the same Sheet with a zone free,
 * an expander before the panel (Types I4 and I6 land on an expander), then
 * any board on the floor, then any. A typed Panel ("BE-1-02") picks the board.
 */
export type IntrusionRole = "bp" | "be" | "kp" | "ms" | "ss" | "dpc" | "wh";

const BY_PREFIX: Readonly<Record<string, IntrusionRole>> = { BP: "bp", BE: "be", KP: "kp", MS: "ms", SS: "ss", DPC: "dpc", WH: "wh" };
const BY_CODE: Readonly<Record<string, IntrusionRole>> = { I1: "bp", I2: "be", I3: "kp", I4: "ms", I5: "ss", I6: "dpc" };

export const INTRUSION_ROLE_WORDS: Readonly<Record<IntrusionRole, string>> = {
  bp: "Alarm Panel (BP52)", be: "Alarm Expander (BE32)", kp: "Keypad (BK22)", ms: "Motion Sensor (BR11)",
  ss: "Siren Strobe (BZ32)", dpc: "Door Contact (GRI 4460A)", wh: "Wireless Hub (WH52)",
};

/** Zones each board has: BP52 32, BE32 8. */
export const ZONES_ON: Readonly<Record<"bp" | "be", number>> = { bp: 32, be: 8 };
/** Expanders on one RS-485 chain (BE32 datasheet p. 3). */
export const EXPANDERS_PER_CHAIN = 4;

export function intrusionRole(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): IntrusionRole | null {
  const category = findBlock(host.stencil, device.blockId)?.categoryId ?? "";
  if (category === "intrusion" || category === "intrusion-ip") {
    const role = BY_PREFIX[seriesPrefix(host, device).toUpperCase()];
    if (role) return role;
  }
  if (typicalOfDevice(host, device)?.kind !== "alarm") return null;
  return BY_CODE[typicalCodeOf(host, device)] ?? null;
}

export type IntrusionPoint = {
  readonly device: Device;
  readonly role: IntrusionRole;
  /** The system zone number (panel zones 1-32, then each expander's 8 in tag order); 0 for a port or the panel. */
  readonly zone: number;
  /** The board it lands on, by tag; "" for a panel. */
  readonly board: string;
  /** The input on that board: "Z3", "RS-485 2"; "" for a panel. */
  readonly input: string;
  /** True when Plot picked the board (no typed Panel). */
  readonly auto: boolean;
};

const byTag = (a: Device, b: Device) => a.name.localeCompare(b.name, undefined, { numeric: true });
const byFloorTag = (a: Device, b: Device) => a.buildingFloor - b.buildingFloor || byTag(a, b);

type Board = { device: Device; role: "bp" | "be"; first: number; used: number };

/** Every intrusion Device with its zone or port, panels first, then expanders, then the field in floor and tag order. */
export function intrusionPoints(host: Pick<SystemHost, "stencil" | "typicals" | "devices">): IntrusionPoint[] {
  const all = host.devices.flatMap((device) => {
    const role = intrusionRole(host, device);
    return role ? [{ device, role }] : [];
  });
  const panels = all.filter((x) => x.role === "bp").map((x) => x.device).sort(byTag);
  const expanders = all.filter((x) => x.role === "be").map((x) => x.device).sort(byTag);
  const panel = panels[0];
  const out: IntrusionPoint[] = panels.map((device) => ({ device, role: "bp", zone: 0, board: "", input: "", auto: false }));
  // Expanders chain on RS-485 1, four to a chain, then RS-485 3 (Type I1 draws the first chain on port 1).
  const boards: Board[] = [];
  expanders.forEach((device, n) => {
    boards.push({ device, role: "be", first: ZONES_ON.bp + n * ZONES_ON.be + 1, used: 0 });
    const port = n < EXPANDERS_PER_CHAIN ? 1 : 3;
    out.push({ device, role: "be", zone: 0, board: typedBoard(device, panels) ?? panel?.name ?? "", input: `RS-485 ${port}`, auto: !typedBoard(device, panels) });
  });
  if (panel) boards.push({ device: panel, role: "bp", first: 1, used: 0 });
  const field = all.filter((x) => x.role !== "bp" && x.role !== "be").sort((a, b) => byFloorTag(a.device, b.device));
  let bus = 0;
  for (const { device, role } of field) {
    if (role === "wh") {
      out.push({ device, role, zone: 0, board: "", input: "Network", auto: false });
      continue;
    }
    if (role === "kp" || role === "ss") {
      // Keypads and strobes share RS-485 2 and 4 (Types I3 and I5 draw port 2).
      const typed = typedBoard(device, panels);
      out.push({ device, role, zone: 0, board: typed ?? panel?.name ?? "", input: `RS-485 ${bus++ % 2 === 0 ? 2 : 4}`, auto: !typed });
      continue;
    }
    const typed = deviceField(device, "panel").trim().toUpperCase();
    const pick = boards.find((b) => typed && typed.startsWith(b.device.name.toUpperCase()) && b.used < ZONES_ON[b.role])
      ?? nearest(boards.filter((b) => b.used < ZONES_ON[b.role]), device)
      ?? boards.find((b) => b.used < ZONES_ON[b.role] && b.device.buildingFloor === device.buildingFloor)
      ?? boards.find((b) => b.used < ZONES_ON[b.role]);
    if (!pick) {
      out.push({ device, role, zone: 0, board: "", input: "", auto: true });
      continue;
    }
    pick.used += 1;
    out.push({ device, role, zone: pick.first + pick.used - 1, board: pick.device.name, input: `Z${pick.used}`, auto: !typed });
  }
  return out;
}

/** The free board closest to the Device on its own Sheet (an expander wins a tie with the panel beside it). */
function nearest(free: readonly Board[], device: Device): Board | undefined {
  const at = device.placement;
  if (at.kind !== "placed") return undefined;
  let best: Board | undefined;
  let far = Infinity;
  for (const b of free) {
    const p = b.device.placement;
    if (p.kind !== "placed" || p.sheetId !== at.sheetId) continue;
    const d = Math.hypot(p.xIn - at.xIn, p.yIn - at.yIn);
    if (d < far - 0.01) { best = b; far = d; }
  }
  return best;
}

/** A typed Panel that names one of the job's alarm panels. */
function typedBoard(device: Device, panels: readonly Device[]): string | null {
  const typed = deviceField(device, "panel").trim().toUpperCase();
  return panels.find((p) => typed && typed.startsWith(p.name.toUpperCase()))?.name ?? null;
}
