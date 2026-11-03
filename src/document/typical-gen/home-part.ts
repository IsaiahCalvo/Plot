import type { CableSpec, PartSpec, TypicalSpec } from "./types.ts";

/**
 * Head-end gear a home run lands on: a power supply on the backboard. It
 * is never drawn on a door typical (Isaiah's ruling, 2026-10-02: the lock
 * cable ends in "To Lock Power Supply"); other typicals draw it as a box
 * at the far end of the cable (wiring-home-plan.ts). The part has role "remote" and slot "backboard", so the door
 * elevation and the key list leave it out; the cable's `homeTerminals` name
 * its terminals as printed, `homeRatings` its rating.
 *
 * The cable names it in `homePart`. Without that, a remote backboard part
 * that no conductor lands on and that has every terminal the cable's
 * `homeTerminals` name is taken as its home part.
 */

/** A part terminal by its printed name or its `text`. */
function hasTerminal(part: PartSpec, name: string): boolean {
  return part.terminals.some((t) => t.name === name || t.text === name);
}

function landedParts(spec: TypicalSpec): Set<string> {
  const ids = new Set<string>();
  for (const c of spec.cables) {
    for (const k of c.conductors) for (const t of k.to) ids.add(t.part);
    if (c.plugTo) ids.add(c.plugTo);
    if (c.from) ids.add(c.from);
  }
  for (const j of spec.jumpers ?? []) { ids.add(j.a.part); ids.add(j.b.part); }
  return ids;
}

export function homePartOf(spec: TypicalSpec, cable: CableSpec): PartSpec | undefined {
  if (!cable.home && !cable.homePart) return undefined;
  if (cable.homePart) return spec.parts.find((p) => p.id === cable.homePart);
  const names = Object.values(cable.homeTerminals ?? {});
  if (!names.length) return undefined;
  const landed = landedParts(spec);
  const hits = spec.parts.filter((p) => p.role === "remote" && p.slot === "backboard" && !landed.has(p.id) && names.every((n) => hasTerminal(p, n)));
  return hits.length === 1 ? hits[0] : undefined;
}

/**
 * Ids of the head-end gear some cable's home end lands on: parts on the
 * backboard, away from the door. A home part that hangs at the door itself
 * (A2's video intercom, the door's own controller that L2 and L3 run to)
 * still stands on its elevation with its key number; it used to vanish from
 * both, and every key after it shifted onto the wrong part.
 */
export function homePartIds(spec: TypicalSpec): Set<string> {
  const ids = new Set<string>();
  for (const c of spec.cables) {
    const p = homePartOf(spec, c);
    if (p && (p.role === "remote" || p.slot === "backboard")) ids.add(p.id);
  }
  return ids;
}

const norm = (s: string) => s.replace(/−/g, "-");

/**
 * True when the typical's notes already name this cable's home landings, or some of them (the
 * Verkada presets' "Controller Terminations" line), so the drawing need not
 * repeat them at the home end.
 */
export function notesListHomeTerminals(spec: TypicalSpec, cable: CableSpec): boolean {
  const map = cable.homeTerminals ?? {};
  const pairs = cable.conductors.filter((k) => map[k.color]).map((k) => `${k.color} ${norm(map[k.color]!)}`);
  if (!pairs.length) return true;
  return (spec.notes?.paragraphs ?? []).some((p) => {
    const text = norm(p);
    // "L4 Red NO, Black COM" or, one line per cable, "L4: Red NO, Black COM".
    // A line may send part of a cable elsewhere ("L2: White REX1, Green GND (REX1). Red and Black power the sensor (see ...)").
    return new RegExp(`(^|\\W)${cable.code.replace(/[^\w]/g, "\\$&")}\\b`).test(text) && pairs.some((s) => text.includes(s));
  });
}

/** "Red: OUTPUT 1 NC" per landed conductor, in conductor order, one line each. */
export function homeTerminalLines(cable: CableSpec): string[] {
  const map = cable.homeTerminals ?? {};
  return cable.conductors.filter((k) => map[k.color]).map((k) => `${k.color}: ${map[k.color]}`);
}

/** "ACM8 Output 1: 3.5 A max", one line per rated port; one port without its name ("3.5 A max") when `ports` is false. */
export function homeRatingLines(cable: CableSpec, ports = true): string[] {
  const seen = new Map<string, number>();
  for (const r of Object.values(cable.homeRatings ?? {})) seen.set(r.port, Math.max(seen.get(r.port) ?? 0, r.mA));
  const amps = (mA: number) => `${mA >= 1000 ? `${+(mA / 1000).toFixed(2)} A` : `${mA} mA`} max`;
  if (!ports && seen.size === 1) return [amps([...seen.values()][0]!)];
  return [...seen].map(([port, mA]) => `${port}: ${amps(mA)}`);
}
