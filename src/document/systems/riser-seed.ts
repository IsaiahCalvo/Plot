import { drawLineOn, drawPolylineOn, drawTextOn } from "../draw.ts";
import { shapeTextHeightIn } from "../print-text.ts";
import { viewportBoxInches, type Sheet } from "../sheet.ts";
import { withTextBackground } from "../text-background.ts";

/**
 * A system riser as plain Shapes, seeded once like the system diagram
 * (riser decision 9): boxes in columns (field on the left, the head end in
 * the middle, the outside world on the right), lines between them labeled
 * with their cable code, and notes. Plot builds it from the job's Devices; he
 * moves, retypes and deletes the Shapes with the draw tools afterwards.
 */

export type RiserBox = { readonly id: string; readonly col: number; readonly text: string };
export type RiserLink = { readonly from: string; readonly to: string; readonly label: string; readonly dashed?: boolean };

export type SystemRiser = {
  readonly title: string;
  readonly columns: readonly string[];
  readonly boxes: readonly RiserBox[];
  readonly links: readonly RiserLink[];
  readonly notes: readonly string[];
};

const MARGIN_IN = 1.2;
const TOP_IN = 2.2;
const GAP_IN = 0.45;
const LABEL_W_IN = 1.5;
const LINE_IN = 0.02;

type Placed = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** Where each box sits on a Viewport `w` x `h` inches. */
export function placeRiser(riser: SystemRiser, w: number): Map<string, Placed> {
  const pitch = (w - 2 * MARGIN_IN) / Math.max(1, riser.columns.length);
  const boxW = Math.min(3.4, pitch - LABEL_W_IN - 0.3);
  const out = new Map<string, Placed>();
  riser.columns.forEach((_, col) => {
    let y = TOP_IN;
    for (const box of riser.boxes.filter((b) => b.col === col)) {
      const h = Math.max(0.5, shapeTextHeightIn(box.text, boxW));
      out.set(box.id, { x: MARGIN_IN + col * pitch, y, w: boxW, h });
      y += h + GAP_IN;
    }
  });
  return out;
}

export function seedSystemRiser(sheet: Sheet, riser: SystemRiser): Sheet {
  const view = viewportBoxInches(sheet);
  const at = placeRiser(riser, view.w);
  const pitch = (view.w - 2 * MARGIN_IN) / Math.max(1, riser.columns.length);
  let next = drawTextOn(sheet, { origin: { xIn: MARGIN_IN, yIn: 0.6 }, widthIn: 8, heightIn: 0.4, text: riser.title.toUpperCase() });
  const plain = [next.shapes.at(-1)!.id];
  riser.columns.forEach((heading, col) => {
    next = drawTextOn(next, { origin: { xIn: MARGIN_IN + col * pitch, yIn: 1.4 }, widthIn: Math.min(3.4, pitch - 0.4), heightIn: 0.35, text: heading });
    plain.push(next.shapes.at(-1)!.id);
  });
  const bottom = Math.max(TOP_IN, ...[...at.values()].map((p) => p.y + p.h));
  riser.notes.forEach((note, i) => {
    const top = Math.min(view.h - 0.5, bottom + 0.6 + i * 0.4);
    next = drawTextOn(next, { origin: { xIn: MARGIN_IN, yIn: top }, widthIn: Math.min(16, view.w - 2 * MARGIN_IN), heightIn: 0.35, text: note });
    plain.push(next.shapes.at(-1)!.id);
  });
  next = withTextBackground(next, plain, "none");
  const fan = new Map<string, number>();
  for (const link of riser.links) {
    const a = at.get(link.from);
    const b = at.get(link.to);
    if (!a || !b) continue;
    const n = fan.get(link.from) ?? 0;
    fan.set(link.from, n + 1);
    const stroke = { weightIn: LINE_IN, ...(link.dashed ? { dash: [0.12, 0.08] } : {}) };
    const rightward = b.x > a.x;
    const x1 = rightward ? a.x + a.w : a.x;
    const x2 = rightward ? b.x : b.x + b.w;
    const y1 = Math.min(a.y + a.h - 0.1, a.y + 0.15 + n * 0.12);
    const y2 = b.y + b.h / 2;
    // A box that fans out turns each line far enough from its target that the line's label fits on its own last leg,
    // clear of the target box (CLI-E2E-2: "SIP, plus RJ11 backup" ran into the Police box).
    const fans = riser.links.filter((l) => l.from === link.from).length > 1;
    const elbow = rightward
      ? fans ? Math.max(x1 + 0.15, x2 - LABEL_W_IN - 0.15 - (n % 3) * 0.1) : x2 - 0.25 - (n % 3) * 0.1
      : x2 + 0.25;
    if (Math.abs(x1 - x2) < 0.05) continue;
    next = Math.abs(y1 - y2) < 0.01
      ? drawLineOn(next, { a: { xIn: x1, yIn: y1 }, b: { xIn: x2, yIn: y2 }, stroke })
      : drawPolylineOn(next, { points: [{ xIn: x1, yIn: y1 }, { xIn: elbow, yIn: y1 }, { xIn: elbow, yIn: y2 }, { xIn: x2, yIn: y2 }], stroke });
    if (link.label) {
      const h = shapeTextHeightIn(link.label, LABEL_W_IN);
      // A box with one line out labels it by the box; a box that fans out labels each line by its far end, so the words never stack.
      const many = riser.links.filter((l) => l.from === link.from).length > 1;
      // A lone line labels itself halfway along its first leg, clear of a label that sits by the box it leaves (the ATS's "Wi-Fi" beside "E2").
      const lx = many ? (rightward ? elbow + 0.05 : x2 + 0.05) : rightward ? Math.max(x1 + 0.08, (x1 + elbow) / 2 - LABEL_W_IN / 2) : elbow + 0.08;
      const ly = many ? y2 - h - 0.02 : y1 - h - 0.02;
      next = drawTextOn(next, { origin: { xIn: lx, yIn: Math.max(0.2, ly) }, widthIn: LABEL_W_IN, heightIn: h, text: link.label });
      next = withTextBackground(next, [next.shapes.at(-1)!.id], "none");
    }
  }
  for (const box of riser.boxes) {
    const p = at.get(box.id)!;
    next = drawTextOn(next, { origin: { xIn: p.x, yIn: Math.min(p.y, view.h - p.h - 0.2) }, widthIn: p.w, heightIn: p.h, text: box.text });
  }
  return next;
}
