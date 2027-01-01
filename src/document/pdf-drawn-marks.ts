import { shownPageBox } from "./pdf-page-box.ts";
import { decodePDFRawStream, PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFStream, type PDFDocument } from "pdf-lib";
import { contentOps, latin1Bytes, latin1Text, type ContentOp } from "./pdf-content-ops.ts";
import { ContentState, IDENTITY, sameShape, times, type Box, type Matrix } from "./pdf-content-state.ts";

/**
 * The Plan marks Layer (KAL-685): a flattened Visio or marked-up plan is a floor plan picture with an old set's
 * symbols, tags, arrows and notes drawn over it as colored shapes and words. Turning the Layer off takes out
 * every word, every colored line or fill, and the gray outline or white fill drawn as the other half of a
 * colored shape. Pictures stay, and so do gray and black lines on their own: a wing the Visio author traced in
 * lines (Bellmawr Park, input page 4) is still plan. A page whose largest picture covers less than a seventh of
 * it (an all-line CAD plan with a logo) is left as it is: its lines and words are the plan. Clipping paths stay.
 */

/** The share of the page the largest picture must cover for its page to count as a picture plan. */
const PICTURE_SHARE = 0.15;
/** A picture under this share of the page, over the floor plan picture, is a pasted mark (an arrow, a word). */
const STAMP_SHARE = 0.005;
const FILLS = new Set(["f", "F", "f*"]);
const STROKES = new Set(["S", "s"]);
const BOTH = new Set(["B", "B*", "b", "b*"]);
const WORDS = new Set(["Tj", "TJ", "'", "\""]);

function streamText(stream: PDFStream): string | null {
  try {
    return latin1Text(stream instanceof PDFRawStream ? decodePDFRawStream(stream).decode() : stream.getContents());
  } catch {
    return null;
  }
}

type Form = { readonly ref: PDFRef; readonly stream: PDFStream; readonly text: string; readonly matrix: Matrix; readonly resources: PDFDict | undefined };

function formOf(doc: PDFDocument, resources: PDFDict | undefined, name: string): Form | "image" | null {
  const xobjects = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  const ref = xobjects?.get(PDFName.of(name));
  const stream = ref instanceof PDFRef ? doc.context.lookup(ref) : null;
  if (!(ref instanceof PDFRef) || !(stream instanceof PDFStream)) return null;
  const subtype = stream.dict.lookupMaybe(PDFName.of("Subtype"), PDFName)?.asString();
  if (subtype === "/Image") return "image";
  if (subtype !== "/Form") return null;
  const text = streamText(stream);
  if (text === null) return null;
  const m = stream.dict.lookupMaybe(PDFName.of("Matrix"), PDFArray)?.asArray().map((item) => (item instanceof PDFNumber ? item.asNumber() : Number.NaN));
  const matrix = m && m.length === 6 && m.every(Number.isFinite) ? (m as unknown as Matrix) : IDENTITY;
  return { ref, stream, text, matrix, resources: stream.dict.lookupMaybe(PDFName.of("Resources"), PDFDict) ?? resources };
}

/** What a walk does at each operator: its running number across forms, and the operator's place. */
type Visit = {
  image?(seq: number, area: number, box: Box): void;
  /** A paint: its path's box and whether the ink it uses is colored. */
  paint?(seq: number, box: Box | null, colored: boolean): void;
  /** Swap a whole operator; return null to keep it. */
  swap?(seq: number, op: ContentOp): string | null;
  /** A form drawn again with this text in place of its own; returns the name to draw it by. */
  form?(form: Form, text: string, resources: PDFDict | undefined): string;
};

/** Runs over one stream's operators, into forms, numbering every operator in drawing order. The new text, or null when nothing changed. */
function walk(doc: PDFDocument, text: string, resources: PDFDict | undefined, start: Matrix, counter: { seq: number }, visit: Visit, depth = 0): string | null {
  const state = new ContentState(start);
  const parts: string[] = [];
  let at = 0;
  let changed = false;
  for (const op of contentOps(text)) {
    const seq = (counter.seq += 1);
    state.read(op);
    if (op.op === "BI") visit.image?.(seq, state.area, state.unitBox);
    else if (op.op === "n") state.endPath();
    else if (FILLS.has(op.op) || STROKES.has(op.op) || BOTH.has(op.op)) {
      const ink = (FILLS.has(op.op) && state.fillColored) || (STROKES.has(op.op) && state.strokeColored) || (BOTH.has(op.op) && (state.fillColored || state.strokeColored));
      visit.paint?.(seq, state.box, ink);
      state.endPath();
    } else if (op.op === "Do" && op.args[0]?.kind === "name") {
      const form = formOf(doc, resources, op.args[0].value);
      if (form === "image") visit.image?.(seq, state.area, state.unitBox);
      else if (form && depth < 12) {
        const inner = walk(doc, form.text, form.resources, times(form.matrix, state.ctm), counter, visit, depth + 1);
        if (inner !== null && visit.form) {
          parts.push(text.slice(at, op.start), `/${visit.form(form, inner, resources)} Do`);
          at = op.end;
          changed = true;
        }
      }
      if (form !== "image") continue;
    }
    const swapped = visit.swap?.(seq, op) ?? null;
    if (swapped !== null) {
      parts.push(text.slice(at, op.start), swapped);
      at = op.end;
      changed = true;
    }
  }
  if (!changed) return null;
  parts.push(text.slice(at));
  return parts.join("");
}

