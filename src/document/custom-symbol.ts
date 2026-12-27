import { imageSize } from "./image-size.ts";
import type { Block } from "./device.ts";
import { arcSegments, shapePrintPaths } from "./print-shape-geometry.ts";
import type { PathSegmentIn, PdfPageBuilder } from "./pdf-write.ts";
import { imageFromBytes } from "./pdf-write.ts";
import { parseSymbolPath } from "./symbols.ts";
import { symbolSubpaths } from "./print-symbols.ts";
import type { Shape } from "./shapes.ts";
import { readSvg, type SvgItem } from "./svg-read.ts";

export type SymbolPort = { id: string; label: string; x: number; y: number };
type Path = { kind: "path"; d: string; stroke: string | null; fill: string | null; weight: number };
type Word = { kind: "text"; x: number; y: number; size: number; text: string; fill: string; angle: number };
export type SymbolPrimitive = Path | Word;
export type CustomArt =
  | { kind: "vector"; primitives: readonly SymbolPrimitive[]; ports: readonly SymbolPort[] }
  | { kind: "image"; dataUri: string; width: number; height: number };

export const SYMBOL_IMAGE_LIMIT = 2 * 1024 * 1024;
export const SYMBOL_IMAGE_PIXELS = 1024;
const INK = "#222222";
const TAGS = /[<>&"']/g;
const escape = (s: string): string => s.replace(TAGS, (c) => `&#${c.charCodeAt(0)};`);
const bad = (): never => { throw new Error("A custom symbol's art is damaged or too large."); };

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : bad();
}
function number(value: unknown, min = -1e6, max = 1e6): number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : bad();
}
function string(value: unknown, max: number): string {
  return typeof value === "string" && value.length > 0 && value.length <= max ? value : bad();
}
function color(value: unknown): string {
  return typeof value === "string" && /^#[a-f\d]{6}$/i.test(value) ? value : bad();
}

export function vectorArt(primitives: unknown, ports: unknown = []): Extract<CustomArt, { kind: "vector" }> {
  if (!Array.isArray(primitives) || !primitives.length || primitives.length > 5000 || !Array.isArray(ports) || ports.length > 128) return bad();
  let pathBytes = 0;
  const parts = primitives.map((raw): SymbolPrimitive => {
    const part = record(raw);
    if (part.kind === "text") return { kind: "text", x: number(part.x), y: number(part.y), size: number(part.size, 0.001, 1000), text: string(part.text, 2048), fill: color(part.fill ?? INK), angle: number(part.angle ?? 0) };
    if (part.kind !== "path") return bad();
    const d = string(part.d, 500_000);
    pathBytes += d.length;
    const tokens = d.trim().split(/[\s,]+/);
    const args: Readonly<Record<string, number>> = { M: 2, L: 2, C: 6, Z: 0 };
    if (pathBytes > 1_000_000 || tokens[0] !== "M") return bad();
    let open = false;
    for (let i = 0; i < tokens.length;) {
      const cmd = tokens[i++]!;
      if (!Object.hasOwn(args, cmd) || (!open && cmd !== "M")) return bad();
      const count = args[cmd]!;
      for (let k = 0; k < count; k++) {
        const token = tokens[i++];
        if (!token || !/^[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?$/i.test(token)) return bad();
        number(Number(token));
      }
      open = cmd !== "Z";
    }
    const stroke = part.stroke === null ? null : color(part.stroke ?? INK);
    const fill = part.fill == null ? null : color(part.fill);
    return { kind: "path", d, stroke, fill, weight: number(part.weight ?? 0.8, 0.001, 48) };
  });
  const ids = new Set<string>();
  const connections = ports.map((raw): SymbolPort => {
    const p = record(raw);
    const id = string(p.id, 128);
    if (ids.has(id)) return bad();
    ids.add(id);
    return { id, label: string(p.label ?? id, 128), x: number(p.x, 0, 24), y: number(p.y, 0, 24) };
  });
  return { kind: "vector", primitives: parts, ports: connections };
}

function imageBytes(dataUri: string): { mimeType: string; bytes: Uint8Array; boundedPng: true } {
  if (dataUri.length > 4 * Math.ceil(SYMBOL_IMAGE_LIMIT / 3) + 24) return bad();
  const match = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUri);
  if (!match) return bad();
  const bytes = Uint8Array.from(atob(match[2]!), (c) => c.charCodeAt(0));
  if (bytes.length > SYMBOL_IMAGE_LIMIT) return bad();
  return { mimeType: match[1]!, bytes, boundedPng: true };
}

