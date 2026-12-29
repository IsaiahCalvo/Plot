import { cloudOutline } from "./cloud.ts";
import { cloudFillRing, drawsCloud } from "./cloud-border.ts";
import { ellipseRing, isEllipse } from "./ellipse.ts";
import { hasArcs, polylinePath } from "./polyline-arcs.ts";
import type { Point } from "./geom.ts";
import { DEFAULT_HATCH, hatchPattern, MAX_HATCH_SCALE, MIN_HATCH_SCALE, paperFactor } from "./hatch.ts";
import type { Shape } from "./shapes.ts";
import { stickyFigure } from "./placed-marks.ts";

/**
 * A closed Shape's Fill: None, Solid in a color, or a Hatch pattern
 * (hatch.ts) in a color at a scale and a turn. The Shape's outline color,
 * weight and dash stay on its `stroke`. Walls, Rectangles, Circles, Clouds
 * and closed Polylines take one (`canFill`).
 *
 * A Shape saved before Fill styles has no `fill`; `fillOf` reads its old one
 * (a Polyline's gray, hatch or white, a Wall's solid, hatch or none) as the
 * same look, so old jobs open unchanged.
 */
/** `opacity` 0 to 1; absent is fully opaque (UI audit 20: the color popover's opacity). */
export type SolidFill = { readonly kind: "solid"; readonly color: string; readonly opacity?: number };
export type HatchFill = {
  readonly kind: "hatch"; readonly pattern: string; readonly color: string; readonly scale: number; readonly angleDeg: number; readonly opacity?: number;
  /** The color the lines lie on, as a walk's mark can have both. None is the bare page. */
  readonly under?: HatchUnder;
};
export type HatchUnder = { readonly color: string; readonly opacity?: number };
export type FillStyle = { readonly kind: "none" } | SolidFill | HatchFill;
export type PaintFill = SolidFill | HatchFill;

/** A traced building's old fills (print-fill.ts kept these). */
export const FILL_GRAY = "#e4e4e4";
export const FILL_WHITE = "#ffffff";
export const HATCH_COLOR = "#555555";
/** A Solid wall's poche: Schneider's architecture gray. wall-scene.ts re-exports it as WALL_SOLID. */
export const WALL_SOLID_GRAY = "#bababa";
/** Hatch strokes on paper, desk and PDF alike. */
export const HATCH_LINE_IN = 0.005;
/** The old hatches as ANSI31: x + y = c lines `spacing` apart in c sit spacing/√2 apart; ANSI31 is 1/8 in at scale 1. */
export const SHAPE_HATCH_SCALE = 0.08 / Math.SQRT2 / 0.125;
export const WALL_HATCH_SCALE = 0.06 / Math.SQRT2 / 0.125;

/** Drafting colors offered first in every color picker. */
export const FILL_PRESETS: readonly { readonly value: string; readonly label: string }[] = [
  { value: "#000000", label: "Black" },
  { value: "#555555", label: "Dark gray" },
  { value: "#bababa", label: "Gray" },
  { value: "#e4e4e4", label: "Light gray" },
  { value: "#ffffff", label: "White" },
  { value: "#16324f", label: "Navy" },
  { value: "#d32f2f", label: "Red" },
  { value: "#ef7d22", label: "Orange" },
  { value: "#f2c230", label: "Yellow" },
  { value: "#2e9e4f", label: "Green" },
  { value: "#1e6fd9", label: "Blue" },
  { value: "#7a4fb5", label: "Purple" },
];

/** "#ABC", "abc" or "#aabbcc" as "#aabbcc"; null when it is not a color. */
export function normalizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(raw)) return `#${[...raw].map((c) => c + c).join("")}`;
  return /^[0-9a-f]{6}$/.test(raw) ? `#${raw}` : null;
}

/**
 * "#aabbcc" from an 8-digit "#aabbccdd" too, with its alpha as an opacity
 * (0 to 1). Null when it is not a color.
 */
