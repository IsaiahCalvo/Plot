import type { JobHeights } from "./mounting-heights.ts";
import type { CableType } from "./cable-types.ts";
import { cableSpecText } from "./device-links.ts";
import { boldWidthIn, wrapRegularText } from "./print-text.ts";
import { generatedColumn, type GeneratedColumn } from "./typical-drawing.ts";
import { SIDE_GAP_IN, sideBySideScale, splitColumn } from "./detail-bands.ts";
import { typicalHeading, TYPICAL_KIND_INFO, type Typical, type TypicalImage } from "./typicals.ts";

/**
 * One detail Sheet's drawing, as a list of plain items in Viewport inches:
 * equal columns split by thin rules, and in each column Schneider's order —
 * bold title, the drawing, the keyed parts, the operation, the notes, the
 * cable. The desk paints these items as SVG and the Issue writes them to the
 * PDF, so the two agree line for line.
 */

/**
 * The most a generated detail grows: body words near 11.5 pt, the size door
 * and camera details print at. Schneider sets every detail in one type size;
 * a small clock elevation used to fill its column at 21 pt (Schneider fidelity audit).
 */
export const MAX_DETAIL_SCALE = 2.3;

/** A stack narrower than this share of its Sheet reads as a tall, narrow strip. */
const NARROW_SHARE = 0.4;

export type DetailItem =
  | { readonly kind: "rule"; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number }
  | { readonly kind: "text"; readonly x: number; readonly y: number; readonly text: string; readonly sizePt: number; readonly bold: boolean; readonly anchor: "start" | "middle" }
  | { readonly kind: "image"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly image: TypicalImage; readonly typicalId: string }
  | { readonly kind: "box"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly dashed: boolean }
  /** A generated drawing: paper = (x, y) + (drawing point - column.box corner) * scale. Vector, never a picture. */
  | { readonly kind: "generated"; readonly x: number; readonly y: number; readonly scale: number; readonly column: GeneratedColumn; readonly typicalId: string };

/** The words a column prints when its Typical has no drawing yet, so the set still issues. */
export const TO_BE_ISSUED = "Typical to be issued";

export const DETAIL_TITLE_PT = 18;
export const DETAIL_HEAD_PT = 11;
export const DETAIL_BODY_PT = 10;
const PAD_IN = 0.35;
const LINE = 1.3;

function lineIn(sizePt: number): number {
  return (sizePt / 72) * LINE;
}

/** The words under a Typical's drawing, as wrapped lines with their style. */
function textBlock(typical: Typical, cableTypes: readonly CableType[], widthIn: number): { text: string; sizePt: number; bold: boolean; gap: number }[] {
  const out: { text: string; sizePt: number; bold: boolean; gap: number }[] = [];
  const add = (text: string, bold = false, gap = 0, sizePt = bold ? DETAIL_HEAD_PT : DETAIL_BODY_PT): void => {
    wrapRegularText(text, widthIn, sizePt).forEach((line, index) => out.push({ text: line, sizePt, bold, gap: index === 0 ? gap : 0 }));
  };
  if (typical.parts.length > 0) {
    add("Parts", true);
    for (const part of typical.parts) {
      const product = [part.maker, part.partNumber].filter(Boolean).join(", ");
      add(`${part.key}. ${part.description || "Part"}${product ? `, ${product}` : ""}${part.byOthers ? " (by others)" : ""}`);
    }
  }
  const op = typical.operation;
  if (op.ingress || op.egress || op.fireAlarm) {
    add(`${TYPICAL_KIND_INFO[typical.kind].label} Operation`, true, 0.12);
    if (op.ingress) add(`Ingress: ${op.ingress}`);
    if (op.egress) add(`Egress: ${op.egress}`);
    if (op.fireAlarm) add(`Fire Alarm Condition: ${op.fireAlarm}`);
  }
  if (typical.notes.length > 0) {
    add(typical.notes.length === 1 ? "Note:" : "Notes:", true, 0.12);
    // A note that carries its own number ("1. One clock per classroom") keeps it: never "1. 1.".
    typical.notes.forEach((note, index) => add(typical.notes.length === 1 || /^\s*\d+[.)]\s/.test(note) ? note : `${index + 1}. ${note}`));
  }
  const cable = cableSpecText(typical.defaultCable, cableTypes);
  const facts = [cable ? `Cable: ${cable}.` : "", typical.cableLabelRule ? `Cable label: ${typical.cableLabelRule}` : ""].filter(Boolean).join(" ");
  if (facts) add(facts, false, 0.12);
  return out;
}

function fitImage(image: TypicalImage, box: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } {
  const scale = Math.min(box.w / image.widthPx, box.h / image.heightPx);
  const w = image.widthPx * scale;
  const h = image.heightPx * scale;
  return { x: box.x + (box.w - w) / 2, y: box.y, w, h };
}