type ImageArt = Extract<CustomArt, { kind: "image" }>;
const printImages = new WeakMap<ImageArt, NonNullable<ReturnType<typeof imageFromBytes>>>();

export function parseCustomArt(value: unknown): CustomArt {
  const art = record(value);
  if (art.kind === "vector") return vectorArt(art.primitives, art.ports);
  if (art.kind !== "image") return bad();
  const dataUri = string(art.dataUri, 4 * Math.ceil(SYMBOL_IMAGE_LIMIT / 3) + 24);
  const width = number(art.width, 1, SYMBOL_IMAGE_PIXELS);
  const height = number(art.height, 1, SYMBOL_IMAGE_PIXELS);
  const input = imageBytes(dataUri);
  const header = new DataView(input.bytes.buffer, input.bytes.byteOffset, input.bytes.byteLength);
  if (input.mimeType === "image/png" && (header.byteLength < 33 || header.getUint32(0) !== 0x89504e47 ||
      header.getUint32(4) !== 0x0d0a1a0a || header.getUint32(12) !== 0x49484452 ||
      header.getUint32(16) !== width || header.getUint32(20) !== height)) return bad();
  const decoded = imageFromBytes(input);
  // A sideways phone photo is as wide, upright, as it is stored tall.
  const shown = input.mimeType === "image/jpeg" ? imageSize(input.bytes) : decoded;
  if (!decoded || !shown || shown.width !== width || shown.height !== height) return bad();
  const image: ImageArt = { kind: "image", dataUri, width, height };
  printImages.set(image, decoded);
  return image;
}

function pathFrom(start: { xIn: number; yIn: number }, segments: readonly PathSegmentIn[], closed: boolean): string {
  const point = (p: { xIn: number; yIn: number }): string => `${p.xIn} ${p.yIn}`;
  return [`M ${point(start)}`, ...segments.map((s) => s.kind === "C" ? `C ${point(s.c1)} ${point(s.c2)} ${point(s.to)}` : `L ${point(s.to)}`), ...(closed ? ["Z"] : [])].join(" ");
}

/** A line with no weight of its own, as CAD blocks draw: AutoCAD's default 0.25 mm on a 3/8 inch symbol. It was the thinnest line there is, near invisible on a tile. */
const DEFAULT_WEIGHT = 0.6;

export function fitSymbol(parts: readonly SymbolPrimitive[]): CustomArt {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const take = (x: number, y: number): void => {
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  };
  const paths = parts.map((p) => {
    if (p.kind === "text") {
      const rad = p.angle * Math.PI / 180;
      for (const x of [0, p.text.length * p.size * 0.65]) for (const y of [0, -p.size]) {
        take(p.x + x * Math.cos(rad) - y * Math.sin(rad), p.y + x * Math.sin(rad) + y * Math.cos(rad));
      }
      return null;
    }
    const commands = parseSymbolPath(p.d);
    for (const cmd of commands) if (cmd.c !== "Z") {
      for (let j = 0; j < cmd.p.length; j += 2) take(cmd.p[j]!, cmd.p[j + 1]!);
    }
    return commands;
  });
  const scale = 22 / (Math.max(maxX - minX, maxY - minY) || 1);
  const x = (v: number): number => 12 + (v - (minX + maxX) / 2) * scale;
  const y = (v: number): number => 12 + (v - (minY + maxY) / 2) * scale;
  return vectorArt(parts.map((p, i) => p.kind === "text"
    ? { ...p, x: x(p.x), y: y(p.y), size: p.size * scale }
    : { ...p, weight: p.weight ? Math.min(2, Math.max(0.15, p.weight * scale)) : DEFAULT_WEIGHT, d: paths[i]!.map((cmd) => cmd.c === "Z" ? "Z" : `${cmd.c} ${cmd.p.map((v, j) => j % 2 ? y(v) : x(v)).join(" ")}`).join(" ") }));
}

