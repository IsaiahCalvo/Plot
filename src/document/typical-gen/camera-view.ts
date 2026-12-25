import { boxLabel } from "./box-label.ts";
import { TEXT, bounds, pt, textWidth, type Box, type Prim } from "./geometry.ts";
import { bubble } from "./door-view.ts";
import { keyNumbers } from "./parts.ts";
import { artSize } from "./camera-draw.ts";
import { placeCallouts, type Callout } from "./camera-callouts.ts";
import type { CableSpec, CeilingContext, CeilingView, PartSpec, TypicalSpec } from "./types.ts";

/**
 * Camera mounting views other than SE-011 N1's two (ceiling-view.ts keeps
 * those exactly): pendant, wall, wall arm, corner, pole, soffit, elevator,
 * door top and pinhole, plus recessed and surface views for any camera.
 * Each scene draws the building (slab, ceiling, wall, pole, cab), the
 * manufacturer's art at one scale, boxes, conduit and cords; then key
 * bubbles go on the parts and callouts are placed collision-free beside it.
 */

export const VIEW_W = pt(216);
export const SLAB_H = pt(4.5);
export const TILE_H = pt(4.5);

/** What a scene draws: lines and surface words, the callouts it wants, where bubbles go. */
export interface Scene {
  prims: Prim[];
  callouts: Callout[];
  bubbles: { part: string; at: [number, number] }[];
  /** The assembly the callout columns stand beside. */
  focus: Box;
  /** Lowest point drawn (callouts may go down to it). */
  bottom: number;
}

export interface ViewEnv {
  spec: TypicalSpec;
  ctx: CeilingContext;
  view: CeilingView;
  /** View left edge, slab top (paper inches). */
  x0: number;
  slabY: number;
  parts: CameraParts;
  /** Paper inches per real inch for the art in this view. */
  s: number;
}

export interface CameraParts {
  cam?: PartSpec;
  mount: (role: NonNullable<PartSpec["mountRole"]>) => PartSpec | undefined;
  outlet?: PartSpec;
  jb?: PartSpec;
  surge?: PartSpec;
  unit?: PartSpec;
  psu?: PartSpec;
  sensor?: PartSpec;
  patch?: CableSpec;
  home?: CableSpec;
}

export function cameraParts(spec: TypicalSpec): CameraParts {
  const find = (f: (p: PartSpec) => boolean) => spec.parts.find(f);
  const outlet = find((p) => p.kind === "telecomOutlet");
  return {
    // An IR illuminator's detail draws the illuminator where a camera detail draws its camera (KAL-612 fixes 173).
    cam: find((p) => p.kind === "camera") ?? find((p) => p.kind === "illuminator"),
    mount: (role) => find((p) => p.mountRole === role),
    outlet,
    jb: find((p) => p.role === "enclosure" && (!outlet?.within || p.id === outlet.within)) ?? find((p) => p.role === "enclosure"),
    surge: find((p) => p.kind === "surgeProtector"),
    unit: find((p) => p.kind === "mainUnit" || p.kind === "mediaConverter"),
    psu: find((p) => p.kind === "powerSupply"),
    sensor: find((p) => p.kind === "sensorUnit"),
    patch: spec.cables.find((c) => c.from && c.from === outlet?.id) ?? spec.cables.find((c) => c.from && c.plugTo),
    home: spec.cables.find((c) => c.home && !c.from),
  };
}

/** Real size of a part's art (falls back to its catalog size). */
export function realSize(p: PartSpec | undefined): { w: number; h: number } {
  if (!p) return { w: 0, h: 0 };
  return p.art ? artSize(p.art) : { w: p.size.w, h: p.size.h };
}

/** Art scale: the camera reads about 44 pt across, the whole assembly at most `fit` pt. */
export function viewScale(cam: PartSpec | undefined, assemblyIn: number, fit = pt(118)): number {
  const c = realSize(cam);
  const k = Math.min(pt(44) / Math.max(c.w, c.h, 1), fit / Math.max(assemblyIn, 1));
  return Math.max(pt(2), Math.min(pt(9), k));
}

