import type { Sheet } from "./sheet.ts";
import { decimalFractions, straightQuotes } from "./dimension-format.ts";
import type { ScaleUv, Underlay, UnderlayKind, UnderlayPageScale, UnderlayPlacement, UnderlaySource } from "./underlay.ts";

export type { ScaleUv, UnderlayPageScale } from "./underlay.ts";

export type ScalePoint = {
  readonly xIn: number;
  readonly yIn: number;
};

export type ScaleApplyScope =
  | { readonly kind: "thisPage" }
  | { readonly kind: "allPages" }
  | { readonly kind: "range"; readonly from: number; readonly to: number };

export type CalibrateDrawingScaleInput = {
  readonly a: ScalePoint;
  readonly b: ScalePoint;
  readonly length: string;
  readonly apply: ScaleApplyScope;
  /**
   * A standard scale to snap to (paper inches per real inch). The Underlay is
   * resized about the middle of the two picked points so the measured length
   * reads exactly at that scale, the way a real set is drawn.
   */
  readonly snapTo?: number;
  /**
   * Where a snap resizes the plan about, when not the middle of the picked points. The desk gives the
   * plan's own middle, so a plan centred in its Viewport stays centred (hard walk 2026-11-10).
   */
  readonly snapAbout?: ScalePoint;
};

/** The point a snap resizes the plan about. */
export function snapPivot(input: Pick<CalibrateDrawingScaleInput, "a" | "b" | "snapAbout">): ScalePoint {
  return input.snapAbout ?? { xIn: (input.a.xIn + input.b.xIn) / 2, yIn: (input.a.yIn + input.b.yIn) / 2 };
}

export type CalibratedScale = {
  readonly label: string;
  readonly paperInPerWorldIn: number;
  readonly worldInches: number;
  readonly pages: readonly number[];
  readonly a: ScaleUv;
  readonly b: ScaleUv;
};

const MIN_PAPER_DISTANCE_IN = 1e-4;
/**
 * A standard scale's name prints only when the plan's scale matches it within
 * 0.2 %, on 11x17 as on Arch D (ruling 2026-10-06): 2.5 % let a plan at
 * 1" = 16'-4" read 1/16" = 1'-0", which a scale rule shows is wrong. Off
 * every standard scale, the words are the exact architectural scale.
 */
const SCALE_MATCH = 0.002;
/** An architect's own page, read from its words or measured: the nearest standard name within 2.5 %. */
const PAGE_MATCH = 0.025;

/**
 * A Drawing Scale is stated for the printed 11x17 sheet (Isaiah, 2026-10-04:
 * 11x17 is the layout size). Plot keeps paper inches on the 36 x 24 canvas,
 * which prints at 11/24 on 11x17, so a scale that reads 1/16" = 1'-0" on 11x17
 * is 24/11 times that in canvas inches. `paperInPerWorldIn` everywhere in Plot
 * is canvas inches; these tables hold the printed values and convert.
 */
const CANVAS_PER_PRINTED_11X17 = 24 / 11;

/** The printed scale on a paper (paper inches per real inch) for a canvas scale. */
export function printedScaleOn(paperInPerWorldIn: number, paper: "half" | "arch-d" = "half"): number {
  return paperInPerWorldIn / canvasPerPrinted(paper);
}

/** The Drawing Scale's words for the paper the set prints on: true on that paper. */
export function scaleLabelOnPaper(paperInPerWorldIn: number, paper: "half" | "arch-d" = "half"): string {
  // A standard name must match closely on either paper: 1" = 9'-9" never reads 1" = 10'-0".
  return formatPrintedScale(printedScaleOn(paperInPerWorldIn, paper), SCALE_MATCH);
}

/**
 * The scales Plot offers for a plan. Floor plans: 1/16, 3/32, 1/8, 3/16, 1/4 and 3/8 in to the foot
 * (LANL CAD Standards Manual CSM200 R5.2, 207.2; the faces of an architect's rule), and the detail scales
 * above them. 3/64" stays: it is 3/32" at half size, and Schneider prints it on 11x17 (Project Galaxy,
 * 48 plan titles). 1/32" is in no source and no Schneider set, so it is named for an old job but never
 * offered: a plan that small takes an engineer's scale, 1" = 30'-0" or 1" = 40'-0" (2026-11-10).
 */
