import { floorSheets } from "../document/camera-floor-visitors.ts";
import type { MeasuredCorridor } from "../document/corridor-walk.ts";
import type { PlanWord } from "../document/plan-places.ts";
import { pinnedMap } from "../document/plan-line-up.ts";
import { paperInPerFt } from "../document/range-resolve.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import { sheetPlanWords } from "./plan-place-words.ts";
import { sheetCorridorRuns } from "./plan-ink.ts";

/**
 * A corridor drawn on both halves of a floor counts once (KAL-612 set 7 fixes 121, job 01). Schneider's Galaxy level 9
 * runs over two pages, SEC-B01W and SEC-B01E (p.4 and p.5), each showing a strip past the match line, so CORRIDOR 09P23
 * sat on B01 (92 ft) and on B02 (50 ft) and asked for 3 cameras until the two Sheets were lined up. Two plan Sheets of
 * one floor and Building, at one scale and not lined up, show the same place when many of their plans' words (room
 * numbers, door tags) match at one offset (job 01's halves share 52); a corridor whose name has its twin at that offset is counted on the
 * Sheet that measures more of it, and both rows name the `sheet line-up` step that pins the two plans at the name.
 * Once lined up, the pins find the twin, and the Sheet that counts it counts the other's cameras too.
 */

/** Words that must agree at one offset before two Sheets read as showing the same place. */
const SAME_PLACE_WORDS = 8;
/** How near, in Viewport inches, a word must stand to its spot at the offset to be its twin. */
const TWIN_IN = 0.15;
/** The same on lined-up Sheets, where the pins are spots matched by eye. */
const PINNED_IN = 0.3;

type Box = { x0: number; y0: number; x1: number; y1: number };
const mid = (word: PlanWord) => ({ x: (word.x0 + word.x1) / 2, y: (word.y0 + word.y1) / 2 });

/** The plan's crop on the Sheet, Viewport inches: words past it are not on this Sheet. */
function cropBox(sheet: Sheet): Box | null {
  const underlay = sheet.viewport?.underlay;
  if (!underlay || !(underlay.source.width > 0)) return null;
  const k = underlay.placement.widthIn / underlay.source.width;
  const clip = underlay.clip ?? { x0: 0, y0: 0, x1: underlay.source.width, y1: underlay.source.height };
  return { x0: underlay.placement.xIn + clip.x0 * k, y0: underlay.placement.yIn + clip.y0 * k, x1: underlay.placement.xIn + clip.x1 * k, y1: underlay.placement.yIn + clip.y1 * k };
}
const inBox = (word: PlanWord, box: Box) => { const m = mid(word); return m.x >= box.x0 && m.x <= box.x1 && m.y >= box.y0 && m.y <= box.y1; };

/**
 * The offset from one Sheet's words to the other's when many words match at it, else null. `skip` is the offset at which
 * the two pages' own words (title block, notes) line up: matches there say nothing about the place shown.
 */
export function sharedOffset(here: readonly PlanWord[], there: readonly PlanWord[], skip: { dx: number; dy: number } | null = null): { dx: number; dy: number } | null {
  const once = (words: readonly PlanWord[]) => {
    const seen = new Map<string, PlanWord[]>();
    for (const word of words) {
      const key = word.text.trim();
      if (key.length < 3) continue;
      seen.set(key, [...(seen.get(key) ?? []), word]);
    }
    return new Map([...seen].filter(([, list]) => list.length === 1).map(([key, list]) => [key, list[0]!]));
  };
  const [a, b] = [once(here), once(there)];
  const votes = new Map<string, { n: number; dx: number; dy: number }>();
  for (const [key, word] of a) {
    const twin = b.get(key);
    if (!twin) continue;
    const [dx, dy] = [mid(twin).x - mid(word).x, mid(twin).y - mid(word).y];
    // The words at one spot of both pages (a title block, sheet notes) are the pages' own, not the place they show.
    if (skip && Math.hypot(dx - skip.dx, dy - skip.dy) < 0.2) continue;
    const k = `${Math.round(dx * 10)},${Math.round(dy * 10)}`;
    const was = votes.get(k) ?? { n: 0, dx: 0, dy: 0 };
    votes.set(k, { n: was.n + 1, dx: was.dx + dx, dy: was.dy + dy });
  }
  const best = [...votes.values()].sort((p, q) => q.n - p.n)[0];
  return best && best.n >= SAME_PLACE_WORDS ? { dx: best.dx / best.n, dy: best.dy / best.n } : null;
}

/**
 * The measured corridors with `twin` set on each one whose name the floor's other Sheet shows too. `words` are the words the corridors were read from; `isCorridor` the test that read them.
 */
export async function withTwins(sheets: readonly Sheet[], sheet: Sheet, corridors: readonly MeasuredCorridor[], words: readonly PlanWord[], job: string, isCorridor: (text: string) => boolean): Promise<MeasuredCorridor[]> {
  const perFt = paperInPerFt(sheet);
  const box = cropBox(sheet);
  if (!perFt || !box || corridors.length === 0) return [...corridors];
  const out = [...corridors];
  for (const other of floorSheets(sheets, sheet)) {
    const otherBox = cropBox(other);
    if (!otherBox) continue;
    // Lined up, the pins say where a spot here falls there; else the words both plans print at one offset do.
    const pinned = pinnedMap(sheets, sheet, other, () => null);
    if (!pinned && Math.abs((paperInPerFt(other) ?? 0) / perFt - 1) >= 0.02) continue;
    const all = await sheetPlanWords(other);
    const there = all.filter((word) => inBox(word, otherBox));
    const [p, q] = [sheet.viewport!.underlay!.placement, other.viewport!.underlay!.placement];
    const offset = pinned ? null : sharedOffset(words, all, { dx: q.xIn - p.xIn, dy: q.yIn - p.yIn });
    const there2 = (at: { xIn: number; yIn: number }) => (pinned ? pinned(at) : offset ? { xIn: at.xIn + offset.dx, yIn: at.yIn + offset.dy } : null);
    for (let i = 0; i < out.length; i += 1) {
      const one = out[i]!;
      const spot = there2(one.at);
      if (one.twin || !spot) continue;
      const word = words.find((w) => Math.hypot(mid(w).x - one.at.xIn, mid(w).y - one.at.yIn) < 0.02);
      const twin = word && there.find((w) => w.text.trim() === word.text.trim() && Math.hypot(mid(w).x - spot.xIn, mid(w).y - spot.yIn) <= (pinned ? PINNED_IN : TWIN_IN));
      if (!twin) continue;
      const [measured] = await sheetCorridorRuns(other, [twin], isCorridor);
      if (!measured) continue;
      const at = { xIn: Math.round(mid(twin).x * 100) / 100, yIn: Math.round(mid(twin).y * 100) / 100 };
      const counted = one.run.lengthFt > measured.run.lengthFt || (one.run.lengthFt === measured.run.lengthFt && sheet.id < other.id);
      // Lined up already, the counting Sheet sees the other's cameras (camera-floor-visitors.ts): no step to give.
      const lineUp = pinned ? "" : `plot sheet line-up "${job}" ${drawingNumber(sheet.id)} --at ${Math.round(one.at.xIn * 100) / 100},${Math.round(one.at.yIn * 100) / 100} --to ${drawingNumber(other.id)} --to-at ${at.xIn},${at.yIn}`;
      out[i] = { ...one, twin: { sheet: drawingNumber(other.id), at, counted, lineUp } };
    }
  }
  return out;
}
