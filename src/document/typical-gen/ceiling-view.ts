import { boxLabel } from "./box-label.ts";
import { TEXT, WEIGHT, pt, type Prim } from "./geometry.ts";
import { bubble } from "./door-view.ts";
import { keyNumbers } from "./parts.ts";
import { anchorAt, placeSymbol } from "./symbols/index.ts";
import type { CeilingContext, CeilingView, PartSpec, TypicalSpec } from "./types.ts";
import { drawCameraView } from "./camera-view.ts";
import "./camera-view-ceiling.ts";
import "./camera-view-pendant.ts";
import "./camera-view-wall.ts";
import "./camera-view-special.ts";
import "./camera-view-other.ts";

/**
 * Ceiling sections for ceiling devices, one per mounting view, side by side
 * the way SE-011 SEC-O01 draws N1: "Recessed Ceiling Mounted – Interior" and
 * "Surface Ceiling Mounted – Interior". The camera, mount kit, cords, outlet
 * and surface box are Schneider's own drawings (symbols/); slab, tile, words,
 * leaders and key numbers are placed from the parts list at SE-011's offsets.
 */

/** Section scale: SE-011 draws a 20 in plenum as 50.79 pt. Paper inches per real inch. */
export const SECTION_SCALE = pt(50.79) / 20;
/** Each view's slab is 216 pt wide; views sit 18 pt apart. */
const VIEW_W = pt(216);
const VIEW_GAP = pt(18);
const SLAB_H = pt(4.5);
const TILE_H = pt(4.5);
/** Camera centre from the view's left edge (SE-011: 104.62 pt in both views, near enough). */
const CAM_DX = pt(104.62);

export interface SectionOut {
  prims: Prim[];
  width: number;
  height: number;
  /** Top of the slab and bottom of the finished ceiling, for the key list below. */
  slabY: number;
  tileBottom: number;
}

const bi = { bold: true, italic: true } as const;

function slab(x: number, y: number): Prim[] {
  const out: Prim[] = [{ t: "rect", x, y, w: VIEW_W, h: SLAB_H, sw: WEIGHT.thin, tag: "slab" }];
  // SE-011's hatch (a 6 pt pattern tile): 45° lines every 6 pt, bottom-left to
  // top-right, meeting the slab top 3.08 pt right of each 6 pt step; ~0.53 pt ink.
  for (let hx = x - pt(1.42); hx < x + VIEW_W; hx += pt(6)) {
    const run = SLAB_H;
    const a = Math.max(hx, x);
    const b = Math.min(hx + run, x + VIEW_W);
    if (b <= a) continue;
    const yAt = (px: number) => y + SLAB_H - ((px - hx) / run) * SLAB_H;
    out.push({ t: "line", x1: a, y1: yAt(a), x2: b, y2: yAt(b), w: 0.55, tag: "hatch" });
  }
  return out;
}

/** A leader: text, a 4.5 pt stub, then a slant to the target; `end` = which end of the words the stub leaves from. */
function callout(lines: string[], stubX: number, stubY: number, textSide: -1 | 1, target: [number, number]): Prim[] {
  const out: Prim[] = [{ t: "poly", pts: [[stubX, stubY], [stubX - textSide * pt(4.5), stubY], target], w: WEIGHT.thin, tag: "leader" }];
  const tx = stubX + textSide * (textSide > 0 ? pt(2.03) : pt(3.39));
  lines.forEach((s, i) =>
    out.push({ t: "text", x: tx, y: stubY + pt(1.25) - (lines.length - 1) * pt(2.5) + i * pt(5.01), s, size: TEXT.body, anchor: textSide > 0 ? "start" : "end", tag: "callout" }),
  );
  return out;
}

function arrowAt(tip: [number, number], from: [number, number]): Prim[] {
  const deg = (Math.atan2(tip[1] - from[1], tip[0] - from[0]) * 180) / Math.PI;
  return placeSymbol("calloutArrow", tip[0], tip[1], { rotate: deg - 114.8 });
}

