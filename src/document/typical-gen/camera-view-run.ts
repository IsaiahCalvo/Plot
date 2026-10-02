import { DASH, WEIGHT, pt, type Box, type Prim } from "./geometry.ts";
import { boxRect, cord } from "./camera-draw.ts";
import { VIEW_W, words, type ViewEnv } from "./camera-view.ts";
import type { Callout } from "./camera-callouts.ts";
import type { WallOpts } from "./camera-view-wall.ts";

/**
 * The box, outlet, patch cord, conduit and home cable of a wall view, with
 * their callouts (words as SE-011 writes them: "Telecom Outlet", "CAT6 Patch
 * Cord", "3/4" Conduit to above finished ceiling", "CAT6 Cable thru J-hooks
 * or 3/4" conduit", "Junction Box").
 */

export interface WallGeo {
  wallX: number;
  ceilY: number;
  camY: number;
  box: Box;
  top: number;
  /** The keyed box on a pole's back face, if any: the cable runs down inside the pole to it. */
  poleBox?: Box;
}

const T = pt(10);

export function runCable(env: ViewEnv, o: WallOpts, g: WallGeo): { prims: Prim[]; callouts: Callout[] } {
  const { parts, view, x0 } = env;
  const prims: Prim[] = [];
  const callouts: Callout[] = [];
  const { box, wallX, ceilY, camY } = g;
  const ext = !!view.exterior;
  if (o.arm === "pole") {
    const x = wallX + T / 2;
    const pb = g.poleBox;
    prims.push({ t: "line", x1: x, y1: camY, x2: x, y2: pb ? pb.y + pb.h / 2 : camY + pt(60), w: WEIGHT.box, dash: DASH, tag: "poleCable" });
    // Into the pole box through the pole wall, and on down the pole in conduit.
    if (pb) {
      prims.push({ t: "line", x1: x, y1: pb.y + pb.h / 2, x2: pb.x, y2: pb.y + pb.h / 2, w: WEIGHT.box, dash: DASH, tag: "poleCable" });
      prims.push({ t: "line", x1: x, y1: pb.y + pb.h / 2, x2: x, y2: pb.y + pb.h + pt(30), w: WEIGHT.box, dash: DASH, tag: "poleCable" });
    }
    callouts.push({ lines: view.conduit ?? ["Network Cable", "To Surge Suppressor", "At Building Entry"], target: [x, camY + pt(30)], side: 1, end: "tap", what: "cable" });
    return { prims, callouts };
  }
  if (parts.jb) {
    prims.push(boxRect(box.x, box.y, box.w, box.h, "wallJB"));
    callouts.push({ lines: words(env, "jb")!, target: [box.x + box.w, box.y + box.h * 0.75], side: 1, end: "arrow", what: "box" });
  }
  const bx = box.x + box.w / 2;
  if (parts.outlet) {
    const oy = box.y + pt(5);
    prims.push(boxRect(bx - pt(2.25), oy - pt(2), pt(4.5), pt(4), "outletBox"));
    callouts.push({ lines: words(env, "outlet")!, target: [bx + pt(2.25), oy], side: 1, end: "arrow", what: "outlet" });
    const end: [number, number] = o.soffit ? [wallX, camY] : [Math.min(wallX, bx), camY + pt(2)];
    const via: [number, number] = [bx - pt(1), (oy + end[1]) / 2 + pt(2)];
    prims.push(cord([[bx, oy + pt(2)], via, end], "patchCord"));
    const p = words(env, "patch");
    if (p) callouts.push({ lines: p, target: via, side: 1, end: "tap", what: "patch" });
  }
  if (ext) {
    // Exterior-rated conduit and penetration through the wall to the camera.
    prims.push({ t: "line", x1: wallX, y1: camY - pt(1.5), x2: box.x, y2: camY - pt(1.5), w: WEIGHT.thin, dash: DASH, tag: "penetration" });
    prims.push({ t: "line", x1: wallX, y1: camY + pt(1.5), x2: box.x, y2: camY + pt(1.5), w: WEIGHT.thin, dash: DASH, tag: "penetration" });
  }
  // Conduit from the box up past the ceiling (two thin lines), then the cable on.
  const cx = o.inWall && !ext ? wallX + T / 2 : bx;
  const up = ceilY - pt(10);
  const c0 = box.y;
  if (o.soffit) {
    // Box above the ceiling near the steel; conduit across, then down the frame to the camera.
    prims.push({ t: "poly", pts: [[box.x, box.y + box.h / 2], [wallX + T / 2, box.y + box.h / 2], [wallX + T / 2, camY - pt(8)]], w: WEIGHT.box, tag: "conduit" });
    callouts.push({ lines: view.conduit ?? ["3/4\" Conduit (By others)"], target: [wallX + T / 2, (box.y + camY) / 2], side: 1, end: "arrow", what: "conduit" });
  } else {
    for (const d of [-1, 1]) prims.push({ t: "line", x1: cx + d * pt(1.5), y1: c0, x2: cx + d * pt(1.5), y2: up, w: WEIGHT.thin, tag: "conduit" });
    const cw = view.conduit ?? (view.finishedCeiling === false ? ["3/4\" Conduit"] : ["3/4\" Conduit to", "above finished ceiling"]);
    callouts.push({ lines: cw, target: [cx + pt(1.5), (c0 + up) / 2], side: 1, end: "arrow", what: "conduit" });
  }
  const home = words(env, "home");
  const start: [number, number] = o.soffit ? [box.x + box.w, box.y + pt(3)] : [cx, up];
  const toLeft = !ext && !o.soffit;
  const end: [number, number] = toLeft ? [x0 + pt(36), up - pt(10)] : [x0 + VIEW_W - pt(4), start[1] - pt(8)];
  const mid: [number, number] = [(start[0] + end[0]) / 2, Math.min(start[1], end[1]) - pt(6)];
  prims.push(cord([start, mid, end], "homeCable"));
  if (home) callouts.push({ lines: home, target: mid, side: toLeft ? -1 : 1, end: "tap", what: "cable" });
  return { prims, callouts };
}
