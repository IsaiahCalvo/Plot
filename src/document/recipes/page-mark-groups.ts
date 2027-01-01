import type { PageMark } from "./page-marks.ts";

/**
 * Which item each mark of a page belongs to, read from where it sits, so a
 * detached page groups per item (page-marks.ts). A closed box (a panel on a
 * wall, a board, a rack row) is an item with whatever lies inside it, unless
 * it is a table's frame; words outside any box group by their line (a table
 * row, a key line); other lines group per column.
 */

export type Bounds = { x0: number; y0: number; x1: number; y1: number };

/** A mark's extent, Viewport inches. Words are measured from their left edge and baseline. */
export function markBounds(mark: PageMark): Bounds {
  switch (mark.k) {
    case "line":
      return { x0: Math.min(mark.x1, mark.x2), y0: Math.min(mark.y1, mark.y2), x1: Math.max(mark.x1, mark.x2), y1: Math.max(mark.y1, mark.y2) };
    case "rect":
    case "image":
      return { x0: mark.x, y0: mark.y, x1: mark.x + mark.w, y1: mark.y + mark.h };
    case "poly": {
      const xs = mark.pts.map((p) => p.xIn);
      const ys = mark.pts.map((p) => p.yIn);
      return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
    }
    case "curve": {
      const pts = mark.cubics.flatMap((c) => [c.p0, c.c1, c.c2, c.p1]);
      const xs = pts.map((p) => p.xIn);
      const ys = pts.map((p) => p.yIn);
      return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
    }
    case "ellipse":
      return { x0: mark.cx - mark.rx, y0: mark.cy - mark.ry, x1: mark.cx + mark.rx, y1: mark.cy + mark.ry };
    case "text": {
      const h = mark.sizePt / 72;
      // Helvetica's average advance is about half the size; close enough to place words inside a box.
      const w = mark.text.length * h * (mark.face === "narrow" ? 0.41 : 0.5);
      if (mark.rot) {
        const r = (mark.rot * Math.PI) / 180;
        const ex = mark.x + w * Math.cos(r);
        const ey = mark.y + w * Math.sin(r);
        return { x0: Math.min(mark.x, ex) - h * 0.5, y0: Math.min(mark.y, ey) - h * 0.5, x1: Math.max(mark.x, ex) + h * 0.5, y1: Math.max(mark.y, ey) + h * 0.5 };
      }
      return { x0: mark.x, y0: mark.y - h * 0.8, x1: mark.x + w, y1: mark.y + h * 0.2 };
    }
  }
}

const TOL = 0.02;
const inside = (a: Bounds, b: Bounds) => a.x0 >= b.x0 - TOL && a.y0 >= b.y0 - TOL && a.x1 <= b.x1 + TOL && a.y1 <= b.y1 + TOL;
const area = (b: Bounds) => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
const isClosed = (m: PageMark) => m.k === "rect" || m.k === "ellipse" || ((m.k === "poly" || m.k === "curve") && m.closed);

/** The marks with each one's item set from where it sits; a mark that already names its own item keeps it. */
export function groupMarks(marks: readonly PageMark[], view: { readonly w: number; readonly h: number }): PageMark[] {
  const bounds = marks.map(markBounds);
  const page = view.w * view.h;
  // Boxes that can hold an item: closed, not the size of the page, and not a table's frame (many words inside).
  let boxes = marks.map((m, i) => i).filter((i) => isClosed(marks[i]!) && area(bounds[i]!) > 0.0004 && area(bounds[i]!) < page * 0.25);
  boxes = boxes.filter((i) => marks.filter((m, j) => m.k === "text" && inside(bounds[j]!, bounds[i]!)).length <= 12);
  const smallest = new Map<number, number>();
  for (let j = 0; j < marks.length; j += 1) {
    let best = -1;
    for (const i of boxes) {
      if (i === j || !inside(bounds[j]!, bounds[i]!)) continue;
      if (best < 0 || area(bounds[i]!) < area(bounds[best]!)) best = i;
    }
    if (best >= 0) smallest.set(j, best);
  }
  const roots = new Set(boxes);
  return marks.map((mark, j) => {
    if (mark.item.startsWith("item:")) return mark;
    const col = mark.item || "page";
    // A box is its own item; a box inside a box (a rack row) still is.
    if (roots.has(j)) return { ...mark, item: `${col}:box${j}` };
    const box = smallest.get(j);
    if (box !== undefined) return { ...mark, item: `${col}:box${box}` };
    if (mark.k === "text") return { ...mark, item: `${col}:row${Math.round(mark.y * 40)}` };
    return { ...mark, item: `${col}:lines` };
  });
}

/**
 * A table's cells as one item per row: boxes on the same line that touch
 * (a Patching Schedule row, a Drawing List row) join, with the words in them.
 * Boxes apart (two side by side tables) stay apart.
 */
export function groupRows(marks: readonly PageMark[]): PageMark[] {
  const boxes = new Map<string, Bounds>();
  marks.forEach((mark, index) => {
    if (mark.k === "rect" && mark.item.endsWith(`:box${index}`)) boxes.set(mark.item, markBounds(mark));
  });
  const keys = [...boxes.keys()].sort((a, b) => boxes.get(a)!.x0 - boxes.get(b)!.x0);
  const root = new Map<string, string>(keys.map((key) => [key, key]));
  const find = (key: string): string => {
    let at = key;
    while (root.get(at) !== at) at = root.get(at)!;
    return at;
  };
  const near = (a: number, b: number) => Math.abs(a - b) < 0.005;
  for (let i = 0; i < keys.length; i += 1) {
    const a = boxes.get(keys[i]!)!;
    for (let j = i + 1; j < keys.length; j += 1) {
      const b = boxes.get(keys[j]!)!;
      if (b.x0 > a.x1 + 0.01) break;
      if (near(a.y0, b.y0) && near(a.y1, b.y1) && b.x0 <= a.x1 + 0.01) root.set(find(keys[j]!), find(keys[i]!));
    }
  }
  return marks.map((mark) => (root.has(mark.item) ? { ...mark, item: find(mark.item) } : mark));
}