export function ceilingSection(spec: TypicalSpec, ctx: CeilingContext, _aff: Record<string, number>): SectionOut {
  const views: CeilingView[] = ctx.views ?? [{ mount: "recessed", caption: ctx.caption }];
  // A camera detail draws round its camera. A wiring file whose one device is some other kind (an illuminator typed as
  // "equipment") gave "Cannot read properties of undefined (reading 'art')" (KAL-612 blind test 11 job 04 bug 2).
  if (!spec.parts.some((p) => p.kind === "camera" || p.kind === "illuminator" || p.kind === "sensorUnit")) {
    const kinds = [...new Set(spec.parts.map((p) => p.kind))].join(", ");
    throw new Error(`This camera detail has no camera to draw. Its parts are ${kinds || "none"}. Set the camera part's kind to "camera", or to "illuminator" for an IR illuminator.`);
  }
  const slabY = pt(28.73);
  const tileY = slabY + SLAB_H + ctx.plenumIn * SECTION_SCALE;
  const out: Prim[] = [];
  let vx = 0;
  let bottom = tileY + TILE_H;
  for (const view of views) {
    if (!isSchneiderN1(spec, view)) {
      // Every other mount, and any camera with its own art: camera-view.ts.
      let x0 = vx;
      let v = drawCameraView(spec, ctx, view, x0, slabY);
      if (v.left < vx - 1e-9) {
        x0 = vx + (vx - v.left);
        v = drawCameraView(spec, ctx, view, x0, slabY);
      }
      out.push(...v.prims);
      bottom = Math.max(bottom, v.bottom);
      vx = x0 + v.width + VIEW_GAP;
      continue;
    }
    out.push({ t: "text", x: vx + VIEW_W / 2, y: slabY - pt(20.73), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
    out.push({ t: "text", x: vx, y: slabY - pt(3.35), s: "Ceiling Slab", size: TEXT.body, ...bi });
    out.push(...slab(vx, slabY));
    out.push(...(view.mount === "recessed" ? recessed(spec, ctx, vx, slabY, tileY) : surface(spec, ctx, vx, slabY)));
    vx += VIEW_W + VIEW_GAP;
  }
  return {
    prims: out,
    width: vx - VIEW_GAP + pt(20),
    height: bottom + pt(20),
    slabY,
    tileBottom: bottom,
  };
}

/** SE-011 N1's own two pictures (Schneider's art and offsets), used when the camera carries no art of its own. */
function isSchneiderN1(spec: TypicalSpec, view: CeilingView): boolean {
  const cam = spec.parts.find((p) => p.kind === "camera") ?? spec.parts.find((p) => p.kind === "illuminator");
  return (view.mount === "recessed" || view.mount === "surface") && !cam?.art;
}

/** Recessed: tile broken round the mount kit, camera below it, cord up to the outlet, cable on "thru J-hooks". */
function recessed(spec: TypicalSpec, ctx: CeilingContext, vx: number, slabY: number, tileY: number): Prim[] {
  const { cam, kit, outlet, patch, home } = parts(spec);
  const keys = keyNumbers(spec);
  const cx = vx + CAM_DX;
  // SE-011 offsets are relative to the view's slab corner (90, 74.73 pt on page 95).
  const S = (x: number, y: number): [number, number] => [vx + pt(x - 90), slabY + pt(y - 74.73) + (y > 100 ? tileY - (slabY + pt(55.29)) : 0)];
  const out: Prim[] = [{ t: "text", x: vx, y: tileY - pt(1.74), s: "Finished Ceiling", size: TEXT.body, ...bi }];
  const gap = cam ? pt(16.31) : 0;
  out.push({ t: "rect", x: vx, y: tileY, w: cx - gap - vx, h: TILE_H, sw: WEIGHT.thin, fill: "#f2f2f2", tag: "tile" });
  out.push({ t: "rect", x: cx + gap, y: tileY, w: vx + VIEW_W - cx - gap, h: TILE_H, sw: WEIGHT.thin, fill: "#f2f2f2", tag: "tile" });
  if (!cam) return out;
  // Axis TP3202 mount (vector, from Axis's dimension drawing) with Schneider's dome outline under it.
  out.push(...placeSymbol("axisMountTP3202", cx, tileY, { tag: "cameraArt" }));
  out.push(...placeSymbol("cameraRecessed", cx, tileY, { tag: "cameraArt" }));
  if (keys.has(cam.id)) out.push(...bubble(...anchorAt("cameraRecessed", "keyCamera", cx, tileY), keys.get(cam.id)!));
  if (kit && keys.has(kit.id)) out.push(...bubble(...anchorAt("cameraRecessed", "keyKit", cx, tileY), keys.get(kit.id)!));
  if (!outlet) return out;
  out.push(...placeSymbol("cordRecessed", cx, tileY, { tag: "cord" }));
  const tap = (name: string) => anchorAt("cordRecessed", name, cx, tileY);
  if (patch) {
    const [sx, sy] = S(195.75, 92.25);
    out.push(...callout([patch.tickText ?? patch.code], sx, sy, -1, tap("patchTap")), ...placeSymbol("conduitTap", ...tap("patchTap")));
  }
  const [ox, oy] = S(248.62, 87.75);
  out.push(...callout([outlet.label], ox, oy, 1, S(230.75, 116.7)));
  if (home && ctx.homeCallout) {
    const [hx, hy] = S(264.61, 97.58);
    out.push(...callout(ctx.homeCallout, hx, hy, 1, tap("cableTap")), ...placeSymbol("conduitTap", ...tap("cableTap")));
  }
  return out;
}

/** Surface: junction box under the slab, camera under the box, cable along the slab. */
function surface(spec: TypicalSpec, ctx: CeilingContext, vx: number, slabY: number): Prim[] {
  const { cam, outlet, jb, patch, home } = parts(spec);
  const keys = keyNumbers(spec);
  const T = (x: number, y: number): [number, number] => [vx + pt(x - 324), slabY + pt(y - 75.05)];
  const [bx, by] = T(430.87, 79.55);
  const out: Prim[] = [];
  if (jb) out.push(...placeSymbol("surfaceBox", bx, by, { tag: "surfaceBox" }));
  if (cam) {
    const [cx, cy] = T(429.75, 88.07);
    out.push(...placeSymbol("axisDomeP3265", cx, cy, { tag: "cameraArt" }));
    if (keys.has(cam.id)) out.push(...bubble(...anchorAt("cameraSurface", "keyCamera", cx, cy), keys.get(cam.id)!));
  }
  if (outlet) out.push(...placeSymbol("cordSurface", bx, by, { tag: "cord" }));
  const tap = (name: string) => anchorAt("cordSurface", name, bx, by);
  if (patch && outlet) {
    const [sx, sy] = T(404.3, 67.5);
    out.push(...callout([patch.tickText ?? patch.code], sx, sy, -1, tap("patchTap")), ...placeSymbol("conduitTap", ...tap("patchTap")));
  }
  if (jb) {
    const [sx, sy] = T(389.25, 90);
    const target = T(410.69, 84.65);
    out.push(...callout([boxLabel(jb)], sx, sy, -1, target), ...arrowAt(tap("boxTip"), target));
  }
  if (home && ctx.homeCallout && outlet) {
    const [hx, hy] = T(486, 97.12);
    out.push(...callout(ctx.homeCallout, hx, hy, 1, tap("cableTap")), ...placeSymbol("conduitTap", ...tap("cableTap")));
  }
  if (outlet) {
    const [ox, oy] = T(483.75, 108);
    out.push(...callout([outlet.label], ox, oy, 1, T(446.88, 87.21)));
  }
  return out;
}

function parts(spec: TypicalSpec) {
  const find = (f: (p: PartSpec) => boolean) => spec.parts.find(f);
  return {
    cam: find((p) => p.kind === "camera") ?? find((p) => p.kind === "illuminator"),
    kit: find((p) => p.kind === "mountKit"),
    outlet: find((p) => p.role === "inEnclosure"),
    jb: find((p) => p.role === "enclosure"),
    patch: spec.cables.find((c) => c.from && spec.parts.some((p) => p.id === c.from && p.role === "inEnclosure")),
    home: spec.cables.find((c) => c.home),
  };
}
