import { CAMERAS, MOUNTS } from "./camera-catalog.ts";
import { keyBubbleScale } from "./annotate.ts";
import { digitBaseline, pt, wrap, type Drawing, type Face, type PathSeg, type Prim } from "./geometry.ts";
import { placeSymbol } from "./symbols/index.ts";
import { placeArt, placeStack } from "./scene-art.ts";
import { boundValue, rebind, type Text } from "./scene-bind.ts";
import { sceneById } from "./scenes/index.ts";
import type { Scene, SceneExtra } from "./scenes/types.ts";
import type { TypicalSpec } from "./types.ts";

/**
 * A typical drawn from a lifted Schneider scene (scenes/, lift-scene.py): his
 * column by construction, path for path and word for word, with crisp vector
 * art in his device boxes and the words that come from data bound to the
 * typical (scene-bind.ts). The parts, terminals and cables stay the typical's
 * data, so the model, the terminal editor and the schedules work as before.
 *
 * Output order: everything lifted (and the art in Schneider's boxes) first,
 * `lifted` prims long; words Plot had to set again follow. The collision
 * checker compares only those Plot-set prims with the rest.
 */

const segCache = new Map<string, PathSeg[]>();

export function parsePath(d: string): PathSeg[] {
  const hit = segCache.get(d);
  if (hit) return hit;
  const out: PathSeg[] = [];
  const re = /([MLCZ])([^MLCZ]*)/g;
  for (const m of d.matchAll(re)) {
    const n = m[2]!.trim() ? m[2]!.trim().split(/[\s,]+/).map(Number) : [];
    if (m[1] === "Z") out.push(["Z"]);
    else if (m[1] === "C") for (let i = 0; i + 5 < n.length + 0; i += 6) out.push(["C", n[i]!, n[i + 1]!, n[i + 2]!, n[i + 3]!, n[i + 4]!, n[i + 5]!]);
    else for (let i = 0; i + 1 < n.length; i += 2) out.push([i === 0 ? (m[1] as "M" | "L") : "L", n[i]!, n[i + 1]!]);
  }
  segCache.set(d, out);
  return out;
}

function faceOf(code: string): { font: Face; bold?: boolean; italic?: boolean } {
  const [fam, ...flags] = code.split("|");
  return { font: fam as Face, ...(flags.includes("b") ? { bold: true } : {}), ...(flags.includes("i") ? { italic: true } : {}) };
}

/** The art id a part draws with: its own `art`, else its catalog product's. */
function artOf(spec: TypicalSpec, part: string, tag?: string): string | undefined {
  const p = spec.parts.find((q) => q.id === part);
  if (!p) return undefined;
  // One product in two of his boxes (a front and a side view): the art for that box.
  if (tag && p.sceneArt?.[tag]) return p.sceneArt[tag];
  if (p.art) return p.art;
  // A part written out by hand (CAMERA_N1) names its product; the catalog knows its art.
  return [...Object.values(CAMERAS), ...Object.values(MOUNTS)].find((c) => `${c.maker} ${c.model}` === p.productId)?.art;
}

/**
 * Note paragraphs past the scene's own (an EDC note on a Schneider copy, such
 * as S2's PoE line): set in the notes' face and size, wrapped to the column,
 * one paragraph gap under the last note, or at `sceneNotesAt`.
 */
function extraNotes(spec: TypicalSpec, scene: Scene, groups: Map<string, Text[]>): Prim[] {
  const bound = [...groups.keys()].filter((k) => k.startsWith("note:")).map((k) => Number(k.slice(5)));
  const paras = spec.notes?.paragraphs ?? [];
  if (!bound.length || paras.length <= Math.max(...bound) + 1) return [];
  const last = Math.max(...bound);
  const lines = groups.get(`note:${last}`)!;
  const ref = lines[0]!;
  const lineH = lines.length > 1 ? lines[1]!.y - ref.y : (ref.size / 72) * 1.2;
  const first = groups.get("note:0");
  const gap = first && last > 0 ? groups.get("note:1")![0]!.y - first[first.length - 1]!.y : lineH * 2;
  const style = { font: (ref.font ?? "arial") as Face, bold: ref.bold, italic: ref.italic };
  let [x, y] = spec.sceneNotesAt ?? [ref.x, lines[lines.length - 1]!.y + gap];
  const out: Prim[] = [];
  for (let k = last + 1; k < paras.length; k++) {
    const words = wrap(paras[k]!, ref.size, scene.size[0] - x - 0.15, style);
    words.forEach((s, i) => out.push({ t: "text", x, y: y + i * lineH, s, size: ref.size, ...style, tag: `bound:note:${k}` }));
    y += (words.length - 1) * lineH + gap;
  }
  return out;
}