/** The words of a callout for the home cable, the patch cord, a part. */
export function words(env: ViewEnv, what: "home" | "patch" | "outlet" | "jb"): string[] | null {
  const { parts, ctx } = env;
  if (what === "home") return parts.home && ctx.homeCallout ? ctx.homeCallout : null;
  if (what === "patch") return parts.patch && parts.outlet ? [parts.patch.tickText ?? parts.patch.code] : null;
  if (what === "outlet") return parts.outlet ? [parts.outlet.label] : null;
  return parts.jb ? [boxLabel(parts.jb)] : null;
}

type SceneFn = (env: ViewEnv) => Scene;
const SCENES: Partial<Record<CeilingView["mount"], SceneFn>> = {};

/** Scenes register here (camera-view-ceiling.ts, camera-view-wall.ts, camera-view-special.ts). */
export function registerScene(mount: CeilingView["mount"], fn: SceneFn) {
  SCENES[mount] = fn;
}

export interface ViewOut {
  prims: Prim[];
  /** From x0 to the right end of the longest word. */
  width: number;
  /** Leftmost ink (words to the left of the view may start before x0). */
  left: number;
  bottom: number;
}

/** One mounting view at (x0, slabY): caption, scene, key bubbles, callouts. */
export function drawCameraView(spec: TypicalSpec, ctx: CeilingContext, view: CeilingView, x0: number, slabY: number): ViewOut {
  const fn = SCENES[view.mount];
  if (!fn) throw new Error(`Typical ${spec.code}: no drawing for the "${view.mount}" mount`);
  const parts = cameraParts(spec);
  const env: ViewEnv = { spec, ctx, view, x0, slabY, parts, s: 0 };
  const scene = fn(env);
  const keys = keyNumbers(spec);
  const prims: Prim[] = [...scene.prims];
  for (const b of scene.bubbles) if (keys.has(b.part)) prims.push(...bubble(b.at[0], b.at[1], keys.get(b.part)!));
  for (const c of view.callouts ?? []) {
    // Words for something the scene already names replace its words; anything else is an extra callout.
    const same = scene.callouts.find((k) => k.what === c.target);
    if (same) same.lines = c.lines;
    else scene.callouts.push(...extraCallout(env, scene, c.target, c.lines));
  }
  const notes = placeCallouts(prims, scene.focus, scene.callouts, { top: slabY - pt(14), bottom: scene.bottom + pt(30) });
  prims.push(...notes);
  const b = bounds(prims);
  // Callout words are measured from their anchor only; leave room for the longest line.
  const longest = Math.max(0, ...notes.filter((p) => p.t === "text").map((p) => (p.t === "text" && p.anchor !== "end" ? textWidth(p.s, p.size) : 0)));
  const left = Math.min(x0, b.x - Math.max(0, ...notes.filter((p) => p.t === "text" && p.anchor === "end").map((p) => (p.t === "text" ? textWidth(p.s, p.size) : 0))));
  const width = Math.max(x0 + VIEW_W, b.x + b.w + longest + pt(4)) - x0;
  prims.push({ t: "text", x: x0 + width / 2, y: slabY - pt(20.73), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  return { prims, width, left, bottom: Math.max(scene.bottom, b.y + b.h) };
}

/** A named extra callout ("See Note 1" at the surface, at the box, ...). */
function extraCallout(env: ViewEnv, scene: Scene, target: string, lines: string[]): Callout[] {
  const f = scene.focus;
  const at: Record<string, [number, number]> = {
    camera: [f.x + f.w * 0.3, f.y + f.h * 0.8],
    surface: [f.x + f.w * 0.15, env.slabY + SLAB_H / 2],
  };
  const hit = scene.callouts.find((c) => c.what === target);
  const p = hit?.target ?? at[target] ?? [f.x + f.w / 2, f.y + f.h / 2];
  return [{ lines, target: p, side: -1, end: "none" }];
}
