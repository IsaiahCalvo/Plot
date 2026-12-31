import { type Point } from "./geom.ts";
import { isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import { canvasPt } from "./paper-tokens.ts";
import { fitTextGeom } from "./print-text.ts";
import type { Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { withMarkFacts } from "./mark-facts.ts";

/**
 * Survey's Stamp, Note and Hyperlink (KAL-1001: stampTool.js, stickyNote.js,
 * linkTool.js). Each is a Shape the desk already moves, sizes and prints:
 * a Stamp is a bordered Text box, a Note a filled square with a note drawn in
 * it, a Hyperlink a box that opens a Page, a web address or an area.
 */

/** Where a Hyperlink goes. An area is on its Page's Viewport, in inches. */
export type MarkLink =
  | { readonly kind: "url"; readonly href: string }
  | { readonly kind: "page"; readonly sheetId: string }
  | { readonly kind: "area"; readonly sheetId: string; readonly rect: AreaRect };
export type AreaRect = { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number };
export type LinkStyle = "box" | "dashed" | "underline" | "none";

export type PlacedMark = {
  /** The Stamp this Text box was placed as (STAMPS). */
  readonly stamp?: string;
  /** A Note: its words are the mark's own Note (mark-facts.ts). */
  readonly sticky?: true;
  readonly link?: MarkLink;
  /** Absent is the box, plain or dashed as its line says. */
  readonly linkStyle?: "underline" | "none";
};

const IN = 1 / 72;

export const STAMP_INK = "#ff4f68";
// Sizes are points on the printed 11x17 page, so a stamp's words read at 11 pt on paper.
export const STAMP_W_IN = canvasPt(120) * IN;
export const STAMP_H_IN = canvasPt(60) * IN;
export const STAMP_PT = canvasPt(11);

/** Survey's stamps, in its order. */
export const STAMPS: readonly { readonly key: string; readonly lines: readonly string[] }[] = [
  { key: "draft-issue", lines: ["DRAFT ISSUE"] },
  { key: "for-review", lines: ["FOR REVIEW"] },
  { key: "check-print", lines: ["CHECK PRINT"] },
  { key: "preliminary-issue", lines: ["PRELIMINARY", "ISSUE"] },
  { key: "approved", lines: ["APPROVED"] },
  { key: "for-information-only", lines: ["FOR INFORMATION", "ONLY"] },
  { key: "revise-and-resubmit", lines: ["REVISE", "AND RESUBMIT"] },
  { key: "revised", lines: ["REVISED"] },
  { key: "rejected", lines: ["REJECTED"] },
  { key: "not-for-construction", lines: ["NOT FOR", "CONSTRUCTION"] },
  { key: "for-construction", lines: ["FOR", "CONSTRUCTION"] },
  { key: "as-built", lines: ["AS-BUILT"] },
];

export const NOTE_COLORS: readonly { readonly label: string; readonly hex: string }[] = [
  { label: "Yellow", hex: "#ffd43b" },
  { label: "Orange", hex: "#ffa94d" },
  { label: "Green", hex: "#8ce99a" },
  { label: "Blue", hex: "#74c0fc" },
  { label: "Pink", hex: "#f783ac" },
];
export const NOTE_SIDE_IN = canvasPt(22) * IN;

export const LINK_COLORS: readonly { readonly label: string; readonly hex: string }[] = [
  { label: "Blue", hex: "#0066d4" },
  { label: "Green", hex: "#118a4e" },
  { label: "Black", hex: "#1a1a1a" },
  { label: "Red", hex: "#e11d2e" },
  { label: "Purple", hex: "#7c3aed" },
  { label: "Orange", hex: "#d97706" },
  { label: "Pink", hex: "#e5158c" },
];
export const LINK_STYLES: readonly { readonly value: LinkStyle; readonly label: string }[] = [
  { value: "box", label: "Box" },
  { value: "dashed", label: "Dashed" },
  { value: "underline", label: "Underline" },
  { value: "none", label: "None" },
];
export const LINK_WEIGHT_IN = 3 * IN;

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** A typed web address made whole ("example.com" is https), or null when it is not one a link may open. */
export function cleanWebAddress(typed: string): string | null {
  const text = typed.trim();
  if (!text || /\s/.test(text)) return null;
  const whole = /^[a-z][a-z0-9+.-]*:/i.test(text) && !/^[\w.-]+:\d+(\/|$)/.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(whole);
    if (url.protocol === "mailto:") return url.pathname.includes("@") ? url.href : null;
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.hostname.includes(".") || url.hostname === "localhost" ? url.href : null;
  } catch {
    return null;
  }
}

export function parseMarkLink(value: unknown): MarkLink | undefined {
  const raw = record(value);
  if (!raw) return undefined;
  if (raw.kind === "url") {
    const href = typeof raw.href === "string" ? cleanWebAddress(raw.href) : null;
    return href ? { kind: "url", href } : undefined;
  }
  if (typeof raw.sheetId !== "string") return undefined;
  // No Page: the one it opened was deleted (sheet-actions.ts).
  if (raw.kind === "page") return { kind: "page", sheetId: raw.sheetId };
  if (!raw.sheetId) return undefined;
  const rect = record(raw.rect);
  if (raw.kind !== "area" || !rect) return undefined;
  const { xIn, yIn, widthIn, heightIn } = rect;
  if (!isNumber(xIn) || !isNumber(yIn) || !isNumber(widthIn) || !isNumber(heightIn) || widthIn <= 0 || heightIn <= 0) return undefined;
  return { kind: "area", sheetId: raw.sheetId, rect: { xIn, yIn, widthIn, heightIn } };
}

export function parsePlacedMark(value: unknown): PlacedMark {
  const raw = record(value);
  if (!raw) return {};
  const link = parseMarkLink(raw.link);
  return {
    ...(typeof raw.stamp === "string" && STAMPS.some((one) => one.key === raw.stamp) ? { stamp: raw.stamp } : {}),
    ...(raw.sticky === true ? { sticky: true as const } : {}),
    ...(link ? { link } : {}),
    ...(link && (raw.linkStyle === "underline" || raw.linkStyle === "none") ? { linkStyle: raw.linkStyle } : {}),
  };
}

/** "Stamp", "Note" or "Hyperlink" for the bar, the panel and the lists; null for any other mark. */
export function placedWord(shape: Pick<Shape, "stamp" | "sticky" | "link">): "Stamp" | "Note" | "Hyperlink" | null {
  return shape.link ? "Hyperlink" : shape.sticky ? "Note" : shape.stamp ? "Stamp" : null;
}

export function linkStyleOf(shape: Shape): LinkStyle {
  return shape.linkStyle ?? (shape.stroke.dash.length > 0 ? "dashed" : "box");
}

/** The four corners as drawn, from the top left round: a turned box keeps its corners as a Polygon. */
export function boxCorners(shape: Shape): [Point, Point, Point, Point] | null {
  const geom = shape.geom;
  if (geom.kind === "polyline" && geom.points.length === 4) return geom.points as unknown as [Point, Point, Point, Point];
  if (geom.kind !== "rectangle") return null;
  const x0 = Math.min(geom.a.xIn, geom.b.xIn);
  const y0 = Math.min(geom.a.yIn, geom.b.yIn);
  const x1 = Math.max(geom.a.xIn, geom.b.xIn);
  const y1 = Math.max(geom.a.yIn, geom.b.yIn);
  return [{ xIn: x0, yIn: y0 }, { xIn: x1, yIn: y0 }, { xIn: x1, yIn: y1 }, { xIn: x0, yIn: y1 }];
}

/** A Hyperlink's outline as lines, or null for the plain box: one along the bottom, or none at all. */
export function linkLines(shape: Shape): Point[][] | null {
  if (!shape.link || !shape.linkStyle) return null;
  const corners = shape.linkStyle === "underline" ? boxCorners(shape) : null;
  return corners ? [[corners[3], corners[2]]] : [];
}

/** Survey's sticky note glyph (pdfAnnotationAppearance.js), as shares of its box: the bubble with its tail, and three lines. */
const BUBBLE: readonly { readonly x: number; readonly y: number }[] = (() => {
  const inset = 0.04;
  const r = 0.18;
  const foot = 0.76;
  const [x0, y0, x1] = [inset, inset, 1 - inset];
  const out: { x: number; y: number }[] = [];
  const bend = (from: [number, number], by: [number, number], to: [number, number]): void => {
    for (let i = 0; i <= 5; i += 1) {
      const t = i / 5;
      out.push({ x: (1 - t) ** 2 * from[0] + 2 * t * (1 - t) * by[0] + t * t * to[0], y: (1 - t) ** 2 * from[1] + 2 * t * (1 - t) * by[1] + t * t * to[1] });
    }
  };
  bend([x1 - r, y0], [x1, y0], [x1, y0 + r]);
  bend([x1, foot - r], [x1, foot], [x1 - r, foot]);
  out.push({ x: 0.46, y: foot }, { x: 0.24, y: 1 }, { x: 0.24, y: foot });
  bend([x0 + r, foot], [x0, foot], [x0, foot - r]);
  bend([x0, y0 + r], [x0, y0], [x0 + r, y0]);
  return out;
})();
const NOTE_LINES: readonly [number, number, number][] = [[0.25, 0.75, 0.31], [0.25, 0.75, 0.46], [0.25, 0.62, 0.61]];

export function stickyFigure(shape: Shape): { readonly bubble: Point[]; readonly lines: Point[][] } | null {
  const corners = shape.sticky ? boxCorners(shape) : null;
  if (!corners) return null;
  const [tl, tr, , bl] = corners;
  const at = (x: number, y: number): Point => ({
    xIn: tl.xIn + (tr.xIn - tl.xIn) * x + (bl.xIn - tl.xIn) * y,
    yIn: tl.yIn + (tr.yIn - tl.yIn) * x + (bl.yIn - tl.yIn) * y,
  });
  return { bubble: BUBBLE.map((p) => at(p.x, p.y)), lines: NOTE_LINES.map(([a, b, y]) => [at(a, y), at(b, y)]) };
}

/** The note's outline: its own color at about half its brightness, or lighter on a dark note, as Survey draws it. */
export function stickyInk(hex: string): string {
  const parts = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!parts) return "#41390c";
  const [r, g, b] = parts.slice(1).map((part) => parseInt(part, 16)) as [number, number, number];
  const isDark = r * 0.299 + g * 0.587 + b * 0.114 < 70;
  return `#${[r, g, b].map((part) => Math.round(isDark ? part + (255 - part) * 0.6 : part * 0.48).toString(16).padStart(2, "0")).join("")}`;
}