/**
 * Parts rows past the drawing's own keys (YMCA Camp Mason 5, Camden 4): set
 * under his last key row, at his row pitch, in his key words' face and size,
 * with the circled number where his circles sit. `below` is the last key
 * row's baseline and `left` its circles' left edge: his Note block under it
 * in that column moves down by `grow`, so nothing lands on it.
 */
function extraKeys(spec: TypicalSpec, scene: Scene, groups: Map<string, Text[]>): { prims: Prim[]; below: number; left: number; grow: number } | null {
  const extras = spec.keyExtras ?? [];
  const rows = [...groups].filter(([k, lines]) => k.startsWith("key:") && !lines[0]!.rot).map(([, lines]) => lines).sort((a, b) => a[0]!.y - b[0]!.y);
  if (!extras.length || !rows.length) return null;
  const last = rows[rows.length - 1]!;
  const ref = last[0]!;
  const lineH = last.length > 1 ? last[1]!.y - ref.y : (ref.size / 72) * 1.2;
  // His pitch from first line to first line; one row alone takes a line and a half.
  const pitch = rows.length > 1 ? (ref.y - rows[0]![0]!.y) / (rows.length - 1) - (rows[0]!.length - 1) * lineH : lineH * 1.5;
  const style = { font: (ref.font ?? "arial") as Face, bold: ref.bold, italic: ref.italic };
  const cx = ref.x - pt(6.77);
  let y = last[last.length - 1]!.y + pitch;
  const out: Prim[] = [];
  for (const e of extras) {
    const words = wrap([e.text, e.byOthers ? "(by others)" : ""].filter(Boolean).join(" "), ref.size, scene.size[0] - ref.x - 0.15, style);
    const cy = y - digitBaseline(ref.size);
    out.push(...placeSymbol("keyBubble", cx, cy, { tag: "keyList", scale: keyBubbleScale(e.key) }));
    out.push({ t: "text", x: cx, y, s: String(e.key), size: ref.size, anchor: "middle", ...style, tag: "keyDigit" });
    words.forEach((w, i) => out.push({ t: "text", x: ref.x, y: y + i * lineH, s: w, size: ref.size, ...style, tag: "bound:keyExtra" }));
    y += (words.length - 1) * lineH + pitch;
  }
  const below = last[last.length - 1]!.y;
  // His Note block starts a little left of the circles (R2: the heading sits under the circles' left edge).
  return { prims: out, below, left: cx - 0.25, grow: y - pitch - below };
}

/** His Note block, when it sits in the key's column under its last row, moved down to make room for the extra rows. */
function lower(prims: Prim[], at: { below: number; left: number; grow: number }, notes: ReadonlySet<Prim>): Prim[] {
  const isNote = (p: Prim) => p.t === "text" && (notes.has(p) || /^Notes?:$/.test(p.s.trim()) || p.tag?.startsWith("bound:note:") === true);
  return prims.map((p) => (p.t === "text" && isNote(p) && p.y > at.below + 0.01 && p.x >= at.left ? { ...p, y: p.y + at.grow } : p));
}

/** A scene item moved by (dx, dy) inches: a word run's origin, or every point of a path. */
function moveItem(it: Scene["items"][number], [dx, dy]: [number, number]): Scene["items"][number] {
  if (it[0] === "t") return [it[0], it[1] + dx, it[2] + dy, it[3], it[4], it[5], it[6], it[7], it[8]];
  if (it[0] !== "p") return it;
  const d = parsePath(it[1])
    .map((sg) => (sg[0] === "Z" ? "Z" : sg[0] === "C" ? `C${sg[1] + dx} ${sg[2] + dy} ${sg[3] + dx} ${sg[4] + dy} ${sg[5] + dx} ${sg[6] + dy}` : `${sg[0]}${sg[1] + dx} ${sg[2] + dy}`))
    .join("");
  return [it[0], d, it[2], it[3], it[4]];
}