export function artFromShapes(shapes: readonly Shape[]): CustomArt {
  const parts = shapes.flatMap((shape): SymbolPrimitive[] => {
    const g = shape.geom;
    if (g.kind === "text") return [{ kind: "text", x: g.origin.xIn, y: g.origin.yIn + Math.min(g.heightIn, 0.18), size: Math.min(g.heightIn, 0.18), fill: shape.stroke.color, text: g.text, angle: 0 }];
    const paths = shapePrintPaths(shape);
    if (!paths.length) throw new Error(`Shape ${shape.id} cannot be saved as vector art.`);
    const fill = shape.fill?.kind === "solid" ? shape.fill.color : null;
    return paths.map((p) => ({ kind: "path", d: pathFrom(p.start, p.segments, p.closed), stroke: shape.stroke.color, fill: p.closed ? fill : null, weight: shape.stroke.weightIn }));
  });
  return fitSymbol(parts);
}

export function artFromSvg(source: string, name?: string): CustomArt {
  return fitSymbol(readSvg(source, name).items.filter((item) => item.opacity > 0).map(svgPrimitive));
}

function svgPrimitive(item: SvgItem): SymbolPrimitive {
  if (item.kind === "text") return { kind: "text", x: item.at.x, y: item.at.y, size: item.sizePx, text: item.text, fill: item.color, angle: item.rotDeg };
  const stroke = item.stroke?.color ?? null;
  const fill = item.fill?.color ?? null;
  const paint = { kind: "path" as const, stroke, fill, weight: item.strokeWidth || 1 };
  if (item.kind === "circle") {
    const arc = arcSegments(item.c.x, item.c.y, item.r, 0, Math.PI * 2);
    return { ...paint, d: pathFrom(arc.start, arc.segments, true) };
  }
  const run = (points: readonly { x: number; y: number }[], closed: boolean): string =>
    points.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ") + (closed ? " Z" : "");
  if (item.kind === "poly") return { ...paint, d: [run(item.points, item.closed), ...(item.holes ?? []).map((hole) => run(hole, true))].join(" ") };
  if (item.kind === "line") return { ...paint, fill: null, d: run([item.a, item.b], false) };
  return { ...paint, d: run([item.a, { x: item.b.x, y: item.a.y }, item.b, { x: item.a.x, y: item.b.y }], true) };
}

export function customSymbolSvg(art: CustomArt, attrs = ""): string {
  const inner = art.kind === "image"
    ? `<image href="${art.dataUri}" width="24" height="24"/>`
    : art.primitives.map((p) => p.kind === "path"
      ? `<path d="${p.d}" stroke="${p.stroke ?? "none"}" fill="${p.fill ?? "none"}" stroke-width="${p.weight}" fill-rule="evenodd"/>`
      : `<text x="${p.x}" y="${p.y}" font-family="Helvetica, sans-serif" font-size="${p.size}" fill="${p.fill}" transform="rotate(${p.angle} ${p.x} ${p.y})">${escape(p.text)}</text>`).join("");
  return `<svg class="figure-svg" viewBox="0 0 24 24" aria-hidden="true" ${attrs}>${inner}</svg>`;
}

