import type { DxfPath, DxfText, Pt } from "./dxf-geom.ts";
import type { DxfTag } from "./dxf-tags.ts";
import { mtextLines } from "./dxf-text.ts";

/**
 * MULTILEADER (a note with its leader, and MLINE's cousin in modern plans) as lines,
 * words and a block to place. Ported from CADCraft v0.6.2 `crates/io/src/dxf_mleader.rs`
 * (`parse`, `read`, `attach_point`: the CONTEXT_DATA, LEADER and LEADER_LINE sections
 * walked with a level), MIT OR Apache-2.0 (vendor/cadcraft/README.md). The style object
 * is not read: a floor plan underlay needs the note and where it points, not its look.
 */

export type MLeaderBlock = { readonly handle: string; readonly at: Pt; readonly scale: Pt; readonly rotation: number };
export type MLeaderShapes = { readonly paths: DxfPath[]; readonly texts: DxfText[]; readonly block: MLeaderBlock | null };

const MAX_LINES = 4096;
const MAX_VERTICES = 100_000;

type Root = { landing: Pt | null; dogleg: number | null; dir: Pt | null; lines: Pt[][] };

const num = (tag: DxfTag): number => {
  const n = Number(tag.value);
  return Number.isFinite(n) ? n : 0;
};

/** The attachment (1..9, MTEXT's) from the text side and the line the landing points at. */
function attachOf(side: number, leftAttach: number | null, rightAttach: number | null, textLeftOfLanding: boolean): number {
  const col = Math.min(3, Math.max(1, side || 1));
  const how = (textLeftOfLanding ? rightAttach ?? leftAttach : leftAttach ?? rightAttach) ?? 0;
  const row = how === 2 || how === 9 ? 1 : how >= 3 && how <= 5 ? 2 : 0;
  return row * 3 + col;
}

/** An arrowhead as a closed outline: its point at `tip`, pointing away from `from`. */
function arrowhead(tip: Pt, from: Pt, size: number): DxfPath | null {
  const len = Math.hypot(from.x - tip.x, from.y - tip.y);
  if (!(size > 0) || len < 1e-9) return null;
  const [ux, uy] = [(from.x - tip.x) / len, (from.y - tip.y) / len];
  const back = { x: tip.x + ux * size, y: tip.y + uy * size };
  const w = size / 6;
  return { from: tip, segs: [{ to: { x: back.x - uy * w, y: back.y + ux * w } }, { to: { x: back.x + uy * w, y: back.y - ux * w } }], closed: true };
}

export function mleaderShapes(tags: readonly DxfTag[]): MLeaderShapes {
  const start = tags.findIndex((t) => t.code === 100 && t.value.trim() === "AcDbMLeader");
  let level: "entity" | "context" | "root" | "line" = "entity";
  const roots: Root[] = [];
  const ctx = { text: null as string | null, at: { x: NaN, y: NaN }, dir: { x: 0, y: 0 }, height: 0, width: 0, spacing: 1, side: 0, hasText: null as boolean | null, hasBlock: null as boolean | null };
  const ent = { leaderType: 1, doglegOn: true, dogleg: 0, arrow: 0, content: 0, left: null as number | null, right: null as number | null, block: "" };
  const blk = { handle: "", at: { x: NaN, y: NaN }, scale: { x: 1, y: 1 }, rotation: 0 };
  let arrowCtx = 0;
  let [lines, vertices] = [0, 0];
  for (const tag of tags.slice(start + 1)) {
    const c = tag.code;
    const v = num(tag);
    const root = roots[roots.length - 1];
    if (level === "entity") {
      if (c === 300 && tag.value.trim().startsWith("CONTEXT_DATA")) level = "context";
      else if (c === 170) ent.leaderType = v;
      else if (c === 291) ent.doglegOn = v !== 0;
      else if (c === 41) ent.dogleg = v;
      else if (c === 42) ent.arrow = v;
      else if (c === 172) ent.content = v;
      else if (c === 344) ent.block = tag.value.trim().toUpperCase();
      else if (c === 173) ent.left ??= v;
      else if (c === 95) ent.right ??= v;
    } else if (level === "context") {
      if (c === 301) level = "entity";
      else if (c === 302 && tag.value.trim().startsWith("LEADER")) {
        roots.push({ landing: null, dogleg: null, dir: null, lines: [] });
        level = "root";
      } else if (c === 41) ctx.height = v;
      else if (c === 140) arrowCtx = v;
      else if (c === 290) ctx.hasText = v !== 0;
      else if (c === 304) ctx.text = tag.value;
      else if (c === 12) ctx.at = { x: v, y: ctx.at.y };
      else if (c === 22) ctx.at = { x: ctx.at.x, y: v };
      else if (c === 13) ctx.dir = { x: v, y: ctx.dir.y };
      else if (c === 23) ctx.dir = { x: ctx.dir.x, y: v };
      else if (c === 43) ctx.width = v;
      else if (c === 45) ctx.spacing = v;
      else if (c === 171) ctx.side = v;
      else if (c === 174) ent.left = v;
      else if (c === 175) ent.right = v;
      else if (c === 296) ctx.hasBlock = v !== 0;
      else if (c === 341) blk.handle = tag.value.trim().toUpperCase();
      else if (c === 15) blk.at = { x: v, y: blk.at.y };
      else if (c === 25) blk.at = { x: blk.at.x, y: v };
      else if (c === 16) blk.scale = { x: v || 1, y: blk.scale.y };
      else if (c === 26) blk.scale = { x: blk.scale.x, y: v || 1 };
      else if (c === 46) blk.rotation = v;
    } else if (level === "root" && root) {
      if (c === 303) level = "context";
      else if (c === 301) level = "entity";
      else if (c === 304 && tag.value.trim().startsWith("LEADER_LINE")) {
        if (lines < MAX_LINES) root.lines.push([]);
        lines += 1;
        level = "line";
      } else if (c === 10) root.landing = { x: v, y: root.landing?.y ?? 0 };
      else if (c === 20 && root.landing) root.landing = { x: root.landing.x, y: v };
      else if (c === 11) root.dir = { x: v, y: root.dir?.y ?? 0 };
      else if (c === 21 && root.dir) root.dir = { x: root.dir.x, y: v };
      else if (c === 40) root.dogleg = v;
    } else if (level === "line" && root) {
      const line = lines <= MAX_LINES ? root.lines[root.lines.length - 1] : undefined;
      if (c === 305) level = "root";
      else if (c === 303) level = "context";
      else if (c === 301) level = "entity";
      else if (c === 10 && line && vertices < MAX_VERTICES) {
        line.push({ x: v, y: 0 });
        vertices += 1;
      } else if (c === 20 && line && line.length > 0) line[line.length - 1] = { x: line[line.length - 1]!.x, y: v };
    }
  }
  return shapesOf(roots, ctx, ent, blk, arrowCtx > 0 ? arrowCtx : ent.arrow);
}

