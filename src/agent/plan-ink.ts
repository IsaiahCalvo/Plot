import { corridorNear, inkGrid, wallRuns, type MeasuredCorridor } from "../document/corridor-walk.ts";
import type { PlanWord } from "../document/plan-places.ts";
import { notRoomNames } from "../document/plan-word-notes.ts";
import { paperInPerFt } from "../document/range-resolve.ts";
import type { Sheet } from "../document/sheet.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import type { ConePoint } from "../document/view-cone-geometry.ts";
import { readPdfDrawing, type Clip } from "./plan-text.ts";

/** One cell of the plan's ink grid, in feet: fine enough that a door's swing closes its opening, coarse enough to stay quick. */
const CELL_FT = 0.33;

/** A piece of a line kept inside a box (Liang and Barsky), or null when none of it is. */
function clipped(a: readonly [number, number], b: readonly [number, number], box: Clip): [[number, number], [number, number]] | null {
  const [x0, y0, x1, y1] = box;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]] as const) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return null;
  }
  return [[a[0] + dx * t0, a[1] + dy * t0], [a[0] + dx * t1, a[1] + dy * t1]];
}

/**
 * The plan's lines in Viewport inches, each cut to the clip the PDF draws it in (a CAD set clips its hatches and its
 * Xrefs to a box, and the uncut lines run across the corridors). White lines draw nothing and dashed ones are no wall, so
 * both are left out.
 */
export async function sheetPlanInk(sheet: Sheet): Promise<{ runs: ConePoint[][]; box: { x0: number; y0: number; x1: number; y1: number } } | null> {
  const underlay = sheet.viewport?.underlay;
  if (!underlay || underlay.source.kind !== "pdf" || !(underlay.source.width > 0)) return null;
  try {
    const drawing = await readPdfDrawing(decodeUnderlayBytes(underlay.source.bytesBase64), Math.max(1, underlay.source.page));
    const place = underlay.placement;
    const k = place.widthIn / underlay.source.width;
    const at = ([x, y]: readonly [number, number]): ConePoint => ({ xIn: place.xIn + x * k, yIn: place.yIn + y * k });
    const runs: ConePoint[][] = [];
    // A point off the page is a path Plot misread, not a line the page draws (a hatch's stray corner runs to the far edge).
    const page: Clip = [-1, -1, underlay.source.width + 1, underlay.source.height + 1];
    const onPage = ([x, y]: readonly [number, number]) => x >= page[0] && y >= page[1] && x <= page[2] && y <= page[3];
    for (const stroke of drawing.strokes) {
      // A dashed line is overhead or hidden (a soffit, a ceiling change, a door's leaf above), never a wall.
      if (/^f{6}$/i.test(stroke.color) || stroke.dash?.some((one) => one > 0)) continue;
      // A path with a point that is no number is one Plot misread: none of its pieces is a line the page draws.
      if (stroke.points.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) continue;
      for (let i = 1; i < stroke.points.length; i += 1) {
        const a = stroke.points[i - 1]!;
        const b = stroke.points[i]!;
        if (!onPage(a) || !onPage(b)) continue;
        const piece: [[number, number], [number, number]] | null = stroke.clip ? clipped(a, b, stroke.clip) : [a, b];
        if (piece) runs.push([at(piece[0]), at(piece[1])]);
      }
    }
    const clip = underlay.clip ?? { x0: 0, y0: 0, x1: underlay.source.width, y1: underlay.source.height };
    return { runs, box: { x0: place.xIn + clip.x0 * k, y0: place.yIn + clip.y0 * k, x1: place.xIn + clip.x1 * k, y1: place.yIn + clip.y1 * k } };
  } catch {
    return null;
  }
}

export type { MeasuredCorridor };

/**
 * Each plan word given that names a corridor, measured off the Sheet's lines (corridor-walk.ts). Empty for a plan with no
 * scale or no lines (a scan): those corridors still ask for an outline.
 */
export async function sheetCorridorRuns(sheet: Sheet, words: readonly PlanWord[], isCorridor: (text: string) => boolean): Promise<MeasuredCorridor[]> {
  const perFt = paperInPerFt(sheet);
  // A note about another floor or a callout's title names no corridor here (plan-word-notes.ts, fixes 121).
  const candidates = words.filter((word) => isCorridor(word.text));
  const notes = notRoomNames(candidates, words);
  // A name the PDF prints twice at one spot is one corridor.
  const middle = (word: PlanWord) => ({ x: (word.x0 + word.x1) / 2, y: (word.y0 + word.y1) / 2 });
  const named = candidates.filter((word, i) => !notes.has(word) && !candidates.slice(0, i).some((one) => one.text.trim() === word.text.trim() && Math.hypot(middle(one).x - middle(word).x, middle(one).y - middle(word).y) < 0.02));
  if (!perFt || named.length === 0) return [];
  const ink = await sheetPlanInk(sheet);
  if (!ink || ink.runs.length === 0) return [];
  const grid = inkGrid(wallRuns(ink.runs, perFt), ink.box, CELL_FT * perFt);
  return named.flatMap((word) => {
    const at = { xIn: (word.x0 + word.x1) / 2, yIn: (word.y0 + word.y1) / 2 };
    const run = corridorNear(grid, at, perFt);
    return run ? [{ at, run }] : [];
  });
}
