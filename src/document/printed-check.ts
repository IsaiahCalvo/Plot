import { formatFeetInchesFraction } from "./dimension-format.ts";
import { printedScaleLabel } from "./printed-scale.ts";
import { pageScaleOf, paperDistanceFromUv } from "./scale.ts";
import type { Sheet } from "./sheet.ts";
import type { Underlay } from "./underlay.ts";

/**
 * A Drawing Scale set off a typo (10' typed for a 120' line) prints the plan
 * twelve times off with no word (bughunt 34). When the plan's PDF states its
 * own scale, Set scale shows what that note makes the line, and Issue warns
 * when the two differ by more than PRINTED_TOLERANCE (bughunt 35).
 */
export const PRINTED_TOLERANCE = 0.1;

/** PDF user units are points: 72 to the inch on the architect's paper. */
const PDF_UNITS_PER_IN = 72;

/** The plan's own scale note as canvas inches per real inch, where the page sits now. Null when the page states none. */
export function printedCanvasScale(underlay: Underlay): number | null {
  const printed = underlay.source.printed;
  if (!printed || underlay.source.kind !== "pdf" || underlay.source.unit !== "pdfUser" || !(underlay.source.width > 0)) return null;
  return (printed * underlay.placement.widthIn) / (underlay.source.width / PDF_UNITS_PER_IN);
}

/** A rough real length: 120' past ten feet, 6'-4" under it. */
export function roughLength(worldIn: number): string {
  return worldIn >= 120 ? `${Math.round(worldIn / 12).toLocaleString("en-US")}'` : formatFeetInchesFraction(worldIn, 1);
}

/** What the plan's own note makes a line `paperIn` canvas inches long. Null when the page states no scale. */
export function printedLength(underlay: Underlay, paperIn: number): string | null {
  const scale = printedCanvasScale(underlay);
  return scale && paperIn > 0 ? roughLength(paperIn / scale) : null;
}

/** The Calibrate card's line: "The plan says 1/4" = 1'-0", so this line is about 120'." */
export function printedLineNote(underlay: Underlay, paperIn: number): string | null {
  const length = printedLength(underlay, paperIn);
  return length && underlay.source.printed ? `The plan says ${printedScaleLabel(underlay.source.printed)}, so this line is about ${length}.` : null;
}

/** True when a scale of `paperInPerWorldIn` is off the plan's own note by more than the tolerance. */
export function offPrinted(underlay: Underlay, paperInPerWorldIn: number): boolean {
  const printed = printedCanvasScale(underlay);
  return printed !== null && paperInPerWorldIn > 0 && Math.abs(paperInPerWorldIn / printed - 1) > PRINTED_TOLERANCE;
}

export type ScaleOffPrinted = {
  /** The plan's own note, in its words: 1/4" = 1'-0". */
  readonly printed: string;
  /** The line the scale was set on, as the Drawing Scale reads it. */
  readonly typed: string;
  /** The same line, as the plan's own note reads it. */
  readonly byPrinted: string;
};

/** The Sheet's Drawing Scale against its plan's own note; null when they agree or the page states none. */
export function scaleOffPrinted(sheet: Pick<Sheet, "viewport">): ScaleOffPrinted | null {
  const underlay = sheet.viewport.underlay;
  const scale = underlay ? pageScaleOf(underlay) : null;
  if (!underlay || !scale || !underlay.source.printed || !offPrinted(underlay, scale.paperInPerWorldIn)) return null;
  const paper = paperDistanceFromUv(scale.a, scale.b, underlay.placement);
  const byPrinted = printedLength(underlay, paper);
  if (!byPrinted) return null;
  return { printed: printedScaleLabel(underlay.source.printed), typed: roughLength(paper / scale.paperInPerWorldIn), byPrinted };
}