function needOpen(sheet: Sheet, verb: string): void {
  if (isLayerLocked(sheet.layerStates, LAYER_SHAPES)) throw new Error(`The Annotations Layer is locked on this Page. Unlock it in Layers to ${verb}.`);
}

const add = (sheet: Sheet, shape: Shape): Sheet => ({ ...sheet, shapes: [...sheet.shapes, shape] });

export function drawStampOn(sheet: Sheet, input: { readonly at: Point; readonly stamp: string; readonly id?: string }): Sheet {
  needOpen(sheet, "place a Stamp");
  const preset = STAMPS.find((one) => one.key === input.stamp);
  if (!preset) throw new Error("Pick a Stamp from the list.");
  const geom = fitTextGeom({
    kind: "text" as const,
    origin: { xIn: input.at.xIn - STAMP_W_IN / 2, yIn: input.at.yIn - STAMP_H_IN / 2 },
    widthIn: STAMP_W_IN,
    heightIn: STAMP_H_IN,
    text: preset.lines.join("\n"),
    background: "outline" as const,
    sizePt: STAMP_PT,
    align: "center" as const,
    weight: "regular" as const,
  });
  return add(sheet, { id: input.id ?? crypto.randomUUID(), layerId: LAYER_SHAPES, stroke: { weightIn: 2 * IN, dash: [], color: STAMP_INK }, geom, stamp: preset.key });
}

