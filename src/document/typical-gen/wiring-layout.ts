import { TEXT, pt, textWidth, wrap, type Box } from "./geometry.ts";
import { partById } from "./parts.ts";
import { SE } from "./se011.ts";
import type { CableSpec, PartSpec, TermRef, Terminal, TypicalSpec } from "./types.ts";
import { isPortPanel, portPanelLayout } from "./port-panel.ts";

/**
 * Where everything in a wiring diagram goes, before any line is drawn.
 * Schneider's shape: home runs come down from the top into a dashed junction
 * box, pass-through parts sit under it, and devices line up along the bottom
 * with their terminals on top. Columns are ordered so that fans never cross.
 * Pitches and paddings are SE-011's (see se011.ts).
 */

export const PIN_PITCH = SE.pitch;
export const MIN_COLUMN_GAP = 0.3;
/** SE-011 device gaps: 19.14 pt next to a screw-terminal box, 31.72 pt between two pigtail devices (room for both lead colours). */
const DEVICE_GAP = pt(19.14);
const LEAD_GAP = pt(31.72);
/** Room for an RJ45 jack beside a terminal strip: a jack-only box is 45 pt wide. */
const JACK_ROOM = pt(45);

export interface DeviceSlot {
  part: PartSpec;
  /** Terminals drawn: the ones the typical uses, or all when the part asks. */
  terminals: Terminal[];
  box: Box;
  /** Terminal name → pin x (paper inches). */
  pins: Map<string, number>;
  /**
   * Terminals a conductor, jumper or resistor lands on, set only when the part
   * shows every terminal: the unused ones get no wire stub, as SE-011 draws them.
   */
  wired?: Set<string>;
  /** Where a cable plugs into the box's RJ45 when the box also has screw terminals. */
  jackX?: number;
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

const WORDS = { font: "arial" } as const;

/** Terminal box depth needed for sideways terminal names (SE-011 sets them in Arial). */
export function terminalTextDepth(terminals: Terminal[], blocks = false): number {
  const names = terminals.filter((t) => !t.lead).map((t) => terminalLabel(t.text ?? t.name, t.pin));
  const font = blocks ? ({ font: "calibri" } as const) : WORDS;
  return names.length ? Math.max(...names.map((s) => textWidth(s, TEXT.body, font))) + (blocks ? SE.blockTextTop : SE.termTextTop) : 0;
}

export function terminalLabel(name: string, pin?: string): string {
  return pin ? `${name}: ${pin}` : name;
}

/** Every terminal a cable lands on, in conductor order. Spare conductors land nowhere. */
export function landings(c: CableSpec): TermRef[] {
  return c.conductors.flatMap((k) => k.to);
}

/** Terminals of `part` that the typical wires: conductors, jumpers, resistor ends. */
export function usedTerminals(spec: TypicalSpec, part: PartSpec): Set<string> {
  const used = new Set<string>();
  for (const c of spec.cables) {
    for (const k of c.conductors) {
      for (const t of k.to) if (t.part === part.id) used.add(t.terminal);
      if (k.resistor?.across && k.to[0]?.part === part.id) used.add(k.resistor.across);
    }
  }
  for (const j of spec.jumpers ?? []) for (const t of [j.a, j.b]) if (t.part === part.id) used.add(t.terminal);
  return used;
}

/**
 * Readers and intercoms show their whole printed terminal block in maker
 * order, used or not, as SE-011 G1 draws its card reader (SEC-L07, page 87);
 * other parts when they ask (`showAllTerminals`).
 */
export function showsAll(part: PartSpec): boolean {
  if (part.showAllTerminals !== undefined) return part.showAllTerminals;
  return (part.kind === "cardReader" || part.kind === "intercom") && part.terminals.some((t) => !t.lead && !t.jack);
}

/**
 * The terminals a device box shows. Screw terminals the typical does not use
 * are left off; pigtails stay (the lead is there whether or not it is used,
 * as SE-011 shows the spare white contact lead).
 */
export function shownTerminals(spec: TypicalSpec, part: PartSpec): Terminal[] {
  if (showsAll(part)) return part.showAllTerminals ? part.terminals : part.terminals.filter((t) => !t.jack);
  const used = usedTerminals(spec, part);
  return part.terminals.filter((t) => t.lead || used.has(t.name));
}

/**
 * Pin offsets from the first pin. Pins of one internal picture sit together;
 * a coil gets double pitch so the winding reads; groups get a gap between them.
 */
export function pinOffsets(part: PartSpec, terminals: Terminal[] = part.terminals, pitch = PIN_PITCH): number[] {
  const group = (name: string) => part.internals?.findIndex((i) => i.terminals.includes(name)) ?? -1;
  const coil = (name: string) => part.internals?.some((i) => i.kind === "coil" && i.terminals.includes(name)) ?? false;
  const out: number[] = [];
  let x = 0;
  terminals.forEach((t, i) => {
    if (i > 0) {
      const prev = terminals[i - 1]!.name;
      const split = group(prev) !== group(t.name) && group(t.name) >= 0 && group(prev) >= 0;
      x += coil(t.name) && coil(prev) ? 2 * pitch : split ? 2 * pitch : pitch;
      // Contacts sharing a common terminal are one group for spacing.
      if (split && part.internals![group(t.name)]!.terminals.some((n) => part.internals![group(prev)]!.terminals.includes(n))) x -= pitch;
      // A new printed terminal block starts two pitches on (SE-011 SEC-L07).
      if (t.blockStart && !split) x += pitch;
      // Two contact sets with no picture (a TD63's Relay 1 and Relay 2) sit a pitch apart, as the datasheet groups them.
      else if (!split && contactGroupChange(part, terminals[i - 1]!, t)) x += pitch;
    }
    out.push(x);
  });
  return out;
}

/** True between two printed contact sets of a reader or intercom that no picture groups (Relay 1 NO, then Relay 2 NC). */
export function contactGroupChange(part: PartSpec, prev: Terminal, t: Terminal): boolean {
  // Readers and intercoms only (their blocks print bare NC COM NO); a sensor's relays keep SE-011's spacing.
  if (part.kind !== "intercom" && part.kind !== "cardReader") return false;
  const pictured = (name: string) => !!part.internals?.some((i) => i.terminals.includes(name));
  if (pictured(prev.name) || pictured(t.name)) return false;
  return !!prev.contact && !!t.contact && prev.contact !== t.contact;
}

const isJack = (part: PartSpec) => !!part.internals?.some((i) => i.kind === "jack") || part.terminals.length === 0;

/** Side padding: 6.75 pt for pigtail devices, 4.5 pt for screw terminals (SE-011). */
function padOf(terminals: Terminal[]): number {
  return terminals.some((t) => !t.lead) ? SE.padScrew : SE.padLead;
}

function deviceWidth(part: PartSpec, terminals: Terminal[], pitch = PIN_PITCH): number {
  if (isJack(part)) return pt(45);
  const offs = pinOffsets(part, terminals, pitch);
  const span = offs.length ? offs[offs.length - 1]! : 0;
  return Math.max(span + 2 * padOf(terminals), pt(27));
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
  const rank = (id: string) => {
    const i = spec.deviceOrder?.indexOf(id) ?? -1;
    return i < 0 ? Infinity : i;
  };
  return seen
    .map((id, i) => ({ id, i }))
    .sort((a, b) => rank(a.id) - rank(b.id) || a.i - b.i)
    .map(({ id }) => partById(spec, id));
}

/** Parts with a resistor across two terminals get wider pins so the resistor fits. */
function pitchFor(spec: TypicalSpec, part: PartSpec): number {
  const across = spec.cables.some((c) => c.conductors.some((k) => k.resistor?.mode === "parallel" && k.to.some((t) => t.part === part.id)));
  return across ? PIN_PITCH * 2.6 : PIN_PITCH;
}

/**
 * A hand-measured box layout is used only when every terminal it shows sits
 * inside the box, a terminal circle clear of each edge, and no two shown
 * terminals share a spot (Verkada TD63 run: unused pins set to 0 put GND on
 * the box border). Otherwise the generator places the pins.
 */
export function fitsBox(part: PartSpec, shown: Terminal[], layout: { w: number; pins: number[] }): boolean {
  const xs = shown.filter((t) => !t.jack).map((t) => layout.pins[part.terminals.indexOf(t)]);
  if (xs.some((x) => x === undefined || !Number.isFinite(x))) return false;
  const r = 2.25; // SE-011's terminal circle radius, points
  const sorted = (xs as number[]).sort((a, b) => a - b);
  if (sorted.length && (sorted[0]! < r || sorted[sorted.length - 1]! > layout.w - r)) return false;
  return sorted.every((x, i) => i === 0 || x - sorted[i - 1]! >= 2 * r);
}

function placeRow(spec: TypicalSpec, parts: PartSpec[], x0: number): DeviceSlot[] {
  let x = x0;
  const leads = (p: PartSpec) => p.terminals.length > 0 && p.terminals.every((t) => t.lead);
  const gaps = spec.layout?.deviceGaps;
  return parts.map((part, i) => {
    const prev = parts[i - 1];
    if (prev) x += gaps?.[i - 1] !== undefined ? pt(gaps[i - 1]!) : leads(prev) && leads(part) ? LEAD_GAP : DEVICE_GAP;
    const pitch = pitchFor(spec, part);
    // A jack device that prints its ports (port-panel.ts): every jack and screw, at its own spacing.
    const panel = isPortPanel(part) ? portPanelLayout(part) : undefined;
    const terminals = panel ? part.terminals : shownTerminals(spec, part);
    // A measured box holds only the terminals it was measured with; a grown part falls back to the generator's pitch.
    const fixed = part.boxLayout && part.boxLayout.pins.length >= part.terminals.length && fitsBox(part, terminals, part.boxLayout) ? part.boxLayout : undefined;
    const pinW = panel ? panel.w : fixed ? pt(fixed.w) : deviceWidth(part, terminals, pitch);
    // A screw-terminal box with an RJ45 as well (Verkada TD63): the jack gets its own room on the right, clear of the pins.
    const jackT = part.terminals.find((t) => t.jack);
    const jackRoom = jackT && !panel && !isJack(part) && terminals.length && !fixed ? JACK_ROOM : 0;
    const w = pinW + jackRoom;
    const pins = new Map<string, number>();
    const offs = pinOffsets(part, terminals, pitch);
    const span = offs.length ? offs[offs.length - 1]! : 0;
    const start = x + pinW / 2 - span / 2;
    // A measured box puts each terminal where Schneider does (in the part's own terminal order).
    terminals.forEach((t, i) => {
      const k = part.terminals.indexOf(t);
      pins.set(t.name, panel ? x + panel.pins.get(t.name)! : fixed && fixed.pins[k] !== undefined ? x + pt(fixed.pins[k]!) : start + offs[i]!);
    });
    const slot: DeviceSlot = { part, terminals, box: { x, y: 0, w, h: 0 }, pins };
    if (jackRoom) slot.jackX = x + pinW + jackRoom / 2;
    else if (jackT && fixed && fixed.pins[part.terminals.indexOf(jackT)] !== undefined) slot.jackX = x + pt(fixed.pins[part.terminals.indexOf(jackT)]!);
    if (showsAll(part) || panel) slot.wired = usedTerminals(spec, part);
    x += w;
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
  // A cord into a named jack (CableSpec.plugJack) runs to that jack; else to the box's middle.
  const plugX = (id?: string, jack?: string) => {
    const d = devices.find((s) => s.part.id === id);
    return d ? ((jack && d.pins.get(jack)) || (d.jackX ?? d.box.x + d.box.w / 2)) : undefined;
  };
  const wish: { id: string; x: number }[] = [];
  const insideParts = spec.parts.filter((p) => p.role === "inEnclosure");
  const inside: DeviceSlot[] = [];
  const chained = (c: CableSpec) => !!c.from && insideParts.some((p) => p.id === c.from);
  for (const c of spec.cables) {
    if (chained(c)) continue;
    const xs = (c.columnOver ?? landings(c)).map(pinX).filter((x): x is number => x !== undefined);
    // A cord plugs into its device; a cord into a part that feeds another (an outlet) follows that one. A cable with no plug pulls nowhere.
    const cord = spec.cables.find((d) => d.from === c.plugTo);
    const plug = c.plugTo ? (plugX(c.plugTo, c.plugJack) ?? plugX(cord?.plugTo, cord?.plugJack)) : undefined;
    if (plug !== undefined) xs.push(plug);
    if (xs.length) wish.push({ id: c.id, x: xs.reduce((a, b) => a + b, 0) / xs.length + pt(c.columnShift ?? 0) });
  }
  const gap = spec.layout?.columnGap !== undefined ? pt(spec.layout.columnGap) : MIN_COLUMN_GAP;
  const columns = spreadColumns(wish, gap);
  // A cable plugged into a box's own jack drops onto it when the spread moved it and nothing is too close.
  for (const c of spec.cables) {
    const jx = devices.find((d) => d.part.id === c.plugTo)?.jackX;
    if (jx === undefined || !columns.has(c.id)) continue;
    if ([...columns].every(([id, x]) => id === c.id || Math.abs(x - jx) >= gap - 1e-9)) columns.set(c.id, jx);
  }
  // A patch cord out of an outlet runs straight on in the outlet's column.
  for (const c of spec.cables.filter(chained)) {
    const feed = spec.cables.find((f) => f.plugTo === c.from);
    const x = feed && columns.get(feed.id);
    if (x !== undefined) columns.set(c.id, x);
  }
  for (const p of insideParts) {
    const feed = spec.cables.find((c) => c.plugTo === p.id);
    const cx = (feed && columns.get(feed.id)) ?? left + 0.5;
    const w = pt(58.5); // SE-011 SEC-O01: outlet box 58.5 x 72 pt (299.25-357.75, 414-486)
    inside.push({ part: p, terminals: p.terminals, box: { x: cx - w / 2, y: 0, w, h: pt(72) }, pins: new Map() });
  }
  const { strips, stripPins } = planStrips(spec, columns, pinX);
  // Cables into a strip ahead of the last one: column 2.25 pt left of their first pin (SE-011's L4),
  // then the cable's columnShift (Galaxy B3's L4 sits 3.1 pt left of the pin).
  for (const s of strips) {
    const through = spec.cables.filter((c) => c.via?.includes(s.part.id)).sort((a, b) => columns.get(a.id)! - columns.get(b.id)!);
    const assign = stripPins.get(s.part.id)!;
    for (const c of through.slice(0, -1)) {
      const first = conductorOrder(c, pinX).find((i) => c.conductors[i]!.to.length);
      const pin = first === undefined ? undefined : s.pins.get(assign.get(`${c.id}#${first}`)!);
      if (pin !== undefined) columns.set(c.id, pin - SE.stripLead + pt(c.columnShift ?? 0));
    }
  }
  const all = [...devices, ...strips, ...inside].map((d) => d.box.x + d.box.w);
  const width = Math.max(...all, ...columns.values()) + 0.3;
  return { devices, strips, inside, columns, stripPins, width };
}

/** Pass-through strips: pins handed out left to right in column order; spare conductors stop short of it. */
function planStrips(spec: TypicalSpec, columns: Map<string, number>, pinX: (t: TermRef) => number | undefined) {
  const strips: DeviceSlot[] = [];
  const stripPins = new Map<string, Map<string, string>>();
  for (const part of spec.parts.filter((p) => p.role === "passThrough")) {
    const through = spec.cables.filter((c) => c.via?.includes(part.id)).sort((a, b) => columns.get(a.id)! - columns.get(b.id)!);
    const assign = new Map<string, string>();
    let k = 0;
    for (const c of through) {
      for (const i of conductorOrder(c, pinX)) if (c.conductors[i]!.to.length) assign.set(`${c.id}#${i}`, stripPinName(part, k++));
    }
    // More conductors than the hinge has wires: the strip grows (and the
    // terminal editor warns), rather than dropping a conductor.
    const n = Math.max(part.terminals.length, k);
    const names = Array.from({ length: n }, (_, i) => stripPinName(part, i));
    const w = (n - 1) * PIN_PITCH + 2 * SE.stripPad;
    // SE-011: the last cable's conductors drop straight onto their pins; the ones to its left jog over.
    const last = through[through.length - 1];
    let x = 1;
    if (last) {
      // A spliced cable's spares are cut in the box and never reach the strip (Galaxy B3's L2).
      const cut = last.inBox || (spec.boxSplices ?? []).some((q) => q.ends.some((e) => e.cable === last.id));
      const order = conductorOrder(last, pinX).filter((i) => !(cut && last.conductors[i]!.spare));
      const firstUsed = order.findIndex((i) => last.conductors[i]!.to.length);
      const bx = columns.get(last.id)! + (firstUsed - (order.length - 1) / 2) * PIN_PITCH;
      const pinIndex = names.indexOf(assign.get(`${last.id}#${order[firstUsed]}`)!);
      x = bx - pinIndex * PIN_PITCH - SE.stripPad;
    }
    // Two leaves, two transfers: a strip and its sideways name stay clear of
    // the strip before it; its conductors then slant in, as L4's do on SE-011.
    const clear = Math.max(-Infinity, ...strips.map((s) => s.box.x + s.box.w)) + stripNameWidth(part, spec.layout?.stripNameGap) + pt(spec.layout?.stripClear ?? 6.75);
    x = Math.max(x, clear);
    const pins = new Map<string, number>();
    names.forEach((name, i) => pins.set(name, x + SE.stripPad + i * PIN_PITCH));
    strips.push({ part, terminals: names.map((name) => part.terminals.find((t) => t.name === name) ?? { name }), box: { x, y: 0, w, h: SE.stripRectH }, pins });
    stripPins.set(part.id, assign);
  }
  return { strips, stripPins };
}

/** Lines of a strip's sideways name (wrapped at 38 pt, "(by others)" last), as wiring.ts draws them. */
export function stripNameLines(part: PartSpec): string[] {
  return [part.label, ...(part.byOthers ? ["(by others)"] : [])].flatMap((w) => wrap(w, TEXT.body, pt(38)));
}

/** Room the sideways name takes left of the strip: 5.48 pt gap, 6 pt per extra line, a cap height. */
function stripNameWidth(part: PartSpec, gap = 5.48): number {
  return pt(gap) + (stripNameLines(part).length - 1) * SE.homeLine + pt(4.5);
}

function stripPinName(part: PartSpec, i: number): string {
  return part.terminals[i]?.name ?? `P${i + 1}`;
}

/**
 * Conductor indices left to right: used ones by where they land, so a fan never
 * crosses itself, then the spares in listed order (SE-011: White, Green, Red, Black).
 */
export function conductorOrder(c: CableSpec, pinX: (t: TermRef) => number | undefined): number[] {
  const at = (i: number) => {
    const xs = c.conductors[i]!.to.map(pinX).filter((x): x is number => x !== undefined);
    return xs.length ? Math.min(...xs) : Infinity;
  };
  return c.conductors.map((_, i) => i).sort((a, b) => at(a) - at(b) || a - b);
}

/** Tick label side: right when a neighbour column sits close on the left (Schneider's L4 / L2 pair). */
export function tickSide(columns: Map<string, number>, id: string, forced?: "left" | "right"): -1 | 1 {
  if (forced) return forced === "right" ? 1 : -1;
  const x = columns.get(id)!;
  const close = [...columns.entries()].some(([other, ox]) => other !== id && ox < x && x - ox < 0.45);
  return close ? 1 : -1;
}
