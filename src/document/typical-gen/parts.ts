import type { PartSpec, TypicalSpec } from "./types.ts";
import { homePartIds } from "./home-part.ts";

/** Key numbers for the parts that get a circled number, in list order. */
export function keyNumbers(spec: TypicalSpec): Map<string, number> {
  const keys = new Map<string, number>();
  let n = 0;
  // Head-end gear a home run lands on (a lock power supply) is not at the door: no key number.
  const home = homePartIds(spec);
  for (const p of spec.parts) if (p.keyed !== false && !p.keyAs && !home.has(p.id)) keys.set(p.id, ++n);
  return keys;
}

export function partById(spec: TypicalSpec, id: string): PartSpec {
  const p = spec.parts.find((q) => q.id === id);
  if (!p) throw new Error(`Typical ${spec.code}: no part "${id}"`);
  return p;
}

/** Parts whose conductors all arrive through a pass-through part (lock in a door). */
export function fedThrough(spec: TypicalSpec, partId: string): string | null {
  let via: string | null = null;
  let any = false;
  for (const c of spec.cables) {
    const lands = c.conductors.some((k) => k.to.some((t) => t.part === partId)) || c.plugTo === partId;
    if (!lands) continue;
    any = true;
    const last = c.via?.[c.via.length - 1];
    if (!last) return null;
    via = last;
  }
  return any ? via : null;
}

/** Does any cable or jumper reach this part? */
export function isWired(spec: TypicalSpec, partId: string): boolean {
  if ((spec.jumpers ?? []).some((j) => j.a.part === partId || j.b.part === partId)) return true;
  return spec.cables.some(
    (c) =>
      c.plugTo === partId ||
      c.from === partId ||
      c.via?.includes(partId) ||
      c.conductors.some((k) => k.to.some((t) => t.part === partId)),
  );
}

/** Inches as Schneider writes a height: 42" or 4'-11". */
export function formatHeight(inches: number): string {
  const r = Math.round(inches * 4) / 4;
  if (r < 60) return `${trim(r)}"`;
  const ft = Math.floor(r / 12);
  return `${ft}'-${trim(r - ft * 12)}"`;
}

function trim(n: number): string {
  const whole = Math.floor(n);
  const frac = n - whole;
  const f = frac === 0.25 ? " 1/4" : frac === 0.5 ? " 1/2" : frac === 0.75 ? " 3/4" : "";
  return `${whole}${f}`;
}
