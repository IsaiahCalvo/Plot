import { TEXT, textWidth, type Box } from "./geometry.ts";
import { partById } from "./parts.ts";
import type { CableSpec, PartSpec, TermRef, TypicalSpec } from "./types.ts";

/**
 * Where everything in a wiring diagram goes, before any line is drawn.
 * Schneider's shape: home runs come down from the top into a dashed junction
 * box, pass-through parts sit under it, and devices line up along the bottom
 * with their terminals on top. Columns are ordered so that fans never cross.
 */

export const PIN_PITCH = 0.1;
export const MIN_COLUMN_GAP = 0.3;
const DEVICE_GAP = 0.22;
const BOX_PAD = 0.07;

export interface DeviceSlot {
  part: PartSpec;
  box: Box;
  /** Terminal name → pin x (paper inches). */
  pins: Map<string, number>;
}

export interface WiringPlan {
  devices: DeviceSlot[];
  /** Pass-through strips (power transfer hinges), under the junction box. */
  strips: DeviceSlot[];
  /** Parts inside the junction box (telecom outlets). */
  inside: DeviceSlot[];
  /** Cable id → column x. */
  columns: Map<string, number>;
  /** Strip id → cable id + conductor index → pin name on the strip. */
  stripPins: Map<string, Map<string, string>>;
  width: number;
}

/** Terminal box height needed for sideways terminal names. */
export function terminalTextDepth(part: PartSpec): number {
  const names = part.terminals.filter((t) => !t.lead).map((t) => terminalLabel(t.text ?? t.name, t.pin));
  return names.length ? Math.max(...names.map((s) => textWidth(s, TEXT.body))) + 0.1 : 0;
}

export function terminalLabel(name: string, pin?: string): string {
  return pin ? `${name}: ${pin}` : name;
}

/**
 * Pin offsets from the first pin. Pins of one internal picture sit together;
 * a coil gets double pitch so the winding reads; groups get a gap between them.
 */
export function pinOffsets(part: PartSpec, pitch = PIN_PITCH): number[] {
  const group = (name: string) => part.internals?.findIndex((i) => i.terminals.includes(name)) ?? -1;
  const coil = (name: string) => part.internals?.some((i) => i.kind === "coil" && i.terminals.includes(name)) ?? false;
  const out: number[] = [];
  let x = 0;
  part.terminals.forEach((t, i) => {
    if (i > 0) {
      const prev = part.terminals[i - 1]!.name;
      const split = group(prev) !== group(t.name) && group(t.name) >= 0 && group(prev) >= 0;
      x += coil(t.name) && coil(prev) ? 2 * pitch : split ? 2 * pitch : pitch;
      // Contacts sharing a common terminal are one group for spacing.
      if (split && part.internals![group(t.name)]!.terminals.some((n) => part.internals![group(prev)]!.terminals.includes(n))) x -= pitch;
    }
    out.push(x);
  });
  return out;
}

function deviceWidth(part: PartSpec, pitch = PIN_PITCH): number {
  const offs = pinOffsets(part, pitch);
  const span = offs.length ? offs[offs.length - 1]! : 0;
  const name = textWidth(part.label, TEXT.name) * 0.7;
  const jack = part.internals?.some((i) => i.kind === "jack") || part.terminals.length === 0;
  return Math.max(span + PIN_PITCH + 2 * BOX_PAD, name, jack ? 0.62 : 0.45);
}

/** Every terminal a cable lands on, in conductor order. */
export function landings(c: CableSpec): TermRef[] {
  return c.conductors.flatMap((k) => k.to);
}

/** The end devices: parts that terminate conductors, plugs or jumpers, in cable order. */
export function endDevices(spec: TypicalSpec): PartSpec[] {
  const seen: string[] = [];
  const add = (id: string) => {
    const p = partById(spec, id);
    if (p.role === "passThrough" || p.role === "enclosure" || p.role === "inEnclosure") return;
    if (!seen.includes(id)) seen.push(id);
  };
  for (const c of spec.cables) {
    for (const t of landings(c)) add(t.part);
    if (c.plugTo) add(c.plugTo);
  }
  for (const j of spec.jumpers ?? []) { add(j.a.part); add(j.b.part); }
  return seen.map((id) => partById(spec, id));
}

/** Parts with a resistor across two terminals get wider pins so the resistor fits. */
function pitchFor(spec: TypicalSpec, part: PartSpec): number {
  const across = spec.cables.some((c) => c.conductors.some((k) => k.resistor?.mode === "parallel" && k.to.some((t) => t.part === part.id)));
  return across ? PIN_PITCH * 2.6 : PIN_PITCH;
}

function placeRow(spec: TypicalSpec, parts: PartSpec[], x0: number): DeviceSlot[] {
  let x = x0;
  return parts.map((part) => {
    const pitch = pitchFor(spec, part);
    const w = deviceWidth(part, pitch);
    const pins = new Map<string, number>();
    const offs = pinOffsets(part, pitch);
    const span = offs.length ? offs[offs.length - 1]! : 0;
    const start = x + w / 2 - span / 2;
    part.terminals.forEach((t, i) => pins.set(t.name, start + offs[i]!));
    const slot = { part, box: { x, y: 0, w, h: 0 }, pins };
    x += w + DEVICE_GAP;
    return slot;
  });
}