export function sceneDrawing(spec: TypicalSpec, scene: Scene = sceneById(spec.scene!)): Drawing {
  const swap = new Set(spec.sceneSwap ?? []);
  const lifted: Prim[] = [];
  const later: Prim[] = [];
  const groups = new Map<string, Text[]>();
  const slots = new Map<string, number>();
  const stack = spec.sceneStack;
  const drop = new Set(spec.sceneDrop ?? []);
  const moved = new Map<number, [number, number]>();
  for (const m of spec.sceneMove ?? []) for (const k of m.items) moved.set(k, m.by);
  let stacked = false;
  // Copies go after the scene's own items, so the indices of drop, move and paths still name his items.
  const copies: Scene["items"] = [];
  for (const c of spec.sceneCopy ?? [])
    for (const k of c.items) {
      let it = moveItem(scene.items[k]!, c.by);
      if (it[0] === "t") {
        const x: SceneExtra = { ...(it[8] ?? {}) };
        if (c.bind?.[k]) x.bind = [c.bind[k]!, 0];
        else delete x.bind;
        it = [it[0], it[1], it[2], c.text?.[k] ?? it[3], it[4], it[5], it[6], it[7], x];
      }
      copies.push(it);
    }
  for (const [n, raw] of [...scene.items, ...copies].entries()) {
    if (drop.has(n)) continue;
    const redrawn = spec.scenePaths?.[n];
    const base = redrawn && raw[0] === "p" ? (["p", redrawn, raw[2], raw[3], raw[4]] as Scene["items"][number]) : raw;
    const it = moved.has(n) ? moveItem(base, moved.get(n)!) : base;
    if (it[0] === "a") {
      const a = scene.art[it[1]]!;
      // A swapped mounting stack is drawn once, where its first part's art is painted, joined part to part.
      if (stack?.parts.includes(a.part)) {
        if (stacked) continue;
        stacked = true;
        // A part the scene never had (N5's corner mount) starts the stack in the first stacked box there is.
        const head = (scene.art.find((x) => x.part === stack.parts[0]) ?? a)!;
        const arts = stack.parts.map((id) => artOf(spec, id)!);
        lifted.push(...placeStack(arts, { ...head, box: stack.box ?? head.box, rot: stack.rot ?? head.rot }, head.tag ?? "cameraArt"));
        continue;
      }
      const art = (!swap.has(a.part) && a.use) || artOf(spec, a.part, a.tag);
      if (!art || (a.from === "vector" && !swap.has(a.part))) continue;
      if (!spec.parts.some((p) => p.id === a.part)) continue;
      lifted.push(...placeArt(art, a, !swap.has(a.part), a.tag ?? "cameraArt"));
      continue;
    }
    const x: SceneExtra = (it[0] === "p" ? it[4] : it[8]) ?? {};
    if (x.tag?.startsWith("device:") && swap.has(x.tag.slice(7))) continue;
    if (it[0] === "p") {
      const [, d, w, fill] = it;
      lifted.push({
        t: "path", segs: parsePath(d), w, ...(fill ? { fill } : {}), ...(x.dash ? { dash: x.dash } : {}),
        ...(x.eo ? { evenOdd: true } : {}), ...(x.sc ? { stroke: x.sc } : {}), ...(x.tag ? { tag: x.tag } : {}),
      });
      continue;
    }
    const [, tx, ty, s, size, face, rot, len] = it;
    const title = x.tag === "title";
    const p: Text = { t: "text", x: title ? tx + len / 2 : tx, y: ty, s, size, ...faceOf(face), ...(rot ? { rot } : {}), len, ...(title ? { anchor: "middle" as const } : {}), ...(x.tag ? { tag: x.tag } : {}) };
    const src = x.bind?.[0] ?? (title ? "title" : undefined);
    if (!src) {
      lifted.push(p);
      continue;
    }
    if (!groups.has(src)) {
      groups.set(src, []);
      slots.set(src, lifted.length);
      lifted.push(p); // placeholder, settled below
    }
    groups.get(src)!.push(p);
  }
  // Bound words: Schneider's lines while the data agrees; set again (after `lifted`) when it does not.
  const dropped = new Set<number>();
  for (const [src, lines] of groups) {
    const at = slots.get(src)!;
    const centered = src === "title" || src.startsWith("label:") || src.startsWith("term:");
    // Level words wrap inside the column (an EDC title or key runs longer than Schneider's); turned words keep his one line.
    const room = src === "title" ? scene.size[0] - 0.4 : !lines[0]!.rot ? scene.size[0] - lines[0]!.x - 0.05 : undefined;
    const res = rebind(lines, boundValue(spec, src), centered, room, /^cable:.*:tickText$/.test(src) && !lines[0]!.rot);
    if (res.same) {
      lifted[at] = lines[0]!;
      lifted.push(...lines.slice(1));
    } else {
      dropped.add(at);
      later.push(...res.prims.map((q) => ({ ...q, tag: q.tag ?? `bound:${src}` })));
    }
  }
  later.push(...extraNotes(spec, scene, groups));
  let kept = lifted.filter((_, k) => !dropped.has(k));
  const keys = extraKeys(spec, scene, groups);
  if (!keys) return { width: scene.size[0], height: scene.size[1], prims: [...kept, ...later], lifted: kept.length };
  const notes = new Set<Prim>([...groups].filter(([k]) => k.startsWith("note:")).flatMap(([, lines]) => lines));
  kept = lower(kept, keys, notes);
  const set = [...lower(later, keys, notes), ...keys.prims];
  const bottom = Math.max(...[...kept, ...set].flatMap((p) => (p.t === "text" ? [p.y + 0.05] : [])));
  return { width: scene.size[0], height: Math.max(scene.size[1], bottom), prims: [...kept, ...set], lifted: kept.length };
}
