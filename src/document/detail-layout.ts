import { othersRowWords } from "./lock-others.ts";
import { canvasPt, LINE as LINE_PT, PAGE_DRAWING_SCALE, sheetIn, titleBaselineIn, TYPE } from "./paper-tokens.ts";
import type { JobHeights } from "./mounting-heights.ts";
import type { ScheduleItem } from "./set-schedules/layout.ts";
import type { CableType } from "./cable-types.ts";
import { cableSpecText } from "./device-links.ts";
import { boldWidthIn, wrapRegularText } from "./print-text.ts";
import { generatedColumn, type GeneratedColumn } from "./typical-drawing.ts";
import { SIDE_GAP_IN, sideBySideScale, splitColumn } from "./detail-bands.ts";
import { partFlagWords, partQty, typicalHeading, typicalLabel, type Typical, type TypicalImage } from "./typicals.ts";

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

/**
 * The most a detail alone on its Sheet grows. At the usual cap one door detail
 * drew in the middle 60% of the paper with a quarter of the page blank under it
 * (week-two walk, Elm Street L01); Schneider's one-detail pages fill theirs.
 * Body words near 6.9 pt on 11x17, still one size on the Sheet.
 */
export const LONE_DETAIL_SCALE = 3;

/**
 * The scale at which a generated detail's body words print at Schneider's
 * 5.04 pt on 11x17: its drawing sets them at 5.04 drawing points, so this is
 * the canvas's 24/11. Below it the words print smaller (height-bound columns,
 * PLOT-11x17.md "Detail body words").
 */
export const SCHNEIDER_BODY_SCALE = PAGE_DRAWING_SCALE;

/**
 * The scale under which a generated detail's body words print under 4.5 pt on
 * 11x17 (1/8 in on Arch D), the floor for text on a drawing (Los Alamos CAD
 * manual CSM200 212.1D; handoff beat-schneider.md, item 3).
 */
export const FLOOR_BODY_SCALE = SCHNEIDER_BODY_SCALE * (4.51 / 5.04);

/**
 * Details that each stop above this share of their Sheet's height leave it
 * mostly blank (two wireless door types in the top third of Hillsdale L03,
 * look pass 8). Such a Sheet grows them to the lone detail's size.
 */
const SHORT_SHARE = 0.5;

/** A stack narrower than this share of its Sheet reads as a tall, narrow strip. */
const NARROW_SHARE = 0.4;

export type DetailItem =
  | { readonly kind: "rule"; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number }
  | { readonly kind: "text"; readonly x: number; readonly y: number; readonly text: string; readonly sizePt: number; readonly bold: boolean; readonly anchor: "start" | "middle" }
  | { readonly kind: "image"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly image: TypicalImage; readonly typicalId: string }
  | { readonly kind: "box"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly dashed: boolean }
  /** Set schedules that share the Sheet (G's Enclosure Schedule leads the short G schedules), as they print on their own Sheets, in Viewport inches. */
  | { readonly kind: "schedule"; readonly items: readonly ScheduleItem[] }
  /** A generated drawing: paper = (x, y) + (drawing point - column.box corner) * scale. Vector, never a picture. */
  | { readonly kind: "generated"; readonly x: number; readonly y: number; readonly scale: number; readonly column: GeneratedColumn; readonly typicalId: string };

/** The words a column prints when its Typical has no drawing yet, so the set still issues. */
export const TO_BE_ISSUED = "Typical to be issued";

