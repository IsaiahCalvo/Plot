import { compose, IDENTITY, rotate, scaleBy, transformPath, transformText, translate, type Affine, type DxfPath, type DxfText } from "./dxf-geom.ts";
import { entityShapes, mirroredOcs, meshPaths, polylinePath } from "./dxf-entities.ts";
import { DXF_MAX_PIECES, dxfRecords, dxfSections, readDxfTags, Tags, type DxfRecord } from "./dxf-tags.ts";
import { dxfExtents, dropFarOff, type DxfBox } from "./dxf-extents.ts";
import { mleaderShapes } from "./dxf-mleader.ts";
import { unitsByDimensions, unitsOf, type DxfUnits } from "./dxf-units.ts";

export { DXF_MAX_PIECES, unitsOf, type DxfUnits };

/**
 * A DXF's model space as lines and words in the drawing's own units, ready
 * to draw as a floor plan (dxf-to-pdf.ts). Ported from CADCraft v0.6.2
 * `crates/io/src/dxf_read.rs` (`read`, `header`, `tables` for layers,
 * `parse_entities` for POLYLINE/VERTEX and INSERT/ATTRIB runs, the INSERT arm
 * with MINSERT rows and columns), MIT OR Apache-2.0 (vendor/cadcraft/README.md).
 * Blocks are drawn into place (nested, scaled, turned, mirrored); layers that are
 * off, frozen or set not to plot are skipped; paper space is left out.
 */

export type DxfPlan = {
  readonly paths: readonly DxfPath[];
  readonly texts: readonly DxfText[];
  readonly units: DxfUnits;
  /** Model-space box of what is drawn, drawing units. */
  readonly extents: DxfBox;
  /** Straight and curved pieces drawn. */
  readonly pieces: number;
  /** True when the file had more than the cap, and the rest was left out. */
  readonly capped: boolean;
  /** Shapes left out because they sat far off the plan (a stray line miles away). */
  readonly farOff: number;
  /** The layers that drew something, as the file names them, in its layer table's order. */
  readonly layers: readonly string[];
};

export const DXF_MAX_TEXTS = 25_000;
/** Block references drawn at most, so an empty block in a huge MINSERT can't hang the page. */
const MAX_INSERTS = 200_000;
const MAX_DEPTH = 24;

type Layer = { readonly hidden: boolean; /** As the file spells it: A-Wall, not A-WALL. */ readonly name: string };

function layersOf(tables: readonly { code: number; value: string }[]): Map<string, Layer> {
  const out = new Map<string, Layer>();
  for (const record of dxfRecords(tables)) {
    if (record.type !== "LAYER") continue;
    const t = new Tags(record.tags);
    const spelled = t.str(2).trim();
    const name = spelled.toUpperCase();
    if (!name) continue;
    // Off is a negative color; 1 in the flags is frozen; 290 0 never plots. Defpoints never plots either.
    const hidden = t.int(62, 7) < 0 || (t.int(70) & 1) !== 0 || (t.has(290) && t.int(290) === 0) || name === "DEFPOINTS";
    out.set(name, { hidden, name: spelled });
  }
  return out;
}

function blockNamesOf(tables: readonly { code: number; value: string }[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const record of dxfRecords(tables)) {
    if (record.type !== "BLOCK_RECORD") continue;
    const t = new Tags(record.tags);
    const handle = t.str(5).trim().toUpperCase();
    if (handle) out.set(handle, t.str(2).trim().toUpperCase());
  }
  return out;
}

type Block = { readonly name: string; readonly base: { x: number; y: number }; readonly records: readonly DxfRecord[] };

function blocksOf(section: readonly { code: number; value: string }[]): Map<string, Block> {
  const out = new Map<string, Block>();
  const records = dxfRecords(section);
  let i = 0;
  while (i < records.length) {
    const record = records[i]!;
    if (record.type !== "BLOCK") {
      i += 1;
      continue;
    }
    const t = new Tags(record.tags);
    let j = i + 1;
    while (j < records.length && records[j]!.type !== "ENDBLK") j += 1;
    out.set(t.str(2).trim().toUpperCase(), { name: t.str(2).trim(), base: { x: t.num(10), y: t.num(20) }, records: records.slice(i + 1, j) });
    i = j + 1;
  }
  return out;
}

type Out = { paths: DxfPath[]; texts: DxfText[]; pieces: number; inserts: number; capped: boolean; paper: number };
type Ctx = { readonly m: Affine; readonly inherit: string | null; readonly depth: number; readonly active: ReadonlySet<string>; /** The tags the reference fills in itself. */ readonly filled?: ReadonlySet<string> };

class Walker {
  readonly out: Out = { paths: [], texts: [], pieces: 0, inserts: 0, capped: false, paper: 0 };
  private readonly layers: Map<string, Layer>;
  private readonly blocks: Map<string, Block>;
  private readonly maxPieces: number;
  private readonly blockNames: ReadonlyMap<string, string>;
  private meshPieces = 0;