const NAMED_ONLY_SCALES: { readonly label: string; readonly printed: number }[] = [{ label: `1/32" = 1'-0"`, printed: 1 / 32 / 12 }];

const PRINTED_ARCH_SCALES: { readonly label: string; readonly printed: number }[] = [
  { label: `3/64" = 1'-0"`, printed: 3 / 64 / 12 },
  { label: `1/16" = 1'-0"`, printed: 1 / 16 / 12 },
  { label: `3/32" = 1'-0"`, printed: 3 / 32 / 12 },
  { label: `1/8" = 1'-0"`, printed: 1 / 8 / 12 },
  { label: `3/16" = 1'-0"`, printed: 3 / 16 / 12 },
  { label: `1/4" = 1'-0"`, printed: 1 / 4 / 12 },
  { label: `3/8" = 1'-0"`, printed: 3 / 8 / 12 },
  { label: `1/2" = 1'-0"`, printed: 1 / 2 / 12 },
  { label: `3/4" = 1'-0"`, printed: 3 / 4 / 12 },
  { label: `1" = 1'-0"`, printed: 1 / 12 },
  { label: `1 1/2" = 1'-0"`, printed: 1.5 / 12 },
  { label: `3" = 1'-0"`, printed: 3 / 12 },
];

/** The architectural scales in canvas inches: each reads true on 11x17. */
const ARCH_SCALES: { readonly label: string; readonly paperInPerWorldIn: number }[] = PRINTED_ARCH_SCALES.map((scale) => ({
  label: scale.label,
  paperInPerWorldIn: scale.printed * CANVAS_PER_PRINTED_11X17,
}));

// The engineer's rule's faces, and its faces times ten for a big site: a plant's site plan drawn at
// 1" = 40'-0" on a 42 x 30 sheet fits no Viewport at 1" = 100'-0" (bughunt 21).
// 80 is not a face of the rule, but site plans are drawn at 1" = 80'-0" often enough that refusing it sent a
// site Sheet to 60 or 100 (hub, Nov 12).
const ENGINEERING_FEET = [10, 20, 30, 40, 50, 60, 80, 100, 200, 300, 400, 500, 600] as const;

/**
 * The metric plan scales (ISO 5455's, and 1:250, which 550 Madison's base-building plans print). Offered only
 * with Settings' Units on Metric. No 1:300 or 1:600: those are 1" = 25'-0" and 1" = 50'-0".
 */
const METRIC_RATIOS = [20, 50, 100, 200, 250, 500, 1000, 2000] as const;
/** A metric scale is named only when the plan was set to it: a measured 1" = 8'-4 1/8" stays that. */
const METRIC_MATCH = 1e-5;

/** How far off a standard scale a calibration may be and still be offered it. */
export const SNAP_TOLERANCE = 0.12;

export type StandardScale = { readonly label: string; readonly paperInPerWorldIn: number };

/** Canvas inches per printed inch on a paper: 24/11 on 11x17, 12/11 on Arch D (twice 11x17, S27). */
function canvasPerPrinted(paper: "half" | "arch-d"): number {
  return paper === "half" ? CANVAS_PER_PRINTED_11X17 : CANVAS_PER_PRINTED_11X17 / 2;
}

/**
 * Architectural scales (1/8" = 1'-0" ...), or engineering ones (1" = 20'-0") for site plans, in canvas
 * inches, each true on `paper`: a set issued on Arch D gets 1/8" = 1'-0" on Arch D, not the 11x17 scale
 * blown up to 1" = 3'-8" (Saddle River, S11).
 */
export function standardScales(kind: "architectural" | "engineering" | "metric" = "architectural", paper: "half" | "arch-d" = "half"): readonly StandardScale[] {
  const k = canvasPerPrinted(paper);
  if (kind === "architectural") return paper === "half" ? ARCH_SCALES : PRINTED_ARCH_SCALES.map((scale) => ({ label: scale.label, paperInPerWorldIn: scale.printed * k }));
  if (kind === "metric") return METRIC_RATIOS.map((ratio) => ({ label: `1:${ratio}`, paperInPerWorldIn: k / ratio }));
  return ENGINEERING_FEET.map((feet) => ({ label: `1" = ${feet}'-0"`, paperInPerWorldIn: k / (feet * 12) }));
}

