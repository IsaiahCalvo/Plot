import type { PlanWord } from "./plan-places.ts";
import type { Sheet } from "./sheet.ts";

type At = { readonly xIn: number; readonly yIn: number };
type Box = { readonly text: string; readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number; readonly turned?: boolean };

const MATCH_WORDS = /\bmatch\s*line\b/i;
/** How far apart, across the line, the two labels of one match line sit at most, Viewport inches. */
const PAIR_ACROSS_IN = 1.5;
/** How far apart along the line, Viewport inches. */
const PAIR_ALONG_IN = 3;
/** Long enough to cross any plan. */
const FAR_IN = 1000;

/**
 * The match lines the plan itself draws, read from their labels: Schneider labels each side of one ("Match Line
 * (SEC-B01W)" on the west side, "Match Line (SEC-B01E)" on the east, Galaxy C2, blind test 6 job 02, B01 and B02), so the
 * line runs between the two labels, along them. A lone label says too little about where its line runs, so it reads none.
 */
export function planMatchLines(words: readonly Box[]): { a: At; b: At }[] {
  const labels = words.filter((word) => MATCH_WORDS.test(word.text)).map((word) => ({
    c: { xIn: (word.x0 + word.x1) / 2, yIn: (word.y0 + word.y1) / 2 },
    upright: word.turned === true || word.y1 - word.y0 > 1.5 * (word.x1 - word.x0),
  }));
  const out: { a: At; b: At }[] = [];
  const used = new Set<number>();
  labels.forEach((one, i) => {
    if (used.has(i)) return;
    const j = labels.findIndex((two, k) => k > i && !used.has(k) && two.upright === one.upright
      && Math.abs(one.upright ? two.c.xIn - one.c.xIn : two.c.yIn - one.c.yIn) <= PAIR_ACROSS_IN
      && Math.abs(one.upright ? two.c.yIn - one.c.yIn : two.c.xIn - one.c.xIn) <= PAIR_ALONG_IN);
    if (j < 0) return;
    used.add(i).add(j);
    const two = labels[j]!;
    if (one.upright) {
      const x = (one.c.xIn + two.c.xIn) / 2;
      out.push({ a: { xIn: x, yIn: -FAR_IN }, b: { xIn: x, yIn: FAR_IN } });
    } else {
      const y = (one.c.yIn + two.c.yIn) / 2;
      out.push({ a: { xIn: -FAR_IN, yIn: y }, b: { xIn: FAR_IN, yIn: y } });
    }
  });
  return out;
}

/**
 * Every match line on the Sheet, with the side that is this Sheet's (1 or -1, 0 for no side): the ones you drew and the
 * ones the plan's labels give. This Sheet's side is where most of `devicesAt` stand, else the crop's middle.
 */
export function sheetMatchLines(sheet: Sheet, words: readonly Box[], devicesAt: readonly At[] = []): { a: At; b: At; own: number }[] {
  const box = shownBox(sheet);
  const center: At | null = box ? { xIn: (box.x0 + box.x1) / 2, yIn: (box.y0 + box.y1) / 2 } : null;
  const drawn = sheet.shapes.flatMap((shape) => (shape.geom.kind === "matchline" ? [{ a: shape.geom.a, b: shape.geom.b }] : []));
  return [...drawn, ...planMatchLines(words)].map((line) => {
    const votes = devicesAt.reduce((sum, p) => sum + sideOf(line.a, line.b, p), 0);
    return { ...line, own: votes !== 0 ? Math.sign(votes) : center ? sideOf(line.a, line.b, center) : 0 };
  });
}

/** The part of the Sheet's plan the Viewport shows, in Viewport inches: the plan's crop, else the whole plan. */
function shownBox(sheet: Sheet): { x0: number; y0: number; x1: number; y1: number } | null {
  const underlay = sheet.viewport?.underlay;
  if (!underlay || !(underlay.source.width > 0)) return null;
  const place = underlay.placement;
  const k = place.widthIn / underlay.source.width;
  const clip = underlay.clip ?? { x0: 0, y0: 0, x1: underlay.source.width, y1: underlay.source.height };
  return { x0: place.xIn + clip.x0 * k, y0: place.yIn + clip.y0 * k, x1: place.xIn + clip.x1 * k, y1: place.yIn + clip.y1 * k };
}

/** Which side of the line a to b a point stands on: 1, -1, or 0 when it is past the line's ends. */
function sideOf(a: At, b: At, p: At): number {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const len2 = dx * dx + dy * dy;
  if (!(len2 > 0)) return 0;
  const t = ((p.xIn - a.xIn) * dx + (p.yIn - a.yIn) * dy) / len2;
  if (t < -0.05 || t > 1.05) return 0;
  return Math.sign(dx * (p.yIn - a.yIn) - dy * (p.xIn - a.xIn));
}

/**
 * The plan's words this Sheet shows: inside the plan's crop, and on this Sheet's side of each match line. A word past a
 * match line names a room the next Sheet carries (blind test set 6 job 03, Galaxy levels 3 to 5: "VESTIBULE" past the B03
 * match line and its crop is a B04 room). This Sheet's side is where most of its Devices stand, else the crop's middle.
 */
export function wordsShownOn(sheet: Sheet, words: readonly PlanWord[], devicesAt: readonly At[] = []): PlanWord[] {
  const box = shownBox(sheet);
  const middle = (word: PlanWord): At => ({ xIn: (word.x0 + word.x1) / 2, yIn: (word.y0 + word.y1) / 2 });
  const inBox = (p: At): boolean => !box || (p.xIn >= box.x0 && p.xIn <= box.x1 && p.yIn >= box.y0 && p.yIn <= box.y1);
  const lines = sheetMatchLines(sheet, words, devicesAt);
  return words.filter((word) => {
    const p = middle(word);
    if (!inBox(p)) return false;
    return lines.every((line) => {
      const side = sideOf(line.a, line.b, p);
      return line.own === 0 || side === 0 || side === line.own;
    });
  });
}
