import type { Device } from "./device.ts";

/**
 * Two Devices dropped on one spot used to draw one glyph over the other, so
 * the plan showed one symbol and two bubbles. Here a stack is drawn side by
 * side, centered on the spot, the way a drafter sets a camera pair or a
 * reader beside its REX: every symbol shows. Only the drawing moves. The
 * Device keeps its own point for cable lengths, routes and the Schedules.
 * The desk and the PDF share it, so both show the same row.
 */

type Placed = Device & { placement: Extract<Device["placement"], { kind: "placed" }> };

/** Two glyph centers closer than this share of the smaller glyph are one spot. */
const SAME_SPOT_SHARE = 0.5;
/** Paper inches between two fanned glyphs. */
export const FAN_GAP_IN = 0.02;

export type FanShift = { readonly dxIn: number; readonly dyIn: number };

function isPlaced(device: Device): device is Placed {
  return device.placement.kind === "placed";
}

/** Whether two placed Devices sit on one spot: their glyphs mostly cover each other. */
export function sameSpot(a: Placed, b: Placed): boolean {
  const pa = a.placement;
  const pb = b.placement;
  const reach = SAME_SPOT_SHARE * Math.min(pa.widthIn, pa.heightIn, pb.widthIn, pb.heightIn);
  return Math.abs(pa.xIn - pb.xIn) <= reach && Math.abs(pa.yIn - pb.yIn) <= reach;
}

/** The stacks on one Sheet: groups of two or more Devices on one spot, in Device order. */
export function stacksOn(devices: readonly Device[], sheetId: string): Placed[][] {
  const here = devices.filter((device): device is Placed => isPlaced(device) && device.placement.sheetId === sheetId);
  if (here.length < 2) return [];
  // Bucket by a grid as wide as the reach, so 500 Devices are not 250,000 pairs.
  const cell = Math.max(0.01, SAME_SPOT_SHARE * Math.min(...here.map((d) => Math.min(d.placement.widthIn, d.placement.heightIn))));
  const key = (x: number, y: number): string => `${x},${y}`;
  const grid = new Map<string, number[]>();
  here.forEach((device, index) => {
    const k = key(Math.floor(device.placement.xIn / cell), Math.floor(device.placement.yIn / cell));
    grid.set(k, [...(grid.get(k) ?? []), index]);
  });
  const parent = here.map((_, index) => index);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i]!)));
  here.forEach((device, index) => {
    const gx = Math.floor(device.placement.xIn / cell);
    const gy = Math.floor(device.placement.yIn / cell);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (const other of grid.get(key(gx + dx, gy + dy)) ?? []) {
          if (other > index && sameSpot(device, here[other]!)) parent[root(other)] = root(index);
        }
      }
    }
  });
  const groups = new Map<number, Placed[]>();
  here.forEach((device, index) => groups.set(root(index), [...(groups.get(root(index)) ?? []), device]));
  return [...groups.values()].filter((group) => group.length > 1);
}

/**
 * How far each stacked Device's glyph is drawn from its own point, by id:
 * the stack in a row, in Device order, centered on the stack's middle.
 * A Device on its own spot is not in the map.
 */
export function fanShifts(devices: readonly Device[], sheetId: string): ReadonlyMap<string, FanShift> {
  const shifts = new Map<string, FanShift>();
  for (const stack of stacksOn(devices, sheetId)) {
    const cx = stack.reduce((sum, d) => sum + d.placement.xIn, 0) / stack.length;
    const cy = stack.reduce((sum, d) => sum + d.placement.yIn, 0) / stack.length;
    const total = stack.reduce((sum, d) => sum + d.placement.widthIn, 0) + FAN_GAP_IN * (stack.length - 1);
    let left = cx - total / 2;
    for (const device of stack) {
      const p = device.placement;
      shifts.set(device.id, { dxIn: left + p.widthIn / 2 - p.xIn, dyIn: cy - p.yIn });
      left += p.widthIn + FAN_GAP_IN;
    }
  }
  return shifts;
}

/**
 * The Device as it is drawn: its glyph moved by its fan shift, if it has one, and off its real spot by
 * `symbolAt`, if he moved it. `spotAt` on what comes back is the way from the drawn symbol to the real spot,
 * for the dot and the leader. Everything that draws or frames a symbol takes its Devices through here.
 */
export function drawnAt<T extends Device>(device: T, shifts: ReadonlyMap<string, FanShift>): T {
  const shift = shifts.get(device.id);
  const off = device.symbolAt;
  if ((!shift && !off) || device.placement.kind !== "placed") return device;
  const dx = (shift?.dxIn ?? 0) + (off?.dxIn ?? 0);
  const dy = (shift?.dyIn ?? 0) + (off?.dyIn ?? 0);
  return { ...device, placement: { ...device.placement, xIn: device.placement.xIn + dx, yIn: device.placement.yIn + dy }, ...(off && !off.noMark ? { spotAt: { dxIn: -off.dxIn, dyIn: -off.dyIn } } : {}) };
}