export function parseHexAlpha(value: unknown): { hex: string; opacity: number | null } | null {
  if (typeof value !== "string") return null;
  const raw = value.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{8}$/.test(raw)) return { hex: `#${raw.slice(0, 6)}`, opacity: Math.round((parseInt(raw.slice(6), 16) / 255) * 100) / 100 };
  const hex = normalizeHex(raw);
  return hex ? { hex, opacity: null } : null;
}

/** An opacity checked: 0 to 1, two places. Throws plain words. */
export function requireOpacity(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Type an opacity from 0 to 100 percent.");
  if (value < 0 || value > 1) throw new Error("Opacity runs from 0 to 100 percent.");
  return Math.round(value * 100) / 100;
}

/** `{ opacity }` when under 1, else nothing: a fully opaque paint saves as it always did. */
export function opacityPart(value: number | undefined): { opacity?: number } {
  return value !== undefined && value < 1 ? { opacity: value } : {};
}

/** A saved opacity read leniently. */
export function parseOpacity(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value < 1 ? Math.round(value * 100) / 100 : undefined;
}

export function requireHex(value: unknown, what = "color"): string {
  const hex = normalizeHex(value);
  if (!hex) throw new Error(`Type the ${what} as a hex code, like #1e6fd9.`);
  return hex;
}

export function requireHatchScale(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Type a hatch scale, like 1 or 0.5.");
  if (value <= 0) throw new Error("Hatch scale must be more than 0.");
  if (value < MIN_HATCH_SCALE) throw new Error(`Hatch scale is too small. Use ${MIN_HATCH_SCALE} or more.`);
  if (value > MAX_HATCH_SCALE) throw new Error(`Hatch scale is too big. Use ${MAX_HATCH_SCALE} or less.`);
  return Math.round(value * 1000) / 1000;
}

export function requireHatchAngle(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Type a hatch angle in degrees, like 0 or 45.");
  const turned = ((value % 360) + 360) % 360;
  return Math.round(turned * 100) / 100;
}

export function requirePattern(value: unknown): string {
  const found = typeof value === "string" ? hatchPattern(value) : undefined;
  if (!found) throw new Error(`Plot has no hatch called ${String(value)}.`);
  return found.name;
}

/** What a caller may ask for: any part may be missing and falls back to `base`. */
export type FillStyleInput = {
  readonly kind?: FillStyle["kind"];
  readonly color?: string;
  readonly pattern?: string;
  readonly scale?: number;
  readonly angleDeg?: number;
  readonly opacity?: number;
  readonly under?: HatchUnder;
};

/** A checked Fill from a request, keeping what it leaves out from `base`. Throws plain words. */
/** What a kind of shape starts from: a new hatch's scale, and the stock solid and hatch colors. */
export type FillDefaults = { readonly scale: number; readonly solid: string; readonly hatch: string };
const SHAPE_DEFAULTS: FillDefaults = { scale: 1, solid: FILL_GRAY, hatch: HATCH_COLOR };
const STOCK_SOLIDS = new Set([FILL_GRAY, FILL_WHITE, "#bababa"]);