/** Spread sorted columns so neighbours sit at least `gap` apart, staying near their wish. */
export function spreadColumns(wish: { id: string; x: number }[], gap = MIN_COLUMN_GAP): Map<string, number> {
  const sorted = [...wish].sort((a, b) => a.x - b.x);
  const xs = sorted.map((w) => w.x);
  for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i]!, xs[i - 1]! + gap);
  const drift = xs.reduce((s, x, i) => s + (x - sorted[i]!.x), 0) / Math.max(xs.length, 1);
  const out = new Map<string, number>();
  sorted.forEach((w, i) => out.set(w.id, xs[i]! - drift / 2));
  return out;
}

export function planWiring(spec: TypicalSpec, left = 0.35): WiringPlan {
  const devices = placeRow(spec, endDevices(spec), left);
  const pinX = (t: TermRef) => devices.find((d) => d.part.id === t.part)?.pins.get(t.terminal);
  const plugX = (id?: string) => {
    const d = devices.find((s) => s.part.id === id);
    return d ? d.box.x + d.box.w / 2 : undefined;
  };
  const wish: { id: string; x: number }[] = [];
  const insideParts = spec.parts.filter((p) => p.role === "inEnclosure");
  const inside: DeviceSlot[] = [];
  const chained = (c: CableSpec) => !!c.from && insideParts.some((p) => p.id === c.from);
  for (const c of spec.cables) {
    if (chained(c)) continue;
    const xs = landings(c).map(pinX).filter((x): x is number => x !== undefined);
    const plug = plugX(c.plugTo) ?? plugX(spec.cables.find((d) => d.from === c.plugTo)?.plugTo);
    if (plug !== undefined) xs.push(plug);
    if (xs.length) wish.push({ id: c.id, x: xs.reduce((a, b) => a + b, 0) / xs.length });
  }
  const columns = spreadColumns(wish);
  // A patch cord out of an outlet runs straight on in the outlet's column.
  for (const c of spec.cables.filter(chained)) {
    const feed = spec.cables.find((f) => f.plugTo === c.from);
    const x = feed && columns.get(feed.id);
    if (x !== undefined) columns.set(c.id, x);
  }
  for (const p of insideParts) {
    const feed = spec.cables.find((c) => c.plugTo === p.id);
    const cx = (feed && columns.get(feed.id)) ?? left + 0.5;
    const w = Math.max(0.8, deviceWidth(p));
    inside.push({ part: p, box: { x: cx - w / 2, y: 0, w, h: 1.0 }, pins: new Map() });
  }
  const { strips, stripPins } = planStrips(spec, columns, pinX);
  const all = [...devices, ...strips, ...inside].map((d) => d.box.x + d.box.w);
  const width = Math.max(...all, ...columns.values()) + 0.3;
  return { devices, strips, inside, columns, stripPins, width };
}

/** Pass-through strips: pins handed out left to right in column order. */
function planStrips(spec: TypicalSpec, columns: Map<string, number>, pinX: (t: TermRef) => number | undefined) {
  const strips: DeviceSlot[] = [];
  const stripPins = new Map<string, Map<string, string>>();
  for (const part of spec.parts.filter((p) => p.role === "passThrough")) {
    const through = spec.cables.filter((c) => c.via?.includes(part.id)).sort((a, b) => columns.get(a.id)! - columns.get(b.id)!);
    const assign = new Map<string, string>();
    let k = 0;
    for (const c of through) {
      for (const i of conductorOrder(c, pinX)) assign.set(`${c.id}#${i}`, part.terminals[k++]?.name ?? `P${k}`);
    }
    const n = Math.max(part.terminals.length, k);
    const w = (n - 1) * PIN_PITCH + 2 * BOX_PAD;
    const used = through.map((c) => columns.get(c.id)!);
    const centre = used.length ? (Math.min(...used) + Math.max(...used)) / 2 : 1;
    const x = centre - ((k - 1) * PIN_PITCH) / 2 - BOX_PAD;
    const pins = new Map<string, number>();
    part.terminals.forEach((t, i) => pins.set(t.name, x + BOX_PAD + i * PIN_PITCH));
    strips.push({ part, box: { x, y: 0, w, h: 0.28 }, pins });
    stripPins.set(part.id, assign);
  }
  return { strips, stripPins };
}

/** Conductor indices sorted left to right by where they land, so a fan never crosses itself. */
export function conductorOrder(c: CableSpec, pinX: (t: TermRef) => number | undefined): number[] {
  const at = (i: number) => {
    const xs = c.conductors[i]!.to.map(pinX).filter((x): x is number => x !== undefined);
    return xs.length ? Math.min(...xs) : i;
  };
  return c.conductors.map((_, i) => i).sort((a, b) => at(a) - at(b));
}

/** Tick label side: right when a neighbour column sits close on the left (Schneider's L4 / L2 pair). */
export function tickSide(columns: Map<string, number>, id: string): -1 | 1 {
  const x = columns.get(id)!;
  const close = [...columns.entries()].some(([other, ox]) => other !== id && ox < x && x - ox < 0.45);
  return close ? 1 : -1;
}