/**
 * The architectural scale nearest a calibrated one, when it is close enough to
 * be what the architect drew and not already a match. Bluebeam and every
 * takeoff tool offer the same short list; a set never prints 1" = 5'-1 3/4".
 */
export function nearestStandardScale(paperInPerWorldIn: number, tolerance = SNAP_TOLERANCE, paper: "half" | "arch-d" = "half", kind: "architectural" | "metric" = "architectural"): StandardScale | null {
  if (!(paperInPerWorldIn > 0) || !Number.isFinite(paperInPerWorldIn)) {
    return null;
  }
  let best: StandardScale | null = null;
  let bestOff = Infinity;
  for (const scale of standardScales(kind, paper)) {
    const off = Math.abs(Math.log(paperInPerWorldIn / scale.paperInPerWorldIn));
    if (off < bestOff) {
      best = scale;
      bestOff = off;
    }
  }
  if (!best || bestOff > Math.log(1 + tolerance) || Math.abs(paperInPerWorldIn - best.paperInPerWorldIn) < 1e-12) {
    return null;
  }
  return best;
}

export function requireFiniteNumber(value: number, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} needs a number.`);
  }
  return value;
}

export function paperDistanceInches(a: ScalePoint, b: ScalePoint): number {
  const dx = requireFiniteNumber(b.xIn, "Second point X") - requireFiniteNumber(a.xIn, "First point X");
  const dy = requireFiniteNumber(b.yIn, "Second point Y") - requireFiniteNumber(a.yIn, "First point Y");
  return Math.hypot(dx, dy);
}

export function viewportToUnderlay(point: ScalePoint, placement: UnderlayPlacement): ScaleUv {
  const width = requireFiniteNumber(placement.widthIn, "Underlay width");
  const height = requireFiniteNumber(placement.heightIn, "Underlay height");
  if (width <= 0 || height <= 0) {
    throw new Error("The floor plan has no size. Place it again.");
  }
  return {
    u: (requireFiniteNumber(point.xIn, "Point X") - placement.xIn) / width,
    v: (requireFiniteNumber(point.yIn, "Point Y") - placement.yIn) / height,
  };
}

export function underlayToViewport(uv: ScaleUv, placement: UnderlayPlacement): ScalePoint {
  return {
    xIn: placement.xIn + uv.u * placement.widthIn,
    yIn: placement.yIn + uv.v * placement.heightIn,
  };
}

export function paperDistanceFromUv(a: ScaleUv, b: ScaleUv, placement: UnderlayPlacement): number {
  return paperDistanceInches(underlayToViewport(a, placement), underlayToViewport(b, placement));
}

export function parseWorldInches(raw: string): number {
  // A tape's fractions (10'-6 1/2", 26'-3/8") read as decimals first (bughunt 10): Set Scale refused them.
  const text = decimalFractions(straightQuotes(raw.trim())).toLowerCase();
  if (text.length === 0) {
    throw new Error("Type a real-world length");
  }

  const feetInches = text.match(
    /^(-?\d+(?:\.\d+)?)\s*(?:'|ft|feet|foot)\s*-?\s*(\d+(?:\.\d+)?)?\s*(?:"|in|inch|inches)?$/,
  );
  if (feetInches) {
    return worldInchesFromParts(Number(feetInches[1]), feetInches[2] === undefined ? 0 : Number(feetInches[2]));
  }

  const inchesOnly = text.match(/^(-?\d+(?:\.\d+)?)\s*(?:"|in|inch|inches)$/);
  if (inchesOnly) {
    return worldInchesFromParts(0, Number(inchesOnly[1]));
  }

  // A plan drawn in metric prints its lengths in it: 10 m, 250 cm, 3000 mm.
  const metric = text.match(/^(-?\d+(?:\.\d+)?)\s*(m|cm|mm|met(?:er|re)s?)$/);
  if (metric) {
    return worldInchesFromParts(0, Number(metric[1]) / (metric[2] === "mm" ? 25.4 : metric[2] === "cm" ? 2.54 : 0.0254));
  }

  const bare = text.match(/^(-?\d+(?:\.\d+)?)$/);
  if (bare) {
    return worldInchesFromParts(Number(bare[1]), 0);
  }

  throw new Error("Type a length such as 20', 10'-6\" or 6 m");
}

function worldInchesFromParts(feet: number, inches: number): number {
  if (!Number.isFinite(feet) || !Number.isFinite(inches)) {
    throw new Error("Type a length such as 20', 10'-6\" or 6 m");
  }
  if (feet < 0 || inches < 0) {
    throw new Error("Type a length above 0");
  }
  const world = feet * 12 + inches;
  if (world <= 0) {
    throw new Error("Type a length above 0");
  }
  if (world > 1e8) {
    throw new Error("That length is too large");
  }
  return world;
}

function formatFeetInches(totalInches: number): string {
  const safe = Math.max(0, totalInches);
  const feet = Math.floor(safe / 12 + 1e-9);
  const inches = safe - feet * 12;
  const rounded = Math.round(inches * 8) / 8;
  const carry = rounded >= 12 - 1e-9;
  const shownFeet = carry ? feet + 1 : feet;
  const shownInches = carry ? 0 : rounded;
  if (Math.abs(shownInches) < 1e-9) {
    return `${shownFeet}'-0"`;
  }
  if (Number.isInteger(shownInches)) {
    return `${shownFeet}'-${shownInches}"`;
  }
  const eighths = Math.round(shownInches * 8);
  const whole = Math.floor(eighths / 8);
  const frac = eighths % 8;
  if (frac === 0) {
    return `${shownFeet}'-${whole}"`;
  }
  const gcd = (left: number, right: number): number => (right === 0 ? left : gcd(right, left % right));
  const divisor = gcd(frac, 8);
  const fraction = `${frac / divisor}/${8 / divisor}`;
  // 26'-0 3/8", as a tape and formatFeetInchesFraction say it: "26'-3/8"" read as 26 feet less 3/8 in (bughunt 10).
  return `${shownFeet}'-${whole} ${fraction}"`;
}