const noteLook = (hex: string): Pick<Shape, "stroke" | "fill"> => ({
  stroke: { weightIn: Math.round(NOTE_SIDE_IN * 0.06 * 1e4) / 1e4, dash: [], color: stickyInk(hex), opacity: 0.78 },
  fill: { kind: "solid", color: hex },
});

/** A Note in a box of its own size, as one off a walk or a Survey file. Its color may be any. */
export function noteIn(base: Pick<Shape, "id" | "layerId">, box: { readonly a: Point; readonly b: Point }, color: string, text: string): Shape {
  const shape: Shape = { id: base.id, layerId: base.layerId, ...noteLook(color.toLowerCase()), geom: { kind: "rectangle", a: box.a, b: box.b }, sticky: true };
  return withMarkFacts(shape, { note: text }) as Shape;
}

function noteColor(color: string | undefined): string {
  const hex = (color ?? NOTE_COLORS[0]!.hex).toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(hex)) throw new Error("Type a Note's color as a hex code, like #ffd43b.");
  return hex;
}

export function drawNoteOn(sheet: Sheet, input: { readonly at: Point; readonly text: string; readonly color?: string; readonly id?: string }): Sheet {
  needOpen(sheet, "place a Note");
  const half = NOTE_SIDE_IN / 2;
  const { at } = input;
  const shape: Shape = {
    id: input.id ?? crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    ...noteLook(noteColor(input.color)),
    geom: { kind: "rectangle", a: { xIn: at.xIn - half, yIn: at.yIn - half }, b: { xIn: at.xIn + half, yIn: at.yIn + half } },
    sticky: true,
  };
  return add(sheet, withMarkFacts(shape, { note: input.text }) as Shape);
}

