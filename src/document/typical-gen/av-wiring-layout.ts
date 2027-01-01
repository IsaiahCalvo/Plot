import { TEXT, pt, textWidth } from "./geometry.ts";
import { partById } from "./parts.ts";
import { SE } from "./se011.ts";
import { terminalLabel, type DeviceSlot } from "./wiring-layout.ts";
import type { AvLine, PartSpec, Terminal, TypicalSpec } from "./types.ts";

/**
 * Where an AV wiring diagram's devices, pins and jacks go (av-wiring.ts draws
 * it). Devices sit in one row in the order the lines first name them; each
 * box shows the terminals its lines land on (or all, when the part asks):
 * screws and flying leads with their names sideways, jacks as squares with
 * their printed word under them. Terminals of different lines stand apart so
 * each cable comes down in its own lane.
 */

/** Gap between device boxes: room for two enclosure edges, a riser and a code tag. */
const GAP = pt(58);
/** Between two units in one rack: no enclosure edge stands between them, only a riser and a tag. */
const RACK_GAP = pt(40);
const LANE_GAP = pt(27);
/** Between jacks whose cords carry no tag here (a switch's ports to units in its own rack): the plugs stand clear and no more. */
const BARE_LANE_GAP = pt(13);
/** A jack's lane: the square and its word. */
export const JACK_W = pt(30);
/** Speaker boxes keep room under the terminal names for Bogen's transformer and speaker art. */
const ART_W = pt(48);
/** A jack fed through a telecom outlet: room for the 58.5 pt outlet over it. */
const OUTLET_LANE = pt(76);

export interface AvSlot extends DeviceSlot {
  /** Jack centres by terminal name. */
  jacks: Map<string, number>;
}

export interface AvPlan {
  devices: AvSlot[];
  width: number;
}

export const isJack = (t: Terminal) => !!t.jack;
export const hasJack = (p: PartSpec) => p.terminals.some(isJack);

/** Parts each line touches, in drawing order: its source, then its drops. */
export function lineParts(line: AvLine): string[] {
  return [...(line.from ? [line.from.part] : []), ...line.drops.map((d) => d.part)];
}

const endsOf = (l: AvLine) => [...(l.from ? [l.from] : []), ...l.drops];

/** Terminals a part's lines land on (and jumpers, which join two of its own). */
function usedBy(spec: TypicalSpec, partId: string): Set<string> {
  const used = new Set<string>();
  for (const l of spec.avLines ?? []) for (const e of endsOf(l)) if (e.part === partId) for (const t of e.lands) if (t) used.add(t);
  for (const j of spec.jumpers ?? []) for (const r of [j.a, j.b]) if (r.part === partId) used.add(r.terminal);
  // An end-of-line resistor across two screws lands on both (FG-1625: between NC and EOL).
  for (const c of spec.cables) for (const k of c.conductors) if (k.resistor?.across && k.to[0]?.part === partId) used.add(k.resistor.across);
  return used;
}

/** Words of a terminal as the box prints them: pin, name, and the lead color for pigtails. */
export function avTerminalText(t: Terminal): string {
  const base = terminalLabel(t.text ?? t.name, t.pin);
  // A flying lead prints as Bogen labels it: "70V RED", "COM BLACK", "GREEN".
  return t.lead ? [base, t.lead].filter(Boolean).join(" ") : base;
}

function shown(spec: TypicalSpec, part: PartSpec): Terminal[] {
  if (part.showAllTerminals) return part.terminals;
  const used = usedBy(spec, part.id);
  return part.terminals.filter((t) => used.has(t.name));
}

/** Device order: the typical's own order, then first mention across the lines, left to right. */
export function avDevices(spec: TypicalSpec): PartSpec[] {
  const seen: string[] = [...(spec.deviceOrder ?? [])];
  for (const l of spec.avLines ?? []) for (const id of lineParts(l)) if (!seen.includes(id)) seen.push(id);
  return seen.map((id) => partById(spec, id));
}

const isSpeakerArt = (p: PartSpec) => p.kind === "speaker" || p.kind === "horn" || p.kind === "attenuator";

/** Width a cable's code tag takes beside its line: the tag's leader (10 pt), its words, 4 pt clear. */
function tagRoom(spec: TypicalSpec, cableId: string): number {
  const c = spec.cables.find((x) => x.id === cableId);
  const words = c ? (c.tickText ?? c.code) : "";
  return words ? pt(10.5) + textWidth(words, TEXT.body) + pt(4) : 0;
}

/** The rack a part sits in (a shared enclosure), or null: a field device has its own Junction Box. */
function rackOf(spec: TypicalSpec, part: PartSpec): string | null {
  return part.within && partById(spec, part.within).role === "enclosure" ? part.within : null;
}