/**
 * A Drawing Scale label saved before the fraction fix (bughunt 10): `1" =
 * 26'-3/8"` reads as 26 feet less 3/8 in, so it becomes `1" = 26'-0 3/8"`, as
 * a tape says it and `formatFeetInches` writes it now. Any other label is
 * kept word for word. Run on every label a PLT brings in.
 */
export function modernScaleLabel(label: string): string {
  return label.replace(/(\d)'-(\d+\/\d+)"/g, `$1'-0 $2"`);
}

/** The Drawing Scale's words on 11x17, the layout paper, for a canvas scale (paper inches per real inch). */
export function formatDrawingScale(paperInPerWorldIn: number): string {
  const ratio = requireFiniteNumber(paperInPerWorldIn, "Drawing Scale");
  if (ratio <= 0) {
    throw new Error("The Drawing Scale needs a number above 0.");
  }
  return formatPrintedScale(printedScaleOn(ratio, "half"));
}

/**
 * The Drawing Scale's words on 11x17 for a canvas scale, named only when a
 * standard scale matches within 0.2 %, so the words read back as the same
 * scale (old jobs' typed scales, old-frame.ts).
 */
export function formatScaleExact(paperInPerWorldIn: number): string {
  return formatPrintedScale(printedScaleOn(requireFiniteNumber(paperInPerWorldIn, "Drawing Scale"), "half"), SCALE_MATCH);
}

/** Words for a printed scale (printed inches per real inch): a standard one by name, else 1" = 17'-5". */
function formatPrintedScale(ratio: number, match = SCALE_MATCH): string {
  for (const scale of [...NAMED_ONLY_SCALES, ...PRINTED_ARCH_SCALES]) {
    if (relativeClose(ratio, scale.printed, match)) {
      return scale.label;
    }
  }
  for (const feet of ENGINEERING_FEET) {
    if (relativeClose(ratio, 1 / (feet * 12), match)) {
      return `1" = ${feet}'-0"`;
    }
  }

  for (const metric of METRIC_RATIOS) {
    if (relativeClose(ratio, 1 / metric, METRIC_MATCH)) return `1:${metric}`;
  }

  const worldInPerPaperIn = 1 / ratio;
  if (ratio >= 1) {
    return `${formatInchCount(ratio)}" = 1"`;
  }
  if (worldInPerPaperIn < 1) {
    return `1" = ${formatInchCount(worldInPerPaperIn)}"`;
  }
  return `1" = ${formatFeetInches(worldInPerPaperIn)}`;
}

function formatInchCount(inches: number): string {
  const safe = Math.max(inches, 1 / 16);
  const sixteenths = Math.max(1, Math.round(safe * 16));
  const whole = Math.floor(sixteenths / 16);
  const frac = sixteenths % 16;
  if (frac === 0) {
    return String(whole || 1);
  }
  const gcd = (left: number, right: number): number => (right === 0 ? left : gcd(right, left % right));
  const divisor = gcd(frac, 16);
  const fraction = `${frac / divisor}/${16 / divisor}`;
  return whole === 0 ? fraction : `${whole} ${fraction}`;
}

function relativeClose(actual: number, expected: number, match = SCALE_MATCH): boolean {
  return Math.abs(actual - expected) / expected <= match;
}

export function resolveScalePages(input: {
  apply: ScaleApplyScope;
  page: number;
  pageCount: number;
  kind: UnderlayKind;
}): number[] {
  const pageCount = requireFiniteNumber(input.pageCount, "Page count");
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new Error("The page count needs a whole number of 1 or more.");
  }
  const page = requireFiniteNumber(input.page, "Underlay page");
  if (!Number.isInteger(page) || page < 1) {
    throw new Error("The page number needs to be 1 or more.");
  }

  if (input.apply.kind === "thisPage") {
    return [page];
  }

  if (input.kind === "image") {
    if (input.apply.kind === "range" && (input.apply.from !== 1 || input.apply.to !== 1)) {
      throw new Error("An image has only one page");
    }
    return [1];
  }

  if (input.apply.kind === "allPages") {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  const from = requireFiniteNumber(input.apply.from, "Range start");
  const to = requireFiniteNumber(input.apply.to, "Range end");
  if (!Number.isInteger(from) || !Number.isInteger(to)) {
    throw new Error("Type a whole-number page range");
  }
  if (from < 1 || to < 1) {
    throw new Error("Start the page range at 1");
  }
  if (to < from) {
    throw new Error("End the page range at or after its start");
  }
  if (from > pageCount) {
    throw new Error(`That PDF has ${pageCount} page${pageCount === 1 ? "" : "s"}`);
  }
  const last = Math.min(to, pageCount);
  return Array.from({ length: last - from + 1 }, (_, index) => from + index);
}

export function sameUnderlaySource(a: UnderlaySource, b: UnderlaySource): boolean {
  return a.kind === b.kind && a.bytesBase64 === b.bytesBase64;
}

export function pageScaleOf(underlay: Underlay, page = underlay.source.page): UnderlayPageScale | null {
  return underlay.pageScales.find((scale) => scale.page === page) ?? null;
}

export function computeCalibration(
  underlay: Underlay,
  input: CalibrateDrawingScaleInput,
): CalibratedScale {
  const a = viewportToUnderlay(input.a, underlay.placement);
  const b = viewportToUnderlay(input.b, underlay.placement);
  const paper = paperDistanceFromUv(a, b, underlay.placement);
  if (paper < MIN_PAPER_DISTANCE_IN) {
    throw new Error("Those two points are the same place");
  }
  const worldInches = parseWorldInches(input.length);
  const snap = input.snapTo !== undefined ? requireFiniteNumber(input.snapTo, "Snap scale") : null;
  if (snap !== null && !(snap > 0)) {
    throw new Error("The snap scale needs a number above 0.");
  }
  const paperInPerWorldIn = snap ?? paper / worldInches;
  const label = formatDrawingScale(paperInPerWorldIn);
  const pages = resolveScalePages({
    apply: input.apply,
    page: underlay.source.page,
    pageCount: underlay.source.pageCount,
    kind: underlay.source.kind,
  });
  return { label, paperInPerWorldIn, worldInches, pages, a, b };
}

export function withPageScales(underlay: Underlay, incoming: readonly UnderlayPageScale[]): Underlay {
  const byPage = new Map(underlay.pageScales.map((scale) => [scale.page, scale]));
  for (const scale of incoming) {
    byPage.set(scale.page, scale);
  }
  return {
    ...underlay,
    pageScales: [...byPage.values()].sort((left, right) => left.page - right.page),
  };
}

export function applyCalibrationToUnderlay(underlay: Underlay, input: CalibrateDrawingScaleInput): {
  underlay: Underlay;
  label: string;
  pages: readonly number[];
} {
  const calibrated = computeCalibration(underlay, input);
  const placed = input.snapTo === undefined ? underlay : snapPlacement(underlay, input, calibrated.paperInPerWorldIn);
  const pageScales = calibrated.pages.map((page) => ({
    page,
    label: calibrated.label,
    paperInPerWorldIn: calibrated.paperInPerWorldIn,
    worldInches: calibrated.worldInches,
    a: calibrated.a,
    b: calibrated.b,
  }));
  return {
    underlay: withPageScales(placed, pageScales),
    label: calibrated.label,
    pages: calibrated.pages,
  };
}

/**
 * Resize the Underlay so the two picked points sit `target` apart per real
 * inch. The middle of the picked line stays where it was, so the part of the
 * plan he was looking at does not jump.
 */
function snapPlacement(underlay: Underlay, input: CalibrateDrawingScaleInput, target: number): Underlay {
  const measured = paperDistanceInches(input.a, input.b) / parseWorldInches(input.length);
  const k = target / measured;
  const pivot = snapPivot(input);
  const p = underlay.placement;
  return {
    ...underlay,
    placement: {
      xIn: pivot.xIn + (p.xIn - pivot.xIn) * k,
      yIn: pivot.yIn + (p.yIn - pivot.yIn) * k,
      widthIn: p.widthIn * k,
      heightIn: p.heightIn * k,
    },
  };
}

/**
 * Paper inches per real inch for a Drawing Scale label, as the title block
 * prints it: 1/8" = 1'-0", 1" = 20'-0", 1" = 5'-6". Null when it is not a scale.
 * The label is read as printed on `paper` (11x17 by default); Plot keeps canvas inches.
 */
export function scaleOfLabel(label: string | null | undefined, paper: "half" | "arch-d" = "half"): number | null {
  const text = label?.trim();
  if (!text) {
    return null;
  }
  const known = [...standardScales("architectural", paper), ...standardScales("engineering", paper)].find((scale) => scale.label === text);
  if (known) {
    return known.paperInPerWorldIn;
  }
  // A metric ratio, as a set drawn in metric prints it: "1:250", "1 : 100" (550 Madison's base-building plans, blind
  // test 6 job 04, title block "1:250"). One unit on the page is that many in the building.
  const ratio = /^1\s*:\s*(\d+(?:\.\d+)?)$/.exec(text);
  if (ratio) {
    const n = Number(ratio[1]);
    return n >= 1 && Number.isFinite(n) ? (1 / n) * canvasPerPrinted(paper) : null;
  }
  const match = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*"\s*=\s*(.+)$/.exec(text);
  if (!match) {
    return null;
  }
  const printed = match[1]!.split(/\s+/).reduce((sum, part) => {
    const [num, den] = part.split("/");
    return sum + (den ? Number(num) / Number(den) : Number(num));
  }, 0);
  try {
    const world = parseWorldInches(match[2]!);
    return printed > 0 && Number.isFinite(printed) ? (printed / world) * canvasPerPrinted(paper) : null;
  } catch {
    return null;
  }
}

/** The plan's Drawing Scale in words, true on `paper` (11x17 by default, 2026-10-04); null with no floor plan. */
export function drawingScaleForSheet(sheet: Sheet, paper: "half" | "arch-d" = "half"): string | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay) {
    return null;
  }
  const scale = pageScaleOf(underlay);
  if (scale && scale.paperInPerWorldIn > 0) return scaleLabelOnPaper(scale.paperInPerWorldIn, paper);
  return scale?.label ?? sheet.viewport.drawingScale;
}

/**
 * The scale printed on someone else's drawing (an architect's PDF page),
 * physical inches per real inch, read from its words. Not a Plot Drawing
 * Scale: nothing converts it to the canvas.
 */
export function physicalScaleOfLabel(label: string | null | undefined): number | null {
  const canvas = scaleOfLabel(label);
  return canvas === null ? null : canvas / CANVAS_PER_PRINTED_11X17;
}

/** Words for a physical scale (an architect's page): 1/8" = 1'-0". */
export function formatPhysicalScale(inchesPerWorldIn: number): string {
  return formatPrintedScale(inchesPerWorldIn, PAGE_MATCH);
}
