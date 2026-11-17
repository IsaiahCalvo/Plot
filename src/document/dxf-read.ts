import { compose, IDENTITY, rotate, scaleBy, transformPath, transformText, translate, type Affine, type DxfPath, type DxfText } from "./dxf-geom.ts";
import { entityShapes, mirroredOcs, polylinePath } from "./dxf-entities.ts";
import { dxfRecords, dxfSections, readDxfTags, Tags, type DxfRecord } from "./dxf-tags.ts";
import { dxfExtents, dropFarOff, type DxfBox } from "./dxf-extents.ts";

/**
 * A text DXF's model space as lines and words in the drawing's own units, ready
 * to draw as a floor plan (dxf-to-pdf.ts). Ported from CADCraft v0.6.2
 * `crates/io/src/dxf_read.rs` (`read`, `header`, `tables` for layers,
 * `parse_entities` for POLYLINE/VERTEX and INSERT/ATTRIB runs, the INSERT arm
 * with MINSERT rows and columns), MIT OR Apache-2.0 (vendor/cadcraft/README.md).
 * Blocks are drawn into place (nested, scaled, turned, mirrored); layers that are
 * off, frozen or set not to plot are skipped; paper space is left out.
 */

export type DxfUnits = {
  /** $INSUNITS as the file gives it; 0 when it has none. */
  readonly code: number;
  readonly name: string;
  readonly inchesPerUnit: number;
  /** True when the file does not say and Plot took inches (or millimeters for a metric file). */
  readonly guessed: boolean;
};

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
};

/** Pieces drawn at most: a full architect's floor is 50,000 to 150,000. */
export const DXF_MAX_PIECES = 250_000;
export const DXF_MAX_TEXTS = 25_000;
/** Block references drawn at most, so an empty block in a huge MINSERT can't hang the page. */
const MAX_INSERTS = 200_000;
const MAX_DEPTH = 24;

const UNITS: Readonly<Record<number, readonly [string, number]>> = {
  1: ["inches", 1],
  2: ["feet", 12],
  3: ["miles", 63360],
  4: ["millimeters", 1 / 25.4],
  5: ["centimeters", 1 / 2.54],
  6: ["meters", 1 / 0.0254],
  7: ["kilometers", 1000 / 0.0254],
  8: ["microinches", 1e-6],
  9: ["mils", 1e-3],
  10: ["yards", 36],
  14: ["decimeters", 1 / 0.254],
  21: ["US survey feet", 1200 / 3937 / 0.0254],
};

function headerVar(tags: readonly { code: number; value: string }[], name: string): number | null {
  const at = tags.findIndex((t) => t.code === 9 && t.value.trim() === name);
  const next = at >= 0 ? tags[at + 1] : undefined;
  const n = next ? Number(next.value) : Number.NaN;
  return Number.isFinite(n) ? n : null;
}

export function unitsOf(header: readonly { code: number; value: string }[]): DxfUnits {
  const code = Math.trunc(headerVar(header, "$INSUNITS") ?? 0);
  const known = UNITS[code];
  if (known) return { code, name: known[0], inchesPerUnit: known[1], guessed: false };
  // No units: a metric drawing ($MEASUREMENT 1) is in millimeters, anything else in inches.
  return headerVar(header, "$MEASUREMENT") === 1 ? { code, name: "millimeters", inchesPerUnit: 1 / 25.4, guessed: true } : { code, name: "inches", inchesPerUnit: 1, guessed: true };
}

type Layer = { readonly hidden: boolean };

function layersOf(tables: readonly { code: number; value: string }[]): Map<string, Layer> {
  const out = new Map<string, Layer>();
  for (const record of dxfRecords(tables)) {
    if (record.type !== "LAYER") continue;
    const t = new Tags(record.tags);
    const name = t.str(2).trim().toUpperCase();
    if (!name) continue;
    // Off is a negative color; 1 in the flags is frozen; 290 0 never plots. Defpoints never plots either.
    const hidden = t.int(62, 7) < 0 || (t.int(70) & 1) !== 0 || (t.has(290) && t.int(290) === 0) || name === "DEFPOINTS";
    out.set(name, { hidden });
  }
  return out;
}

