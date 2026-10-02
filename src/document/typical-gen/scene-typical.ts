import { CAMERAS, MOUNTS } from "./camera-catalog.ts";
import type { Drawing, Face, PathSeg, Prim } from "./geometry.ts";
import { placeArt } from "./scene-art.ts";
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

export function sceneDrawing(spec: TypicalSpec, scene: Scene = sceneById(spec.scene!)): Drawing {
  const swap = new Set(spec.sceneSwap ?? []);
  const lifted: Prim[] = [];
  const later: Prim[] = [];
  const groups = new Map<string, Text[]>();
  const slots = new Map<string, number>();
  for (const it of scene.items) {
    if (it[0] === "a") {
      const a = scene.art[it[1]]!;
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
  const drop = new Set<number>();
  for (const [src, lines] of groups) {
    const at = slots.get(src)!;
    const centered = src === "title" || src.startsWith("label:") || src.startsWith("term:");
    // Level words wrap inside the column (an EDC title or key runs longer than Schneider's); turned words keep his one line.
    const room = src === "title" ? scene.size[0] - 0.4 : !lines[0]!.rot ? scene.size[0] - lines[0]!.x - 0.05 : undefined;
    const res = rebind(lines, boundValue(spec, src), centered, room);
    if (res.same) {
      lifted[at] = lines[0]!;
      lifted.push(...lines.slice(1));
    } else {
      drop.add(at);
      later.push(...res.prims.map((q) => ({ ...q, tag: q.tag ?? `bound:${src}` })));
    }
  }
  const kept = lifted.filter((_, k) => !drop.has(k));
  return { width: scene.size[0], height: scene.size[1], prims: [...kept, ...later], lifted: kept.length };
}
