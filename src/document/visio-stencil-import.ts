import { vectorArt } from "./custom-symbol.ts";
import type { PlotAction } from "./model.ts";
import { visioGeometry, type Ink, type Point } from "./visio-geometry.ts";
import { readVisio, type VisioPart } from "./visio-read.ts";

export type VisioStencilArt = {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly boundsIn: { left: number; right: number; bottom: number; top: number };
  readonly paths: readonly { points: readonly Point[]; stroke: string | null; fill: string | null; weight: number }[];
  readonly labels: readonly { at: Point; text: string; angle: number }[];
  readonly ports: readonly Point[];
};

export type VisioMasterArt = { readonly id: string; readonly name: string; readonly art: VisioStencilArt | null };

/** A symbol has no see-through paint, so a colour is mixed with the white paper it would let through. */
function onWhite(color: string | null, share = 1): string | null {
  if (!color || share >= 1) return color;
  return `#${[1, 3, 5].map((at) => Math.round(255 + (parseInt(color.slice(at, at + 2), 16) - 255) * share).toString(16).padStart(2, "0")).join("")}`;
}

/** The lines of a hatched fill inside one outline, each as its two ends. */
function hatchInside(path: Ink): Point[][] {
  if (!path.hatch || path.points.length < 3) return [];
  return path.hatch.angles.flatMap((angle) => {
    const c = Math.cos(angle * Math.PI / 180), s = Math.sin(angle * Math.PI / 180);
    // Turned so the hatch runs level: each line is one height, and it is inside between each pair of crossings.
    const turned = path.points.map(({ x, y }) => ({ x: x * c + y * s, y: y * c - x * s }));
    const ys = turned.map((point) => point.y), low = Math.min(...ys), high = Math.max(...ys);
    const gap = Math.max(path.hatch!.gap, (high - low) / 60);
    const lines: Point[][] = [];
    for (let y = low + gap / 2; gap > 0 && y < high; y += gap) {
      const crossings = turned.flatMap((a, i) => {
        const b = turned[(i + 1) % turned.length]!;
        return a.y <= y !== b.y <= y ? [a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)] : [];
      }).sort((a, b) => a - b);
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        lines.push([crossings[i]!, crossings[i + 1]!].map((x) => ({ x: x * c - y * s, y: x * s + y * c })));
      }
    }
    return lines;
  });
}

/** Load stencil masters in source order. Empty masters have null art. */
export function readVisioStencil(bytes: Uint8Array, fileName: string): readonly VisioMasterArt[] {
  const { masters } = readVisio(bytes, fileName);
  if (!/\.(?:vssx|vsx)$/i.test(fileName)) throw new Error("Choose a .vssx or .vsx stencil.");
  return masters.map((master) => ({ id: master.id, name: master.name, art: visioStencilArt(master) }));
}

/** Vector master data in top-left coordinates, with the longer edge scaled to one. */
export function visioStencilArt(part: VisioPart): VisioStencilArt | null {
  const { ink, labels, ports } = visioGeometry(part);
  let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
  for (const path of ink) {
    for (const { x, y } of path.points) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      bottom = Math.min(bottom, y);
      top = Math.max(top, y);
    }
  }
  if (!Number.isFinite(left)) return null;
  const scale = Math.max(right - left, top - bottom) || 1;
  const normalize = ({ x, y }: Point) => ({ x: (x - left) / scale, y: (top - y) / scale });
  return {
    name: part.name,
    boundsIn: { left, right, bottom, top },
    width: (right - left) / scale,
    height: (top - bottom) / scale,
    paths: ink.flatMap((path) => {
      const as = (points: readonly Point[], stroke: string | null, fill: string | null, weight: number) => ({ points: points.map(normalize), stroke, fill, weight: weight / scale });
      const stroke = onWhite(path.stroke, path.strokeAlpha), fill = onWhite(path.fill, path.fillAlpha);
      const hatch = hatchInside(path);
      if (!hatch.length) return [as(path.points, stroke, fill, path.weight)];
      // The fill, its hatch, then the outline over both.
      return [as(path.points, null, fill, 0), ...hatch.map((line) => as(line, path.hatch!.color, null, 0.007)), ...(stroke ? [as(path.points, stroke, null, path.weight)] : [])];
    }),
    labels: labels.map((label) => ({ ...label, at: normalize(label.at), angle: -label.angle })),
    ports: ports.map(normalize),
  };
}

/** Turn stencil geometry and connection points into job blocks. */
export function visioStencilBlocks(
  bytes: Uint8Array, fileName: string, picks: readonly string[] = [], category = "Imported Visio",
  existingNames: readonly string[] = [],
): PlotAction[] {
  const masters = readVisioStencil(bytes, fileName);
  const selected = picks.length ? [...new Set(picks)].map((name) => {
    const master = masters.find((entry) => entry.name === name)
      ?? masters.find((entry) => entry.id === name);
    if (!master?.art) throw new Error(`No drawable Visio master matching "${name}".`);
    return master;
  }) : masters.filter((master) => master.art);
  if (!selected.length) throw new Error("The stencil has no drawable masters.");
  const taken = new Set(existingNames.map((name) => name.toLowerCase()));
  return [...new Set(selected)].map(({ name: displayName, art }) => {
    const base = displayName.trim();
    let name = base;
    for (let suffix = 2; taken.has(name.toLowerCase()); suffix++) name = `${base} (${suffix})`;
    taken.add(name.toLowerCase());
    const { width, height, paths, labels, ports } = art!;
    const x = (value: number) => value * 22 + (24 - width * 22) / 2;
    const y = (value: number) => value * 22 + (24 - height * 22) / 2;
    const primitives = [
      ...paths.map((path) => ({
        kind: "path",
        d: path.points.map((point, index) => `${index ? "L" : "M"} ${x(point.x)} ${y(point.y)}`).join(" ") + (path.fill ? " Z" : ""),
        stroke: path.stroke, fill: path.fill, weight: Math.max(0.001, Math.min(48, path.weight * 22)),
      })),
      ...labels.filter((label) => label.text).map((label) => ({
        kind: "text", x: x(label.at.x), y: y(label.at.y), text: label.text, size: 2,
        angle: label.angle * 180 / Math.PI,
      })),
    ];
    const fit = (value: number) => Math.min(24, Math.max(0, value));
    const customArt = vectorArt(primitives, ports.map((port, i) => ({
      id: `P${i + 1}`, x: fit(x(port.x)), y: fit(y(port.y)),
    })));
    return { type: "addBlock", name, category, figure: "equipment", prefix: "EQ", customArt };
  });
}