type Block = { readonly base: { x: number; y: number }; readonly records: readonly DxfRecord[] };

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
    out.set(t.str(2).trim().toUpperCase(), { base: { x: t.num(10), y: t.num(20) }, records: records.slice(i + 1, j) });
    i = j + 1;
  }
  return out;
}

type Out = { paths: DxfPath[]; texts: DxfText[]; pieces: number; inserts: number; capped: boolean; paper: number };
type Ctx = { readonly m: Affine; readonly inherit: string | null; readonly depth: number; readonly active: ReadonlySet<string> };

class Walker {
  readonly out: Out = { paths: [], texts: [], pieces: 0, inserts: 0, capped: false, paper: 0 };
  constructor(
    private readonly layers: Map<string, Layer>,
    private readonly blocks: Map<string, Block>,
    private readonly maxPieces: number,
  ) {}

  /** The layer an entity draws on: one on layer 0 inside a block takes its reference's. */
  private layerOf(t: Tags, ctx: Ctx): string {
    const own = t.str(8, "0").trim().toUpperCase();
    return own === "0" && ctx.inherit ? ctx.inherit : own;
  }

  private add(paths: readonly DxfPath[], texts: readonly DxfText[], m: Affine): void {
    const plain = m === IDENTITY;
    for (const path of paths) {
      if (this.out.pieces + path.segs.length > this.maxPieces) {
        this.out.capped = true;
        return;
      }
      this.out.pieces += path.segs.length;
      this.out.paths.push(plain ? path : transformPath(m, path));
    }
    for (const text of texts) {
      if (this.out.texts.length >= DXF_MAX_TEXTS) {
        this.out.capped = true;
        return;
      }
      this.out.texts.push(plain ? text : transformText(m, text));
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
        const path = polylinePath(t, followers);
        if (path) this.add([path], [], ctx.m);
      } else if (type === "INSERT" || type === "DIMENSION") {
        this.insert(type, t, layer, ctx);
        for (const attrib of followers) {
          const shapes = entityShapes("ATTRIB", attrib.list);
          if (shapes && !this.layers.get(this.layerOf(attrib, ctx))?.hidden) this.add(shapes.paths, shapes.texts, ctx.m);
        }
      } else {
        const shapes = entityShapes(type, tags);
        if (shapes) this.add(shapes.paths, shapes.texts, ctx.m);
      }
    }
  }

  private insert(type: string, t: Tags, layer: string, ctx: Ctx): void {
    const name = t.str(2).trim().toUpperCase();
    const block = this.blocks.get(name);
    if (!block || ctx.depth >= MAX_DEPTH || ctx.active.has(name)) return;
    const active = new Set(ctx.active).add(name);
    const next = (m: Affine): Ctx => ({ m, inherit: layer, depth: ctx.depth + 1, active });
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

/** Read a text DXF. Throws plain words for a binary DXF, a DWG, or a file with nothing in model space. */
export function readDxf(bytes: Uint8Array, options: { maxPieces?: number } = {}): DxfPlan {
  const sections = dxfSections(readDxfTags(bytes));
  const entities = sections.get("ENTITIES");
  if (!entities) throw new Error("Plot can't find a drawing in that DXF. Save the floor plan from CAD as DXF and try again.");
  const walker = new Walker(layersOf(sections.get("TABLES") ?? []), blocksOf(sections.get("BLOCKS") ?? []), options.maxPieces ?? DXF_MAX_PIECES);
  walker.walk(dxfRecords(entities), { m: IDENTITY, inherit: null, depth: 0, active: new Set() });
  const { paths, texts, farOff } = dropFarOff(walker.out.paths, walker.out.texts);
  const extents = dxfExtents(paths, texts);
  if (!extents) {
    throw new Error(walker.out.paper > 0
      ? "That DXF has nothing in model space. Plot opens the floor plan drawn in model space, not on a layout."
      : "That DXF has nothing Plot can draw. Check that the floor plan's layers are on and thawed, then save it again.");
  }
  const pieces = paths.reduce((sum, path) => sum + path.segs.length, 0);
  return { paths, texts, units: unitsOf(sections.get("HEADER") ?? []), extents, pieces, capped: walker.out.capped, farOff };
}