export function cleanFillStyle(input: FillStyleInput, base: FillStyle = { kind: "none" }, defaults: FillDefaults = SHAPE_DEFAULTS): FillStyle {
  const kind = input.kind ?? (input.pattern !== undefined ? "hatch" : base.kind === "none" && input.color !== undefined ? "solid" : base.kind);
  if (kind === "none") return { kind: "none" };
  // Switching Solid to Hatch keeps your color, but a stock poche gray becomes the stock hatch ink (and back).
  const stock = kind === "solid" ? defaults.solid : defaults.hatch;
  const swapped = base.kind !== "none" && base.kind !== kind && (base.kind === "solid" ? STOCK_SOLIDS.has(base.color) : base.color === defaults.hatch || base.color === HATCH_COLOR);
  const under = base.kind === "hatch" ? input.under ?? base.under : input.under;
  // A hatch over a color goes back to that color when it turns Solid.
  if (kind === "solid" && base.kind === "hatch" && base.under && input.color === undefined && input.opacity === undefined) return { kind: "solid", ...base.under };
  const baseColor = base.kind === "none" || swapped ? stock : base.color;
  const color = input.color !== undefined ? requireHex(input.color, "fill color") : baseColor;
  const alpha = opacityPart(input.opacity !== undefined ? requireOpacity(input.opacity) : base.kind === "none" ? undefined : base.opacity);
  if (kind === "solid") return { kind: "solid", color, ...alpha };
  if (kind !== "hatch") throw new Error("Fill is None, Solid or Hatch.");
  const old = base.kind === "hatch" ? base : null;
  const pattern = input.pattern !== undefined ? requirePattern(input.pattern) : (old?.pattern ?? DEFAULT_HATCH);
  // A new pattern starts at its own paper size; the same pattern keeps the scale you gave it.
  const keep = old && old.pattern === pattern ? old.scale : null;
  return {
    kind: "hatch",
    pattern,
    color,
    scale: input.scale !== undefined ? requireHatchScale(input.scale) : (keep ?? Math.round(defaults.scale * paperFactor(pattern) * 1000) / 1000),
    angleDeg: input.angleDeg !== undefined ? requireHatchAngle(input.angleDeg) : (old?.angleDeg ?? 0),
    ...alpha,
    ...(under ? { under: { color: requireHex(under.color, "fill color"), ...opacityPart(under.opacity) } } : {}),
  };
}

/** A saved Fill, read leniently: a damaged one is dropped, never thrown on. */
export function parseFillStyle(raw: unknown): FillStyle | undefined {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return undefined;
  const value = raw as Record<string, unknown>;
  if (value.kind === "none") return { kind: "none" };
  const color = normalizeHex(value.color);
  if (!color) return undefined;
  const alpha = opacityPart(parseOpacity(value.opacity));
  if (value.kind === "solid") return { kind: "solid", color, ...alpha };
  if (value.kind !== "hatch") return undefined;
  const pattern = typeof value.pattern === "string" ? hatchPattern(value.pattern)?.name ?? DEFAULT_HATCH : DEFAULT_HATCH;
  const scale = typeof value.scale === "number" && Number.isFinite(value.scale) ? Math.min(MAX_HATCH_SCALE, Math.max(MIN_HATCH_SCALE, value.scale)) : 1;
  const angleDeg = typeof value.angleDeg === "number" && Number.isFinite(value.angleDeg) ? ((value.angleDeg % 360) + 360) % 360 : 0;
  const below = typeof value.under === "object" && value.under !== null ? (value.under as Record<string, unknown>) : {};
  const underColor = normalizeHex(below.color);
  const under = underColor ? { under: { color: underColor, ...opacityPart(parseOpacity(below.opacity)) } } : {};
  return { kind: "hatch", pattern, color, scale, angleDeg, ...alpha, ...under };
}

/** Same look: two Fills that paint alike. */
export function fillKey(style: FillStyle): string {
  if (style.kind === "none") return "none";
  const alpha = style.opacity !== undefined && style.opacity < 1 ? `@${style.opacity}` : "";
  if (style.kind === "solid") return `solid:${style.color}${alpha}`;
  return `hatch:${style.pattern}:${style.color}:${style.scale}:${style.angleDeg}${alpha}${style.under ? `/${style.under.color}@${style.under.opacity ?? 1}` : ""}`;
}

export function sameFill(a: FillStyle, b: FillStyle): boolean {
  return fillKey(a) === fillKey(b);
}

/** The kinds that have an inside to fill. Text boxes keep their own Background; Zones keep their tint. */
export function canFill(shape: Shape): boolean {
  const geom = shape.geom;
  if (geom.kind === "polyline") return geom.closed && geom.points.length >= 3;
  return geom.kind === "rectangle" || geom.kind === "circle" || geom.kind === "cloud" || geom.kind === "wall" || isEllipse(geom);
}