function change(sheet: Sheet, shapeId: string, next: (shape: Shape) => Shape | null, missing: string): Sheet {
  const shape = sheet.shapes.find((one) => one.id === shapeId);
  const changed = shape ? next(shape) : null;
  if (!shape || !changed) throw new Error(missing);
  if (isLayerLocked(sheet.layerStates, shape.layerId)) throw new Error("That Layer is locked on this Page. Unlock it in Layers first.");
  return { ...sheet, shapes: sheet.shapes.map((one) => (one.id === shapeId ? changed : one)) };
}

export function setNoteOn(sheet: Sheet, input: { readonly shapeId: string; readonly text?: string; readonly color?: string }): Sheet {
  return change(sheet, input.shapeId, (shape) => {
    if (!shape.sticky) return null;
    const looked = input.color === undefined ? shape : { ...shape, ...noteLook(noteColor(input.color)) };
    return input.text === undefined ? looked : (withMarkFacts(looked, { note: input.text }) as Shape);
  }, "Pick a Note first.");
}

type LinkLook = { readonly style?: LinkStyle; readonly color?: string };

export function withLinkLook(shape: Shape, look: LinkLook): Shape {
  const { linkStyle: _was, ...rest } = shape;
  const style = look.style ?? linkStyleOf(shape);
  const weight = shape.stroke.weightIn;
  return {
    ...rest,
    stroke: { ...shape.stroke, dash: style === "dashed" ? (shape.stroke.dash.length > 0 ? shape.stroke.dash : [weight * 4, weight * 2]) : [], ...(look.color ? { color: look.color.toLowerCase() } : {}) },
    ...(style === "underline" || style === "none" ? { linkStyle: style } : {}),
  };
}

function needLink(value: MarkLink): MarkLink {
  const link = parseMarkLink(value);
  if (!link) throw new Error("Pick a Page, a web address or an area for the link.");
  return link;
}

export function drawLinkOn(sheet: Sheet, input: { readonly a: Point; readonly b: Point; readonly link: MarkLink; readonly id?: string } & LinkLook): Sheet {
  needOpen(sheet, "draw a Hyperlink");
  const { a, b } = input;
  if (Math.abs(a.xIn - b.xIn) < 0.02 || Math.abs(a.yIn - b.yIn) < 0.02) throw new Error("A Hyperlink needs width and height");
  const plain: Shape = {
    id: input.id ?? crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: { weightIn: LINK_WEIGHT_IN, dash: [], color: LINK_COLORS[0]!.hex },
    geom: { kind: "rectangle", a: { xIn: Math.min(a.xIn, b.xIn), yIn: Math.min(a.yIn, b.yIn) }, b: { xIn: Math.max(a.xIn, b.xIn), yIn: Math.max(a.yIn, b.yIn) } },
    link: needLink(input.link),
  };
  return add(sheet, withLinkLook(plain, { style: input.style ?? "box", ...(input.color ? { color: input.color } : {}) }));
}

export function setLinkOn(sheet: Sheet, input: { readonly shapeId: string; readonly link?: MarkLink } & LinkLook): Sheet {
  return change(sheet, input.shapeId, (shape) => (shape.link ? withLinkLook({ ...shape, link: input.link ? needLink(input.link) : shape.link }, input) : null), "Pick a Hyperlink first.");
}