/** Schneider's detail titles, 9.96 pt bold on 11x17 (canvas points). */
export const DETAIL_TITLE_PT = canvasPt(TYPE.drawingTitle);
/** The first title line's baseline: the one title band (`titleBaselineIn`, UI audit 4). */
const TITLE_BASELINE_IN = titleBaselineIn(TYPE.drawingTitle);
/** The rule between detail columns: Schneider's 0.5 pt on his L Sheets (11x17). */
export const DETAIL_RULE_IN = sheetIn(LINE_PT.deviceBody);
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
      // A row by others is no allowance, whatever its words kept (lock-others.ts).
      add(`${part.key}. ${partQty(part) > 1 ? `(${partQty(part)}) ` : ""}${othersRowWords(part).description || "Part"}${product ? `, ${product}` : ""}${part.byOthers && !/\(by others\)/i.test(part.description ?? "") ? " (by others)" : ""}${partQty(part) === 0 ? " (not used)" : partFlagWords(part)}`);
    }
  }
  const op = typical.operation;
  if (op.ingress || op.egress || op.fireAlarm) {
    add(`${typicalLabel(typical)} Operation`, true, 0.12);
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

/**
 * A title too long for its column breaks after its colon first, so the
 * Schneider part ("Door Type A5 Layout and Wiring:") stands on its own line
 * and the subtitle under it, never one stray word ("Sensor") on line two.
 */
function titleLinesOf(typical: Typical, inner: number, split = false): string[] {
  const heading = typicalHeading(typical);
  if (!split && boldWidthIn(heading, DETAIL_TITLE_PT) <= inner) return [heading];
  const colon = heading.indexOf(": ");
  const parts = colon > 0 ? [heading.slice(0, colon + 1), heading.slice(colon + 2)] : [heading];
  return parts.flatMap((part) => (boldWidthIn(part, DETAIL_TITLE_PT) <= inner ? [part] : atComma(part, inner) ?? noOrphan(wrapRegularText(part, inner * 0.92, DETAIL_TITLE_PT))));
}

/**
 * A subtitle too long for one line breaks after the comma nearest its middle when both
 * halves fit ("Verkada Main-Entrance Intercom Door," over "Electric Strike, REX Motion
 * Sensor"), so a list of parts never splits inside a part ("REX" over "Motion Sensor").
 */
function atComma(part: string, inner: number): string[] | null {
  const cuts = [...part.matchAll(/, /g)].map((match) => match.index ?? -1).filter((at) => at > 0);
  const fits = cuts
    .map((at) => [part.slice(0, at + 1), part.slice(at + 2)] as const)
    .filter((pair) => pair.every((line) => boldWidthIn(line, DETAIL_TITLE_PT) <= inner * 0.92));
  if (fits.length === 0) return null;
  const best = fits.reduce((a, b) => (Math.abs(a[0].length - a[1].length) <= Math.abs(b[0].length - b[1].length) ? a : b));
  return [...best];
}

/** A wrapped title never leaves one word alone on its last line: the word before it comes down too. */
function noOrphan(lines: string[]): string[] {
  if (lines.length < 2 || lines.at(-1)!.trim().includes(" ")) return lines;
  const before = lines.at(-2)!.trim().split(" ");
  if (before.length < 2) return lines;
  const moved = before.pop()!;
  return [...lines.slice(0, -2), before.join(" "), `${moved} ${lines.at(-1)!.trim()}`];
}

/**
 * Where every column's drawing starts, in Sheet inches: under the tallest
 * title on the Sheet, so drawings side by side start on one line (SE-011 L01)
 * even when one title takes two lines.
 */
function drawingTopOf(titleRows: number): number {
  // 0.25 in under the last title's baseline, as before the titles moved up to the band (UI audit 5).
  return TITLE_BASELINE_IN + (titleRows - 1) * lineIn(DETAIL_TITLE_PT) + 0.25;
}

/**
 * How one generated detail sits in a column `inner` wide and `tall` high:
 * stacked, or cut at its widest clear band with the halves side by side.
 * Side by side wins when the stack is too tall for Schneider's 5.04 pt body
 * words and the halves print bigger (T1's W1, 2026-10-04; the pole camera
 * beside N1 on O01, UI audit 20), or, alone on its Sheet, when the stack
 * would be a thin strip down the page. `box` is the drawing's size in its own
 * units, `fixed` the paper between the halves.
 */
export function fitColumn(column: GeneratedColumn, inner: number, tall: number, alone: boolean, most = MAX_DETAIL_SCALE): { scale: number; box: { w: number; h: number }; fixed: number; halves: readonly [GeneratedColumn, GeneratedColumn] | null } {
  const box = column.box;
  const scale = Math.min(inner / box.w, tall / box.h, most);
  const halves = scale < SCHNEIDER_BODY_SCALE * 0.999 || alone ? splitColumn(column) : null;
  if (halves) {
    const side = sideBySideScale(halves, inner, tall, most);
    const short = scale < SCHNEIDER_BODY_SCALE * 0.999 && side > scale * 1.02;
    const narrow = alone && box.w * scale < inner * NARROW_SHARE;
    if (side >= scale * 0.999 && (narrow || short)) {
      return { scale: side, box: { w: halves[0].box.w + halves[1].box.w, h: Math.max(halves[0].box.h, halves[1].box.h) }, fixed: SIDE_GAP_IN, halves };
    }
  }
  return { scale, box: { w: box.w, h: box.h }, fixed: 0, halves: null };
}

/** Equal-column scales this far apart (largest over smallest) make a Sheet read as two type sizes. */
const SCALE_SPREAD = 1.1;

/** A stacked row over the 4.5 pt floor by less than this is cut when cutting prints it this much larger. */
const NEAR_FLOOR = 1.03;
const FLOOR_SPREAD = 1.05;

export type DetailColumns = {
  /** Each column's left and right edge, in Viewport inches. */
  readonly edges: readonly (readonly [number, number])[];
  /** One scale every generated drawing on the Sheet prints at; null when each fits its own column. */
  readonly scale: number | null;
  /** Every detail prints stacked, none cut in two side by side. */
  readonly stacked?: true;
};

/**
 * The columns of a detail Sheet. Equal by default. When every column holds a
 * generated drawing and their scales would differ (N1's two mounting views
 * side by side print smaller than N4's one view beside it), each column takes
 * the width its drawing needs at one shared scale, so every detail on the
 * Sheet prints its words at one size, as Schneider's do (fidelity round 5).
 */
export function detailColumns(input: {
  readonly typicals: readonly Typical[];
  readonly heights?: JobHeights;
  readonly columns: number;
  readonly w: number;
  readonly h: number;
}): DetailColumns {
  const count = Math.max(1, input.columns);
  const colW = input.w / count;
  const equal: DetailColumns = { edges: Array.from({ length: count }, (_, k) => [k * colW, (k + 1) * colW] as const), scale: null };
  if (count < 2 || input.typicals.length !== count) return equal;
  const inner = colW - PAD_IN * 2;
  const top = drawingTopOf(Math.max(...input.typicals.map((typical) => titleLinesOf(typical, inner).length)));
  const tall = Math.max(0.5, input.h - PAD_IN - top);
  const fits = input.typicals.map((typical) => {
    const generated = generatedColumn(typical, input.heights);
    if (!generated?.ok) return null;
    const fit = fitColumn(generated.column, inner, tall, false);
    return { own: fit.scale, ways: columnWays(generated.column, fit), stack: { w: generated.column.box.w, h: generated.column.box.h, fixed: 0 } };
  });
  if (fits.some((fit) => fit === null)) return equal;
  const sure = fits as { own: number; ways: readonly ColumnWay[]; stack: ColumnWay }[];
  const owns = sure.map((fit) => fit.own);
  const least = Math.min(...owns);
  // Every way to set the columns, each stacked or cut in two side by side (UI audit 21): a tall door
  // detail cut in two and given the width it needs lets L01 print at 5.04 pt beside a narrow one.
  const room = input.w - PAD_IN * 2 * count;
  // Every detail short: none has wiring to cut beside its views, so the row grows as one, stacked.
  if (sure.every((fit) => fit.stack.h * MAX_DETAIL_SCALE < tall * SHORT_SHARE)) {
    const grown = bestWays(sure.map((fit) => [fit.stack]), room, tall, LONE_DETAIL_SCALE);
    if (grown.scale > MAX_DETAIL_SCALE * 1.02) return { ...waysEdges(grown, input.w, count), stacked: true };
  }
  const best = bestWays(sure.map((fit) => fit.ways), room, tall);
  // SE-011 stacks every detail, views over the wiring, on all eight L Sheets, sizing its columns to them.
  // A cut detail beside stacked ones reads as another kind of drawing (L01's A2 beside A1, Schneider
  // comparison 2026-11-03), so the row stays stacked unless cutting prints it a tenth larger or more.
  const cuts = best.ways.some((way) => way.fixed > 0) || sure.some((fit) => fit.ways[0]!.fixed > 0);
  if (cuts) {
    const stacked = bestWays(sure.map((fit) => [fit.stack]), room, tall);
    // A stacked row just over the 4.5 pt floor gives way sooner: Davion's two door contact details printed
    // 4.55 pt down two thin strips where cutting the tall one prints 4.86 pt across the Sheet (look pass 11).
    // A row under the floor keeps the tenth, so its details still take a Sheet each (detail-sheets.ts).
    const nearFloor = stacked.scale >= FLOOR_BODY_SCALE * 0.999 && stacked.scale < FLOOR_BODY_SCALE * NEAR_FLOOR;
    const spread = nearFloor ? FLOOR_SPREAD : SCALE_SPREAD;
    if (stacked.scale * spread >= best.scale) return { ...waysEdges(stacked, input.w, count), stacked: true };
  }
  if (Math.max(...owns) / least < SCALE_SPREAD && best.scale <= least * 1.02) return equal;
  // The shared scale is the smallest column's own (a tall detail sets it): equal columns hold every
  // drawing at it, so the Sheet still prints one scale. L01 printed 11.3, 10.6 and 9.1 pt words (UI audit 3).
  if (best.scale <= least * 1.001) return { edges: equal.edges, scale: least };
  return waysEdges(best, input.w, count);
}

/** Columns as wide as their drawings at the one scale; the paper left over goes to every column alike, so the drawings keep their gaps. */
function waysEdges(best: { scale: number; ways: readonly ColumnWay[] }, w: number, count: number): DetailColumns {
  const scale = best.scale;
  const spare = (w - best.ways.reduce((sum, way) => sum + way.w * scale + way.fixed + PAD_IN * 2, 0)) / count;
  let x = 0;
  const edges = best.ways.map((way) => {
    const left = x;
    x += way.w * scale + way.fixed + PAD_IN * 2 + spare;
    return [left, x] as const;
  });
  return { edges, scale };
}

/** One way to set a generated detail in its column: its drawing's size and the paper between halves. */
type ColumnWay = { readonly w: number; readonly h: number; readonly fixed: number };

function columnWays(column: GeneratedColumn, fit: ReturnType<typeof fitColumn>): ColumnWay[] {
  const ways: ColumnWay[] = [{ w: fit.box.w, h: fit.box.h, fixed: fit.fixed }];
  if (fit.halves || fit.scale >= SCHNEIDER_BODY_SCALE * 0.999) return ways;
  const halves = splitColumn(column);
  if (halves) ways.push({ w: halves[0].box.w + halves[1].box.w, h: Math.max(halves[0].box.h, halves[1].box.h), fixed: SIDE_GAP_IN });
  return ways;
}

/** The ways that print every column at the largest one scale, in `room` inches of drawing width. */
function bestWays(options: readonly (readonly ColumnWay[])[], room: number, tall: number, most = MAX_DETAIL_SCALE): { scale: number; ways: readonly ColumnWay[] } {
  let best: { scale: number; ways: readonly ColumnWay[] } = { scale: 0, ways: options.map((ways) => ways[0]!) };
  const walk = (index: number, chosen: ColumnWay[]): void => {
    if (index === options.length) {
      const widths = chosen.reduce((sum, way) => sum + way.w, 0);
      const fixed = chosen.reduce((sum, way) => sum + way.fixed, 0);
      const scale = Math.min((room - fixed) / widths, ...chosen.map((way) => tall / way.h), most);
      if (scale > best.scale * 1.001) best = { scale, ways: [...chosen] };
      return;
    }
    for (const way of options[index]!) walk(index + 1, [...chosen, way]);
  };
  walk(0, []);
  return best;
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
  const layout = detailColumns(input);
  for (const [x] of layout.edges.slice(1)) {
    items.push({ kind: "rule", x1: x, y1: PAD_IN, x2: x, y2: input.h - PAD_IN });
  }
  const alone = input.typicals.length === 1 && input.columns === 1;
  const shared = layout.scale ?? (alone ? LONE_DETAIL_SCALE : MAX_DETAIL_SCALE);
  const colW = input.w / Math.max(1, input.columns);
  const edgeOf = (index: number): readonly [number, number] => layout.edges[index] ?? [index * colW, (index + 1) * colW];
  const innerOf = (index: number): number => edgeOf(index)[1] - edgeOf(index)[0] - PAD_IN * 2;
  // Once one title on the Sheet breaks after its colon, every title does, so the row reads as one set of
  // two-line titles, not one long line beside two short ones (UI audit 2).
  const split = input.typicals.some((typical, index) => titleLinesOf(typical, innerOf(index)).length > 1);
  const titlesOf = (typical: Typical, index: number): string[] => titleLinesOf(typical, innerOf(index), split);
  const top = drawingTopOf(Math.max(1, ...input.typicals.map((typical, index) => titlesOf(typical, index).length)));
  input.typicals.forEach((typical, index) => {
    const [x0, x1] = edgeOf(index);
    const left = x0 + PAD_IN;
    const inner = x1 - x0 - PAD_IN * 2;
    // The title, bold and centred, wrapped when a subtitle makes it long. Its first line sits on the one
    // title band every page shares (UI audit 4); the drawing starts under the tallest title (UI audit 5).
    const heading = typicalHeading(typical);
    let y = TITLE_BASELINE_IN - lineIn(DETAIL_TITLE_PT);
    for (const line of titlesOf(typical, index)) {
      y += lineIn(DETAIL_TITLE_PT);
      items.push({ kind: "text", x: left + inner / 2, y, text: line, sizePt: DETAIL_TITLE_PT, bold: true, anchor: "middle" });
    }
    y = top;
    const generated = generatedColumn(typical, input.heights);
    if (generated?.ok) {
      // The generated column already carries its keyed list, operation and wiring.
      const box = generated.column.box;
      const tall = Math.max(0.5, input.h - PAD_IN - y);
      const scale = Math.min(inner / box.w, tall / box.h, shared);
      // A tall stack beside its neighbours, or a thin strip alone: the mounting view beside the wiring (fitColumn).
      const fit = fitColumn(generated.column, inner, tall, alone, shared);
      // A column widened for its halves (detailColumns) stands them side by side at the Sheet's one scale.
      const cut = !layout.stacked && !fit.halves && scale < shared * 0.999 ? splitColumn(generated.column) : null;
      const halves = layout.stacked ? null : (fit.halves ?? (cut && sideBySideScale(cut, inner, tall, MAX_DETAIL_SCALE) >= shared * 0.999 ? cut : null));
      if (halves) {
        const side = fit.halves ? Math.min(fit.scale, shared) : shared;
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

/**
 * The scale the smallest drawing on a detail Sheet prints at, `columns` wide
 * (Infinity when none is generated): what `detailPages` reads to keep a
 * Sheet's words at Schneider's 5.04 pt (UI audit 21).
 */
export function detailSheetScale(typicals: readonly Typical[], columns: number, w: number, h: number): number {
  // Paging asks for every Sheet on every edit; the drawings' own hashes key the answer, so it is worked out once.
  const key = [columns, w, h, ...typicals.map((t) => `${generatedColumn(t)?.ok ? (generatedColumn(t) as { column: GeneratedColumn }).column.hash : t.id}|${typicalHeading(t)}`)].join("~");
  const seen = sheetScales.get(key);
  if (seen !== undefined) return seen;
  const scale = sheetScaleOf(typicals, columns, w, h);
  sheetScales.set(key, scale);
  if (sheetScales.size > 500) sheetScales.delete(sheetScales.keys().next().value!);
  return scale;
}

const sheetScales = new Map<string, number>();

function sheetScaleOf(typicals: readonly Typical[], columns: number, w: number, h: number): number {
  const scales = detailItems({ typicals, cableTypes: [], columns, w, h }).flatMap((item) => (item.kind === "generated" ? [item.scale] : []));
  return scales.length > 0 ? Math.min(...scales) : Number.POSITIVE_INFINITY;
}
