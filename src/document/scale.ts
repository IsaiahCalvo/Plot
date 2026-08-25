import type { Sheet } from "./sheet.ts";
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
};

export type CalibratedScale = {
  readonly label: string;
  readonly paperInPerWorldIn: number;
  readonly worldInches: number;
  readonly pages: readonly number[];
  readonly a: ScaleUv;
  readonly b: ScaleUv;
};

const MIN_PAPER_DISTANCE_IN = 1e-4;
const SCALE_MATCH = 0.025;

const ARCH_SCALES: { readonly label: string; readonly paperInPerWorldIn: number }[] = [
  { label: `1/16" = 1'-0"`, paperInPerWorldIn: 1 / 16 / 12 },
  { label: `3/32" = 1'-0"`, paperInPerWorldIn: 3 / 32 / 12 },
  { label: `1/8" = 1'-0"`, paperInPerWorldIn: 1 / 8 / 12 },
  { label: `3/16" = 1'-0"`, paperInPerWorldIn: 3 / 16 / 12 },
  { label: `1/4" = 1'-0"`, paperInPerWorldIn: 1 / 4 / 12 },
  { label: `3/8" = 1'-0"`, paperInPerWorldIn: 3 / 8 / 12 },
  { label: `1/2" = 1'-0"`, paperInPerWorldIn: 1 / 2 / 12 },
  { label: `3/4" = 1'-0"`, paperInPerWorldIn: 3 / 4 / 12 },
  { label: `1" = 1'-0"`, paperInPerWorldIn: 1 / 12 },
  { label: `1 1/2" = 1'-0"`, paperInPerWorldIn: 1.5 / 12 },
  { label: `3" = 1'-0"`, paperInPerWorldIn: 3 / 12 },
];

const ENGINEERING_FEET = [10, 20, 30, 40, 50, 60, 100] as const;

export function requireFiniteNumber(value: number, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} is invalid`);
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
    throw new Error("Underlay size is invalid");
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
  const text = raw.trim().toLowerCase();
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

  const bare = text.match(/^(-?\d+(?:\.\d+)?)$/);
  if (bare) {
    return worldInchesFromParts(Number(bare[1]), 0);
  }

  throw new Error("Type a length such as 20' or 10'-6\"");
}

function worldInchesFromParts(feet: number, inches: number): number {
  if (!Number.isFinite(feet) || !Number.isFinite(inches)) {
    throw new Error("Type a length such as 20' or 10'-6\"");
  }
  if (feet < 0 || inches < 0) {
    throw new Error("Length must be greater than zero");
  }
  const world = feet * 12 + inches;
  if (world <= 0) {
    throw new Error("Length must be greater than zero");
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
  const mixed = whole === 0 ? fraction : `${whole} ${fraction}`;
  return `${shownFeet}'-${mixed}"`;
}

export function formatDrawingScale(paperInPerWorldIn: number): string {
  const ratio = requireFiniteNumber(paperInPerWorldIn, "Drawing Scale");
  if (ratio <= 0) {
    throw new Error("Drawing Scale is invalid");
  }

  for (const scale of ARCH_SCALES) {
    if (relativeClose(ratio, scale.paperInPerWorldIn)) {
      return scale.label;
    }
  }
  for (const feet of ENGINEERING_FEET) {
    const paperInPerWorldIn = 1 / (feet * 12);
    if (relativeClose(ratio, paperInPerWorldIn)) {
      return `1" = ${feet}'-0"`;
    }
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

function relativeClose(actual: number, expected: number): boolean {
  return Math.abs(actual - expected) / expected <= SCALE_MATCH;
}

export function resolveScalePages(input: {
  apply: ScaleApplyScope;
  page: number;
  pageCount: number;
  kind: UnderlayKind;
}): number[] {
  const pageCount = requireFiniteNumber(input.pageCount, "Page count");
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new Error("Page count is invalid");
  }
  const page = requireFiniteNumber(input.page, "Underlay page");
  if (!Number.isInteger(page) || page < 1) {
    throw new Error("Underlay page is invalid");
  }

  if (input.apply.kind === "thisPage") {
    return [page];
  }

  if (input.kind === "image") {
    if (input.apply.kind === "range" && (input.apply.from !== 1 || input.apply.to !== 1)) {
      throw new Error("Image Underlays have only page 1");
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
    throw new Error("Page range must start at 1");
  }
  if (to < from) {
    throw new Error("Page range end must be at or after the start");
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
  const paperInPerWorldIn = paper / worldInches;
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
  const pageScales = calibrated.pages.map((page) => ({
    page,
    label: calibrated.label,
    paperInPerWorldIn: calibrated.paperInPerWorldIn,
    worldInches: calibrated.worldInches,
    a: calibrated.a,
    b: calibrated.b,
  }));
  return {
    underlay: withPageScales(underlay, pageScales),
    label: calibrated.label,
    pages: calibrated.pages,
  };
}

export function drawingScaleForSheet(sheet: Sheet): string | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay) {
    return null;
  }
  return pageScaleOf(underlay)?.label ?? sheet.viewport.drawingScale;
}
