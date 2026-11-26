import type { PlanWord } from "./plan-places.ts";
import type { Sheet } from "./sheet.ts";

type At = { readonly xIn: number; readonly yIn: number };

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
  const lines = sheet.shapes.flatMap((shape) => (shape.geom.kind === "matchline" ? [shape.geom] : []));
  const center: At | null = box ? { xIn: (box.x0 + box.x1) / 2, yIn: (box.y0 + box.y1) / 2 } : null;
  const own = lines.map((line) => {
    const votes = devicesAt.reduce((sum, p) => sum + sideOf(line.a, line.b, p), 0);
    return votes !== 0 ? Math.sign(votes) : center ? sideOf(line.a, line.b, center) : 0;
  });
  return words.filter((word) => {
    const p = middle(word);
    if (!inBox(p)) return false;
    return lines.every((line, i) => {
      const side = sideOf(line.a, line.b, p);
      return own[i] === 0 || side === 0 || side === own[i];
    });
  });
}
