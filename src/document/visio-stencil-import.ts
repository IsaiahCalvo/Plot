import { visioGeometry, type Point } from "./visio-geometry.ts";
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
    paths: ink.map((path) => ({ ...path, points: path.points.map(normalize), weight: path.weight / scale })),
    labels: labels.map((label) => ({ ...label, at: normalize(label.at), angle: -label.angle })),
    ports: ports.map(normalize),
  };
}
