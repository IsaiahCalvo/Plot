import { TEXT, pt, textWidth, wrap } from "./geometry.ts";
import { homePartOf, homeTerminalLines, notesListHomeTerminals } from "./home-part.ts";
import { SE } from "./se011.ts";
import { supplyGeo, type SupplyGeo } from "./wiring-home.ts";
import type { CableSpec, TypicalSpec } from "./types.ts";

/** Home words wrap at 34 pt: "To Access / Control Panel", "To PoE Switch / (By Others)". */
const HOME_WRAP = pt(34);
/** A supply's code tag needs this much cable above the label box (Galaxy B5: 9 pt clear of the tag). */
const MIN_LIFT = pt(8);
/** Clearance kept between a supply box and a neighbour's home words under it. */
const CLEAR = pt(3);

export interface HomeTop {
  /** Height of the home-word band, as bands() takes it. */
  homeH: number;
  /** Cables drawn with a head-end supply box: its geometry and how far over the cable top the conductors meet. */
  supplies: Map<string, { geo: SupplyGeo; lift: number }>;
  /** Words at the top of every other home run; the last `extra` lines name its home landings. */
  lines: Map<string, { words: string[]; extra: number }>;
}

/**
 * The band above the home runs. Most runs end in words ("To Access Control
 * Panel"); outside door typicals, a run whose home end lands on a
 * head-end part (a supply) ends in that part's box instead. The box is lifted clear of any
 * neighbour's words it would sit over, and the band grows to hold it.
 */
export function planHomeTop(spec: TypicalSpec, columns: Map<string, number>, homes: CableSpec[]): HomeTop {
  const supplies = new Map<string, { geo: SupplyGeo; lift: number }>();
  const lines = new Map<string, { words: string[]; extra: number }>();
  for (const c of homes) {
    // Door typicals never draw the lock power supply (Isaiah, 2026-10-02,
    // typicals-decisions.md): the lock cable ends in its words. Supply
    // cabinets show only on wall layouts and risers.
    const part = spec.context.kind === "door" ? undefined : homePartOf(spec, c);
    if (part && Object.keys(c.homeTerminals ?? {}).length) {
      supplies.set(c.id, { geo: supplyGeo(c, part), lift: MIN_LIFT });
      continue;
    }
    // No head-end part: the landings follow the home words, unless the notes already list them.
    const extra = c.homeTerminals && !notesListHomeTerminals(spec, c) ? homeTerminalLines(c) : [];
    lines.set(c.id, { words: [...wrap(c.home!, TEXT.body, HOME_WRAP), ...extra], extra: extra.length });
  }
  const len = (words: string[]) => Math.max(0, ...words.map((s) => textWidth(s, TEXT.body) + 0.03));
  let homeH = Math.max(0.3, ...[...lines.values()].map((l) => len(l.words)));
  for (const [id, s] of supplies) {
    const x = columns.get(id)!;
    for (const c of homes) {
      const l = lines.get(c.id);
      if (!l) continue;
      // Rotated words: caps reach 3.8 pt left of each baseline, descenders 1.3 pt right.
      const base = columns.get(c.id)! + SE.homeTextDx + pt(c.homeDx ?? 0) - l.extra * SE.homeLine;
      const x0 = base - pt(3.8);
      const x1 = base + (l.words.length - 1) * SE.homeLine + pt(1.3);
      if (x1 < x + s.geo.left || x0 > x + s.geo.right) continue;
      s.lift = Math.max(s.lift, SE.homeTextGap + len(l.words) + CLEAR - s.geo.low);
    }
    homeH = Math.max(homeH, s.lift + s.geo.top - SE.homeTextGap);
  }
  return { homeH, supplies, lines };
}