  constructor(layers: Map<string, Layer>, blocks: Map<string, Block>, maxPieces: number, blockNames: ReadonlyMap<string, string>) {
    this.layers = layers;
    this.blocks = blocks;
    this.maxPieces = maxPieces;
    this.blockNames = blockNames;
  }

  /** The layer an entity draws on: one on layer 0 inside a block takes its reference's. */
  private layerOf(t: Tags, ctx: Ctx): string {
    const own = t.str(8, "0").trim().toUpperCase();
    return own === "0" && ctx.inherit ? ctx.inherit : own;
  }

  /** The layer's name as the file spells it, for the PDF layer it becomes. */
  private spelled(layer: string): string {
    return this.layers.get(layer)?.name ?? layer;
  }

  private add(paths: readonly DxfPath[], texts: readonly DxfText[], m: Affine, layer: string): void {
    const plain = m === IDENTITY;
    const named = this.spelled(layer);
    for (const path of paths) {
      if (this.out.pieces + path.segs.length > this.maxPieces) {
        this.out.capped = true;
        return;
      }
      this.out.pieces += path.segs.length;
      this.out.paths.push({ ...(plain ? path : transformPath(m, path)), layer: named });
    }
    for (const text of texts) {
      if (this.out.texts.length >= DXF_MAX_TEXTS) {
        this.out.capped = true;
        return;
      }
      this.out.texts.push({ ...(plain ? text : transformText(m, text)), layer: named });
    }
  }

  walk(records: readonly DxfRecord[], ctx: Ctx): void {
    let i = 0;
    while (i < records.length && !this.out.capped) {
      const { type, tags } = records[i]!;
      i += 1;
      const t = new Tags(tags);
      // The records that belong to this one: a POLYLINE's vertices, an INSERT's attributes.
      const followers: Tags[] = [];
      const wants = type === "POLYLINE" ? "VERTEX" : type === "INSERT" && t.int(66) === 1 ? "ATTRIB" : null;
      if (wants) {
        while (i < records.length && records[i]!.type === wants) followers.push(new Tags(records[i++]!.tags));
        if (records[i]?.type === "SEQEND") i += 1;
      }
      if (type === "VERTEX" || type === "SEQEND" || type === "ATTRIB") continue;
      if (ctx.depth === 0 && t.int(67) === 1) {
        this.out.paper += 1;
        continue;
      }
      const layer = this.layerOf(t, ctx);
      if (t.int(60) === 1 || this.layers.get(layer)?.hidden) continue;
      if (type === "POLYLINE") {
        const mesh = meshPaths(t, followers);
        const path = mesh ? null : polylinePath(t, followers);
        if (mesh) this.addMesh(mesh, ctx.m, layer);
        else if (path) this.add([path], [], ctx.m, layer);
      } else if (type === "ACAD_TABLE") {
        // A table draws its cells as an anonymous block, placed like an INSERT.
        const own = tags.findIndex((tag) => tag.code === 100 && tag.value.trim() === "AcDbTable");
        this.insert("INSERT", own > 0 ? new Tags(tags.slice(0, own)) : t, layer, ctx);
      } else if (type === "MULTILEADER" || type === "MLEADER") {
        const shapes = mleaderShapes(tags);
        this.add(shapes.paths, shapes.texts, ctx.m, layer);
        const name = shapes.block ? this.blockNames.get(shapes.block.handle) : undefined;
        if (shapes.block && name) {
          const { at, scale, rotation } = shapes.block;
          const place = [[2, name], [10, at.x], [20, at.y], [41, scale.x], [42, scale.y], [50, (rotation * 180) / Math.PI]] as const;
          this.insert("INSERT", new Tags(place.map(([code, value]) => ({ code, value: String(value) }))), layer, ctx);
        }
      } else if (type === "INSERT" || type === "DIMENSION") {
        this.insert(type, t, layer, ctx, new Set(followers.map((one) => one.str(2).trim().toUpperCase())));
        for (const attrib of followers) {
          const shapes = entityShapes("ATTRIB", attrib.list);
          const own = this.layerOf(attrib, ctx);
          if (shapes && !this.layers.get(own)?.hidden) this.add(shapes.paths, shapes.texts, ctx.m, own);
        }
      } else {
        // A block's fixed words, unless the reference carries them too.
        if (type === "ATTDEF" && (ctx.depth === 0 || ctx.filled?.has(t.str(2).trim().toUpperCase()))) continue;
        const shapes = entityShapes(type, tags);
        if (shapes && (type === "3DFACE" || type === "MESH")) this.addMesh(shapes.paths, ctx.m, layer);
        else if (shapes) this.add(shapes.paths, shapes.texts, ctx.m, layer);
      }
    }
  }

