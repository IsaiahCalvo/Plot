import { TEXT, pt, textWidth } from "./geometry.ts";
import { partById } from "./parts.ts";
import { SE } from "./se011.ts";
import { terminalLabel, type DeviceSlot } from "./wiring-layout.ts";
import type { AvLine, PartSpec, Terminal, TypicalSpec } from "./types.ts";

/**
 * Where an AV wiring diagram's devices and pins go (av-wiring.ts draws it).
 * Devices sit in one row in the order the lines first name them; each box
 * shows the terminals its lines land on (or all, when the part asks), with
 * room on the left for an RJ45 jack when the part has one.
 */

/** Gap between device boxes; wide enough for a drop's code tag and its words. */
const GAP = pt(40);
/** Between terminals that belong to different lines on one device. */
const LANE_GAP = pt(27);
/** A jack and its plug take this much of the box's left side. */
const JACK_W = pt(27);
/** Speaker boxes keep room under the terminal names for Bogen's transformer and speaker art. */
const ART_W = pt(40);

export interface AvSlot extends DeviceSlot {
  /** Jack center x when the part has an RJ45 jack. */
  jackX?: number;
}

export interface AvPlan {
  devices: AvSlot[];
  width: number;
}

export const hasJack = (p: PartSpec) => !!p.internals?.some((i) => i.kind === "jack");

/** Parts each line touches, in drawing order: its source, then its drops. */
export function lineParts(line: AvLine): string[] {
  return [...(line.from ? [line.from.part] : []), ...line.drops.map((d) => d.part)];
}

/** Terminals a part's lines land on (plugs land on the jack, not a terminal). */
function usedBy(lines: AvLine[], partId: string): Set<string> {
  const used = new Set<string>();
  for (const l of lines) {
    const ends = [...(l.from ? [l.from] : []), ...l.drops].filter((e) => e.part === partId);
    for (const e of ends) for (const t of e.lands) if (t) used.add(t);
  }
  return used;
}

/** Words of a terminal as the box prints them: pin, name, and the lead color for pigtails. */
export function avTerminalText(t: Terminal): string {
  const base = terminalLabel(t.text ?? t.name, t.pin);
  return t.lead ? `${base} (${t.lead})` : base;
}

function shown(spec: TypicalSpec, part: PartSpec): Terminal[] {
  if (part.showAllTerminals) return part.terminals;
  const used = usedBy(spec.avLines ?? [], part.id);
  return part.terminals.filter((t) => used.has(t.name));
}

/** Device order: first mention across the lines, left to right. */
export function avDevices(spec: TypicalSpec): PartSpec[] {
  const seen: string[] = [];
  for (const l of spec.avLines ?? []) for (const id of lineParts(l)) if (!seen.includes(id)) seen.push(id);
  return seen.map((id) => partById(spec, id));
}

const isSpeakerArt = (p: PartSpec) => p.kind === "speaker" || p.kind === "horn" || p.kind === "attenuator";

export function planAvWiring(spec: TypicalSpec, left: number): AvPlan {
  let x = left;
  const devices: AvSlot[] = avDevices(spec).map((part, i) => {
    if (i > 0) x += GAP;
    const terminals = shown(spec, part);
    // Terminals of different lines stand apart, so each line's cable rises in its own lane.
    const lineOf = (t: string) => (spec.avLines ?? []).findIndex((l) => [...(l.from ? [l.from] : []), ...l.drops].some((e) => e.part === part.id && e.lands.includes(t)));
    const offs: number[] = [];
    terminals.forEach((t, k) => {
      if (k === 0) return offs.push(0);
      const prev = terminals[k - 1]!.name;
      const apart = lineOf(prev) !== lineOf(t.name) && lineOf(prev) >= 0 && lineOf(t.name) >= 0;
      offs.push(offs[k - 1]! + (apart ? LANE_GAP : SE.pitch));
    });
    const span = offs.length ? offs[offs.length - 1]! : 0;
    const jack = hasJack(part) ? JACK_W : 0;
    const termW = terminals.length ? span + 2 * SE.padScrew : 0;
    const nameW = Math.min(textWidth(part.label, TEXT.name), pt(70));
    const w = Math.max(pt(36), jack + termW, isSpeakerArt(part) ? Math.max(ART_W, termW) + jack : 0, nameW);
    const pins = new Map<string, number>();
    const start = x + jack + (w - jack - span) / 2;
    terminals.forEach((t, k) => pins.set(t.name, start + offs[k]!));
    const slot: AvSlot = { part, terminals, box: { x, y: 0, w, h: SE.deviceH }, pins };
    if (jack) slot.jackX = x + (terminals.length ? JACK_W / 2 : w / 2);
    x += w;
    return slot;
  });
  return { devices, width: x + pt(60) };
}

/** Pin x of a terminal (or the jack, for a plug), on a planned device. */
export function pinOf(plan: AvPlan, part: string, terminal: string | null): number | undefined {
  const d = plan.devices.find((s) => s.part.id === part);
  if (!d) return undefined;
  return terminal === null ? d.jackX : d.pins.get(terminal);
}