export function drawCustomSymbol(page: PdfPageBuilder, art: CustomArt, cx: number, cy: number, width: number, height: number, turn = 0): void {
  const size = Math.min(width, height);
  if (art.kind === "image") {
    const image = printImages.get(art) ?? imageFromBytes(imageBytes(art.dataUri));
    if (!image) return;
    const scale = size / Math.max(art.width, art.height);
    const wIn = art.width * scale, hIn = art.height * scale;
    page.imageIn({ ...image, widthPx: image.width, heightPx: image.height, xIn: cx - wIn / 2, yIn: cy - hIn / 2, wIn, hIn, turnDeg: turn, smooth: true });
    return;
  }
  const scale = size / 24;
  const rad = turn * Math.PI / 180;
  const c = Math.cos(rad), s = Math.sin(rad);
  const map = (x: number, y: number) => ({ xIn: cx + ((x - 12) * c - (y - 12) * s) * scale, yIn: cy + ((x - 12) * s + (y - 12) * c) * scale });
  page.raw("q");
  const corners = [map(0, 0), map(24, 0), map(24, 24), map(0, 24)];
  page.ringsIn([corners], "W* n");
  page.dashIn([]);
  for (const p of art.primitives) {
    if (p.kind === "text") {
      page.textIn({ ...map(p.x, p.y), text: p.text, sizePt: p.size * scale * 72, color: p.fill, angleDeg: p.angle + turn });
      continue;
    }
    if (!p.stroke && !p.fill) continue;
    if (p.stroke) page.strokeRgb(p.stroke).lineWidthIn(p.weight * scale);
    if (p.fill) page.fillRgb(p.fill);
    for (const sub of symbolSubpaths(p.d, map, { dx: 0, dy: 0 })) page.pathIn(sub.start, sub.segments, sub.closed ? "h" : "");
    page.raw(p.fill ? p.stroke ? "B*" : "f*" : "S");
  }
  page.raw("Q");
}

export function blockArt(stencil: { blocks: readonly Block[] }, blockId: string): CustomArt | undefined {
  return stencil.blocks.find((b) => b.id === blockId)?.customArt;
}

/** CLI primitives use a 24 by 24 box. Paths may use any SVG path commands. */
export function createVectorArt(input: unknown, ports?: unknown): CustomArt {
  if (!Array.isArray(input) || !input.length || input.length > 5000) throw new Error("Give a list of 1 to 5000 primitives.");
  const attrsByKind: Readonly<Record<string, readonly string[]>> = {
    line: ["x1", "y1", "x2", "y2"], rect: ["x", "y", "width", "height", "rx", "ry"],
    circle: ["cx", "cy", "r"], polyline: ["points"], polygon: ["points"], path: ["d"], arc: ["d"],
  };
  const partsOf = (raw: unknown): SymbolPrimitive[] => {
    const p = record(raw);
    if (p.kind === "text") return vectorArt([p]).primitives.slice();
    const kind = string(p.kind, 16);
    if (!Object.hasOwn(attrsByKind, kind)) return bad();
    if (kind === "path" && typeof p.d === "string") {
      // Preserve cubic paths where they already use Plot's path format.
      try { return vectorArt([p]).primitives.slice(); } catch { /* SVG handles other commands below. */ }
    }
    const attrs = attrsByKind[kind]!.filter((key) => p[key] !== undefined).map((key) => {
      const value = p[key];
      return `${key}="${escape(typeof value === "number" ? String(number(value)) : string(value, 500_000))}"`;
    }).join(" ");
    const stroke = p.stroke === null ? "none" : color(p.stroke ?? INK);
    const fill = p.fill == null ? "none" : color(p.fill);
    const weight = number(p.weight ?? 0.8, 0.001, 48);
    const items = readSvg(`<svg><${kind === "arc" ? "path" : kind} ${attrs} stroke="${stroke}" fill="${fill}" stroke-width="${weight}"/></svg>`).items;
    if (!items.length) return bad();
    return items.map(svgPrimitive);
  };
  const parts = input.flatMap((raw, at): SymbolPrimitive[] => {
    try {
      return partsOf(raw);
    } catch {
      const kind = (raw as { kind?: unknown } | null)?.kind;
      const takes = kind === "text" ? ["x", "y", "size", "text"] : typeof kind === "string" && Object.hasOwn(attrsByKind, kind) ? attrsByKind[kind]! : null;
      throw new Error(takes ? `Primitive ${at + 1} is a ${kind as string} Plot can't draw. It takes ${takes.join(", ")}, and colors like #222222.` : `Primitive ${at + 1} has no kind Plot knows. Kinds: ${[...Object.keys(attrsByKind), "text"].join(", ")}.`);
    }
  });
  return vectorArt(parts, ports);
}