  /** A 3D shape's edges, up to a quarter of what a plan may hold: a finely cut chair must not push the walls out. */
  private addMesh(paths: readonly DxfPath[], m: Affine, layer: string): void {
    if (this.meshPieces + paths.length > this.maxPieces / 4) return;
    this.meshPieces += paths.length;
    this.add(paths, [], m, layer);
  }

  private insert(type: string, t: Tags, layer: string, ctx: Ctx, filled?: ReadonlySet<string>): void {
    const name = t.str(2).trim().toUpperCase();
    const block = this.blocks.get(name);
    if (!block || ctx.depth >= MAX_DEPTH || ctx.active.has(name)) return;
    const active = new Set(ctx.active).add(name);
    const next = (m: Affine): Ctx => ({ m, inherit: layer, depth: ctx.depth + 1, active, filled });
    // A dimension's block is drawn where it is, in the coordinates around it.
    if (type === "DIMENSION") {
      this.out.inserts += 1;
      this.walk(block.records, next(ctx.m));
      return;
    }
    const mirror = mirroredOcs(t);
    const sx = (mirror ? -1 : 1) * t.num(41, 1);
    const sy = t.num(42, 1);
    const rot = ((mirror ? -1 : 1) * t.num(50) * Math.PI) / 180;
    const at = { x: (mirror ? -1 : 1) * t.num(10), y: t.num(20) };
    const cols = Math.min(10_000, Math.max(1, t.int(70, 1)));
    const rows = Math.min(10_000, Math.max(1, t.int(71, 1)));
    const colGap = (mirror ? -1 : 1) * t.num(44);
    const rowGap = t.num(45);
    const place = compose(translate(at.x, at.y), rotate(rot));
    const shape = compose(scaleBy(sx, sy), translate(-block.base.x, -block.base.y));
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (this.out.capped || this.out.inserts >= MAX_INSERTS) {
          this.out.capped = true;
          return;
        }
        this.out.inserts += 1;
        const cell = compose(place, compose(translate(c * colGap, r * rowGap), shape));
        this.walk(block.records, next(compose(ctx.m, cell)));
      }
    }
  }
}

/** Read a text or binary DXF. Throws plain words for a DWG, or a file with nothing in model space. */
export function readDxf(bytes: Uint8Array, options: { maxPieces?: number } = {}): DxfPlan {
  const sections = dxfSections(readDxfTags(bytes));
  const entities = sections.get("ENTITIES");
  if (!entities) throw new Error("Plot can't find a drawing in that DXF. Save the floor plan from CAD as DXF and try again.");
  const blocks = blocksOf(sections.get("BLOCKS") ?? []);
  const records = dxfRecords(entities);
  const tables = sections.get("TABLES") ?? [];
  const table = layersOf(tables);
  const walker = new Walker(table, blocks, options.maxPieces ?? DXF_MAX_PIECES, blockNamesOf(tables));
  walker.walk(records, { m: IDENTITY, inherit: null, depth: 0, active: new Set() });
  const { paths, texts, farOff } = dropFarOff(walker.out.paths, walker.out.texts);
  const extents = dxfExtents(paths, texts);
  if (!extents) {
    throw new Error(walker.out.paper > 0
      ? "That DXF has nothing in model space. Plot opens the floor plan drawn in model space, not on a layout."
      : "That DXF has nothing Plot can draw. Check that the floor plan's layers are on and thawed, then save it again.");
  }
  const pieces = paths.reduce((sum, path) => sum + path.segs.length, 0);
  const units = unitsByDimensions(records, (name) => blocks.get(name)?.records, unitsOf(sections.get("HEADER") ?? []));
  const drawn = new Set([...paths, ...texts].map((one) => one.layer ?? "0"));
  const order = [...table.values()].map((layer) => layer.name);
  const layers = [...order.filter((name) => drawn.has(name)), ...[...drawn].filter((name) => !order.includes(name))];
  return { paths, texts, units, extents, pieces, capped: walker.out.capped, farOff, layers };
}

/** Read named definitions without requiring an ENTITIES section or an INSERT on the plan. */
export function readDxfBlocks(bytes: Uint8Array) {
  const sections = dxfSections(readDxfTags(bytes));
  const blocks = blocksOf(sections.get("BLOCKS") ?? []);
  const tables = sections.get("TABLES") ?? [];
  const layers = layersOf(tables);
  const names = blockNamesOf(tables);
  return {
    names: [...blocks.values()].map((b) => b.name).filter(Boolean),
    drawing(name: string) {
      const key = name.toUpperCase();
      const block = blocks.get(key);
      if (!block) throw new Error(`No CAD block named ${name}.`);
      const walker = new Walker(layers, blocks, 30_000, names);
      walker.walk(block.records, { m: IDENTITY, inherit: null, depth: 1, active: new Set([key]) });
      if (walker.out.capped) throw new Error(`CAD block ${name} has too many drawing parts.`);
      return walker.out;
    },
  };
}