type Ctx = { text: string | null; at: Pt; dir: Pt; height: number; width: number; spacing: number; side: number; hasText: boolean | null; hasBlock: boolean | null };
type Ent = { leaderType: number; doglegOn: boolean; dogleg: number; arrow: number; content: number; left: number | null; right: number | null; block: string };
type Blk = { handle: string; at: Pt; scale: Pt; rotation: number };

const H_ALIGN = ["left", "center", "right"] as const;

function shapesOf(roots: readonly Root[], ctx: Ctx, ent: Ent, blk: Blk, arrow: number): MLeaderShapes {
  const paths: DxfPath[] = [];
  const textAt = Number.isFinite(ctx.at.x) && Number.isFinite(ctx.at.y) ? ctx.at : null;
  const landing0 = roots.find((r) => r.landing)?.landing ?? textAt ?? { x: 0, y: 0 };
  // Leader type 0 draws no leader at all; each line runs from its arrowhead to its landing, then the dogleg.
  if (ent.leaderType !== 0) {
    for (const root of roots) {
      for (const line of root.lines) {
        const pts = root.landing ? [...line, root.landing] : line;
        if (pts.length < 2) continue;
        paths.push({ from: pts[0]!, segs: pts.slice(1).map((to) => ({ to })), closed: false });
        const head = arrowhead(pts[0]!, pts[1]!, arrow);
        if (head) paths.push(head);
      }
      const len = ent.doglegOn ? root.dogleg ?? ent.dogleg : 0;
      const dir = root.dir && Math.hypot(root.dir.x, root.dir.y) > 1e-9 ? root.dir : null;
      if (root.landing && dir && len > 0 && root.lines.length > 0) {
        const k = len / Math.hypot(dir.x, dir.y);
        paths.push({ from: root.landing, segs: [{ to: { x: root.landing.x + dir.x * k, y: root.landing.y + dir.y * k } }], closed: false });
      }
    }
  }
  const hasBlock = ctx.hasBlock ?? ent.content === 1;
  const hasText = !hasBlock && (ctx.hasText ?? ent.content === 2);
  const texts: DxfText[] = [];
  const height = ctx.height > 0 ? ctx.height : 0.18;
  const read = hasText && ctx.text ? mtextLines(ctx.text, height) : [];
  const lines = read.map((line) => line.text);
  if (lines.some((line) => line.trim())) {
    const at = textAt ?? landing0;
    const attach = attachOf(ctx.side, ent.left, ent.right, at.x < landing0.x);
    const row = Math.floor((attach - 1) / 3);
    texts.push({
      at,
      height,
      rotation: ctx.dir.x !== 0 || ctx.dir.y !== 0 ? Math.atan2(ctx.dir.y, ctx.dir.x) : 0,
      lines,
      ...(read.some((line) => line.size !== 1) ? { sizes: read.map((line) => line.size) } : {}),
      h: H_ALIGN[(attach - 1) % 3]!,
      v: row === 0 ? "top" : row === 1 ? "middle" : "bottom",
      widthFactor: 1,
      wrap: Math.max(0, ctx.width),
      spacing: (5 / 3) * (ctx.spacing > 0 ? ctx.spacing : 1),
    });
  }
  const handle = blk.handle || ent.block;
  const block = hasBlock && handle ? { handle, at: Number.isFinite(blk.at.x) ? blk.at : landing0, scale: blk.scale, rotation: blk.rotation } : null;
  return { paths, texts, block };
}