/** Every item of a detail Sheet, in a Viewport of `w` x `h` inches, `columns` wide. */
export function detailItems(input: {
  readonly typicals: readonly Typical[];
  readonly cableTypes: readonly CableType[];
  /** The job's mounting heights (T14). Absent: every part on its default. */
  readonly heights?: JobHeights;
  readonly columns: number;
  readonly w: number;
  readonly h: number;
}): DetailItem[] {
  const items: DetailItem[] = [];
  const colW = input.w / Math.max(1, input.columns);
  for (let col = 1; col < input.columns; col += 1) {
    items.push({ kind: "rule", x1: col * colW, y1: PAD_IN, x2: col * colW, y2: input.h - PAD_IN });
  }
  input.typicals.forEach((typical, index) => {
    const left = index * colW + PAD_IN;
    const inner = colW - PAD_IN * 2;
    let y = PAD_IN;
    // The title, bold and centred, wrapped when a subtitle makes it long.
    const heading = typicalHeading(typical);
    const titleLines = boldWidthIn(heading, DETAIL_TITLE_PT) <= inner ? [heading] : wrapRegularText(heading, inner * 0.92, DETAIL_TITLE_PT);
    for (const line of titleLines) {
      y += lineIn(DETAIL_TITLE_PT);
      items.push({ kind: "text", x: left + inner / 2, y, text: line, sizePt: DETAIL_TITLE_PT, bold: true, anchor: "middle" });
    }
    y += 0.25;
    const generated = generatedColumn(typical, input.heights);
    if (generated?.ok) {
      // The generated column already carries its keyed list, operation and wiring.
      const box = generated.column.box;
      const tall = Math.max(0.5, input.h - PAD_IN - y);
      const scale = Math.min(inner / box.w, tall / box.h, MAX_DETAIL_SCALE);
      // Alone on its Sheet, a tall narrow stack: the mounting view beside the wiring, at no smaller a scale.
      const halves = input.typicals.length === 1 && input.columns === 1 ? splitColumn(generated.column) : null;
      const side = halves ? sideBySideScale(halves, inner, tall, MAX_DETAIL_SCALE) : 0;
      if (halves && side >= scale * 0.999 && box.w * scale < inner * NARROW_SHARE) {
        const [a, b] = halves;
        let x = left + (inner - (a.box.w + b.box.w) * side - SIDE_GAP_IN) / 2;
        for (const half of halves) {
          items.push({ kind: "generated", x, y, scale: side, column: half, typicalId: typical.id });
          x += half.box.w * side + SIDE_GAP_IN;
        }
        return;
      }
      items.push({ kind: "generated", x: left + (inner - box.w * scale) / 2, y, scale, column: generated.column, typicalId: typical.id });
      return;
    }
    const block = textBlock(typical, input.cableTypes, inner);
    const blockH = block.reduce((sum, line) => sum + line.gap + lineIn(line.sizePt), 0);
    const drawBox = { x: left, y, w: inner, h: Math.max(1, input.h - PAD_IN - blockH - 0.3 - y) };
    const drawing = typical.drawing;
    if (drawing.kind === "image") {
      const fit = fitImage(drawing, drawBox);
      items.push({ kind: "image", ...fit, image: drawing, typicalId: typical.id });
      y = fit.y + fit.h + 0.3;
    } else {
      const words = drawing.kind === "reference"
        ? [`See ${drawing.sheet || "the architect's sheet"}`, [drawing.detail && `Detail ${drawing.detail}`, drawing.subDetail && `sub-detail ${drawing.subDetail}`].filter(Boolean).join(", ")].filter(Boolean)
        : [TO_BE_ISSUED, ...wrapRegularText(heading, drawBox.w * 0.85, DETAIL_BODY_PT)];
      const boxH = Math.min(drawBox.h, 3);
      items.push({ kind: "box", x: drawBox.x, y: drawBox.y, w: drawBox.w, h: boxH, dashed: drawing.kind !== "reference" });
      words.forEach((word, line) => {
        items.push({ kind: "text", x: drawBox.x + drawBox.w / 2, y: drawBox.y + boxH / 2 + (line - (words.length - 1) / 2) * lineIn(12), text: word, sizePt: line === 0 ? 12 : DETAIL_BODY_PT, bold: line === 0, anchor: "middle" });
      });
      y = drawBox.y + boxH + 0.3;
    }
    for (const line of block) {
      y += line.gap + lineIn(line.sizePt);
      items.push({ kind: "text", x: left, y, text: line.text, sizePt: line.sizePt, bold: line.bold, anchor: "start" });
    }
  });
  return items;
}