export function pageText(doc: PDFDocument, contents: unknown): string | null {
  const one = contents instanceof PDFRef ? doc.context.lookup(contents) : contents;
  if (one instanceof PDFStream) return streamText(one);
  if (!(one instanceof PDFArray)) return null;
  const parts: string[] = [];
  for (const item of one.asArray()) {
    const stream = item instanceof PDFRef ? doc.context.lookup(item) : item;
    const text = stream instanceof PDFStream ? streamText(stream) : null;
    if (text === null) return null;
    parts.push(text);
  }
  return parts.join("\n");
}

export type DrawnMarks = {
  /** How many lines, fills and words over the floor plan picture are taken out (or would be). */
  readonly hidden: number;
  /** False when the page has no picture big enough to be its floor plan: nothing is taken out. */
  readonly picture: boolean;
};

/**
 * Takes the lines, fills and words drawn over the page's floor plan picture out of that page, in place.
 * `count` only counts them and leaves the page as it was.
 */
export function hideDrawnMarks(doc: PDFDocument, pageIndex: number, count = false): DrawnMarks {
  const page = doc.getPage(pageIndex);
  const text = pageText(doc, page.node.get(PDFName.of("Contents")));
  if (text === null) return { hidden: 0, picture: false };
  const resources = page.node.Resources();
  const images: { seq: number; area: number; box: Box }[] = [];
  const paints: { seq: number; box: Box | null; colored: boolean }[] = [];
  walk(doc, text, resources, IDENTITY, { seq: 0 }, { image: (seq, area, box) => images.push({ seq, area, box }), paint: (seq, box, colored) => paints.push({ seq, box, colored }) });
  const { width, height } = shownPageBox(page);
  const plan = images.reduce<(typeof images)[number] | null>((best, image) => (!best || image.area > best.area ? image : best), null);
  if (!plan || plan.area < PICTURE_SHARE * width * height) return { hidden: 0, picture: false };
  // A small picture pasted over the plan is a mark too: Bellmawr's arrows and "IDF" words are pictures. Logos
  // and the aerial sit off the plan, or are larger, and stay.
  const over = (b: Box): boolean => b.x0 < plan.box.x1 && b.x1 > plan.box.x0 && b.y0 < plan.box.y1 && b.y1 > plan.box.y0;
  const stamps = new Set(images.filter((image) => image !== plan && image.area < STAMP_SHARE * width * height && over(image.box)).map((image) => image.seq));
  // A colored shape goes, and so does the gray outline or white fill drawn as its other half just before or after it.
  const gone = new Set<number>();
  paints.forEach((paint, index) => {
    const before = paints[index - 1];
    const after = paints[index + 1];
    if (paint.colored || (before?.colored && sameShape(before.box, paint.box)) || (after?.colored && sameShape(after.box, paint.box))) gone.add(paint.seq);
  });
  let hidden = 0;
  let made = 0;
  const visit: Visit = {
    swap: (seq, op) => {
      if (gone.has(seq)) { hidden += 1; return "n"; }
      if (stamps.has(seq)) { hidden += 1; return ""; }
      if (WORDS.has(op.op) || op.op === "sh") { hidden += 1; return ""; }
      return null;
    },
    form: (form, inner, owner) => {
      const name = `PlotPM${(made += 1)}`;
      if (!count && owner) {
        const copy = doc.context.flateStream(latin1Bytes(inner));
        for (const [key, value] of form.stream.dict.entries()) {
          const k = key.asString();
          if (k !== "/Length" && k !== "/Filter" && k !== "/DecodeParms") copy.dict.set(key, value);
        }
        owner.lookup(PDFName.of("XObject"), PDFDict).set(PDFName.of(name), doc.context.register(copy));
      }
      return name;
    },
  };
  const next = walk(doc, text, resources, IDENTITY, { seq: 0 }, visit);
  if (next !== null && !count) page.node.set(PDFName.of("Contents"), doc.context.register(doc.context.flateStream(latin1Bytes(next))));
  return { hidden, picture: true };
}