/** Where a Fill on this shape starts: walls are thin on paper, so their lines sit closer, and their stock colors are the poche gray and the wall ink. */
export function fillDefaults(shape: Shape): FillDefaults {
  return shape.geom.kind === "wall" ? { scale: 0.35, solid: WALL_SOLID_GRAY, hatch: shape.stroke.color.toLowerCase() } : { scale: 0.5, solid: FILL_GRAY, hatch: HATCH_COLOR };
}

/** The Fill this Shape paints with, old saves read as the look they always had. */
export function fillOf(shape: Shape): FillStyle {
  if (!canFill(shape)) return { kind: "none" };
  if (shape.fill) return shape.fill;
  const geom = shape.geom;
  if (geom.kind === "wall") {
    if (geom.fill === "solid") return { kind: "solid", color: WALL_SOLID_GRAY };
    if (geom.fill === "hatch") return { kind: "hatch", pattern: DEFAULT_HATCH, color: shape.stroke.color, scale: WALL_HATCH_SCALE, angleDeg: 0 };
    return { kind: "none" };
  }
  if (geom.kind === "polyline" && geom.fill) {
    if (geom.fill === "hatch") return { kind: "hatch", pattern: DEFAULT_HATCH, color: HATCH_COLOR, scale: SHAPE_HATCH_SCALE, angleDeg: 0 };
    return { kind: "solid", color: geom.fill === "gray" ? FILL_GRAY : FILL_WHITE };
  }
  return { kind: "none" };
}

const CIRCLE_SIDES = 96;

/** The outline a Fill covers, Viewport inches; null when it has none. Walls fill through wall-geometry.ts instead. */
export function fillRing(shape: Shape): Point[] | null {
  const geom = shape.geom;
  const note = stickyFigure(shape);
  if (note) return note.bubble;
  const cloud = drawsCloud(shape) ? cloudFillRing(shape) : null;
  if (cloud) return cloud;
  if (geom.kind === "polyline") return geom.closed && (geom.points.length >= 3 || hasArcs(geom)) ? polylinePath(geom) : null;
  if (geom.kind === "rectangle") {
    const x0 = Math.min(geom.a.xIn, geom.b.xIn);
    const y0 = Math.min(geom.a.yIn, geom.b.yIn);
    const x1 = Math.max(geom.a.xIn, geom.b.xIn);
    const y1 = Math.max(geom.a.yIn, geom.b.yIn);
    return [{ xIn: x0, yIn: y0 }, { xIn: x1, yIn: y0 }, { xIn: x1, yIn: y1 }, { xIn: x0, yIn: y1 }];
  }
  if (geom.kind === "circle") {
    return Array.from({ length: CIRCLE_SIDES }, (_, i) => {
      const a = (i / CIRCLE_SIDES) * Math.PI * 2;
      return { xIn: geom.cx + Math.cos(a) * geom.r, yIn: geom.cy + Math.sin(a) * geom.r };
    });
  }
  if (geom.kind === "cloud") return cloudOutline(geom.a, geom.b, geom.points, shape.stroke.bumpIn);
  if (isEllipse(geom)) return ellipseRing(geom);
  return null;
}

/** Every ring a Fill covers, outer first, then a hatch region's holes (even-odd). Null when it has none. */
export function fillRings(shape: Shape): Point[][] | null {
  const ring = fillRing(shape);
  if (!ring) return null;
  const holes = shape.geom.kind === "polyline" ? shape.geom.holes ?? [] : [];
  return [ring, ...holes.map((hole) => [...hole])];
}

/** "Solid", the pattern's name, or "None", for the panel and the CLI's reply. */
export function fillWord(style: FillStyle): string {
  if (style.kind === "none") return "None";
  if (style.kind === "solid") return "Solid";
  return hatchPattern(style.pattern)?.label ?? "Hatch";
}