export function planAvWiring(spec: TypicalSpec, left: number): AvPlan {
  let x = left;
  const lines = spec.avLines ?? [];
  // A cord between two units in one rack carries its code tag at its far end only (av-wiring.ts), so its near end needs no tag room.
  const tagless = (line: AvLine, part: PartSpec): boolean => {
    const rack = rackOf(spec, part);
    return !!rack && line.from?.part === part.id && line.drops.length > 0 && line.drops.every((d) => rackOf(spec, partById(spec, d.part)) === rack);
  };
  const all = avDevices(spec);
  const outletJacks = new Set(lines.filter((l) => l.outlet).flatMap((l) => l.drops.map((d) => `${d.part}.${d.lands[0]}`)));
  const placed = new Map<string, AvSlot>();
  const devices: AvSlot[] = all.map((part, i) => {
    if (i > 0) x += rackOf(spec, part) && rackOf(spec, part) === rackOf(spec, all[i - 1]!) ? RACK_GAP : GAP;
    const terminals = shown(spec, part);
    const lineOf = (t: string) => lines.findIndex((l) => endsOf(l).some((e) => e.part === part.id && e.lands.includes(t)));
    // Centre offsets: screws a pitch apart, jacks a lane each, a lane gap between lines.
    // A screw several lines land on (a panel's AUX + feeding a keypad and detectors) takes room for each extra wire beside it.
    const wires = (t: string) => lines.filter((l) => endsOf(l).some((e) => e.part === part.id && e.lands.includes(t))).length;
    // Two wires already fit (the second runs 3.4 pt beside the first); each one past that takes 7 pt (av-wiring-draw.ts MORE).
    const extra = (t: Terminal) => (wires(t.name) > 2 ? 2 * (pt(3.4) + (wires(t.name) - 2) * pt(7)) : 0);
    const wid = (t: Terminal) => (isJack(t) ? (outletJacks.has(`${part.id}.${t.name}`) ? OUTLET_LANE : JACK_W) : SE.pitch + extra(t));
    const offs: number[] = [];
    terminals.forEach((t, k) => {
      if (k === 0) return offs.push(0);
      const prev = terminals[k - 1]!;
      const between = lineOf(prev.name) !== lineOf(t.name) && lineOf(prev.name) >= 0 && lineOf(t.name) >= 0;
      const apart = between || t.blockStart || !!t.strip;
      // Two lines side by side: room for the right one's code tag ("Audio Pair") to sit left of it, clear of the left one.
      const bare = between && isJack(t) && isJack(prev) && tagless(lines[lineOf(t.name)]!, part) && tagless(lines[lineOf(prev.name)]!, part);
      const gap = bare ? BARE_LANE_GAP : between && !tagless(lines[lineOf(t.name)]!, part) ? Math.max(LANE_GAP, tagRoom(spec, lines[lineOf(t.name)]!.cable)) : LANE_GAP;
      offs.push(offs[k - 1]! + (wid(prev) + wid(t)) / 2 + (apart ? gap - SE.pitch : 0));
    });
    const first = terminals[0];
    const last = terminals[terminals.length - 1];
    const span = offs.length ? offs[offs.length - 1]! + (wid(first!) - SE.pitch) / 2 + (wid(last!) - SE.pitch) / 2 : 0;
    // Printed strip names (UTI1 "AUX CONTACT") run wider than their screws: more room at the ends.
    const termW = terminals.length ? span + 2 * (terminals.some((t) => t.strip) ? pt(16) : SE.padScrew) : 0;
    const nameW = Math.min(textWidth(part.label, TEXT.name), pt(76));
    // A speaker with a line transformer: its screws at the left, Bogen's T725 and cone to their right.
    // A line horn (SPT15A) the same way: screws, tap selector, transformer, driver.
    const lineHorn = part.kind === "horn" && !!part.tapText && !hasJack(part);
    const coil = (part.kind === "speaker" && part.tapTerminal !== undefined) || lineHorn;
    const coilW = lineHorn ? pt(10) + span + pt(18) + 0.04 + pt(40) + pt(8) : pt(10) + span + pt(8) + 0.04 + pt(25) + pt(8);
    const w = Math.max(pt(40), termW, isSpeakerArt(part) && !hasJack(part) ? ART_W : 0, nameW, coil ? coilW : 0);
    const pins = new Map<string, number>();
    const jacks = new Map<string, number>();
    const start = coil ? x + pt(10) : x + (w - span) / 2 + (first ? (wid(first) - SE.pitch) / 2 : 0);
    terminals.forEach((t, k) => (isJack(t) ? jacks : pins).set(t.name, start + offs[k]!));
    const slot: AvSlot = { part, terminals, box: { x, y: 0, w, h: SE.deviceH }, pins, jacks };
    if (part.showAllTerminals) slot.wired = usedBy(spec, part.id);
    x += w;
    // Two boxes whose printed names run past them side by side stand far enough apart for both.
    const named = (q: PartSpec) => Math.max(0, ...(q.nameLines ?? []).map((s) => textWidth(s, TEXT.name)));
    const before = all[i - 1];
    const prev = before && placed.get(before.id);
    if (prev) {
      const clash = prev.box.x + prev.box.w / 2 + named(before) / 2 + pt(5) - (slot.box.x + w / 2 - named(part) / 2);
      if (named(before) && named(part) && clash > 0) {
        slot.box.x += clash;
        for (const m of [pins, jacks]) for (const [t, at] of m) m.set(t, at + clash);
        x += clash;
      }
    }
    placed.set(part.id, slot);
    return slot;
  });
  return { devices, width: x + pt(60) };
}

/** Pin or jack x of a terminal on a planned device. */
export function pinOf(plan: AvPlan, part: string, terminal: string): number | undefined {
  const d = plan.devices.find((s) => s.part.id === part);
  if (!d) return undefined;
  return d.pins.get(terminal) ?? d.jacks.get(terminal);
}
