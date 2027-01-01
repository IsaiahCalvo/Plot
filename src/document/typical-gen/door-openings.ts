import { WEIGHT, pt, type PathSeg, type Prim } from "./geometry.ts";
import { placeSymbol } from "./symbols/index.ts";
import { edges, openingOf, px, py, WALL_OFFSET_IN, type DoorView } from "./door-view.ts";

/**
 * The openings other than a plain single door, drawn in the elevation the way
 * Schneider's sets draw them (SE-011 SEC-L02 pair, SEC-L03 cage door, SEC-L07
 * storefront glass; Galaxy SEC-L05 overhead doors, SEC-L08 automatic doors;
 * 550 Madison SEC-T02 turnstile lanes). Real inches in, paper out; 0.25 pt lines.
 */

/** Astragal width over the meeting stiles of a pair (a flat bar astragal is 1-1/2 in). */
export const ASTRAGAL_IN = 1.5;
/** Operator header over an automatic sliding door, above the frame head. */
export const HEADER_IN = 8;
/** Turnstile pedestal cabinet height (a waist-high speed lane cabinet). */
export const PEDESTAL_IN = 40;

type Pen = (x0: number, y0: number, x1: number, y1: number) => Prim;

export function drawOpening(v: DoorView, withLever: boolean, leverIn: number): Prim[] {
  const { ctx } = v;
  const top = ctx.heightIn;
  const mid = (v.openL + v.openR) / 2;
  const rect: Pen = (x0, y0, x1, y1) => ({ t: "poly", pts: [[px(v, x0), py(v, y0)], [px(v, x0), py(v, y1)], [px(v, x1), py(v, y1)], [px(v, x1), py(v, y0)]], w: WEIGHT.thin });
  const line: Pen = (x0, y0, x1, y1) => ({ t: "line", x1: px(v, x0), y1: py(v, y0), x2: px(v, x1), y2: py(v, y1), w: WEIGHT.thin });
  const out: Prim[] = [{ t: "line", x1: px(v, 0), y1: v.floorY, x2: px(v, v.totalIn), y2: v.floorY, w: WEIGHT.thin, tag: "floor" }];
  const kind = openingOf(v);
  if (kind === "turnstile") return [...out, ...pedestals(v, rect)];
  if (kind === "barrier") return [...out, ...barrier(v, rect)];
  out.push(rect(v.frameL, 0, v.frameR, top + ctx.frameIn), rect(v.openL, 0, v.openR, top));
  const lever = (leaf: "active" | "inactive") => {
    const { latch, latchSign } = edges(v, leaf);
    return placeSymbol("lever", px(v, latch) - latchSign * pt(3.94), py(v, leverIn), { flipX: latchSign > 0 });
  };
  const leaves: [number, number][] = kind === "pair" || kind === "slider" ? [[v.openL, mid], [mid, v.openR]] : [[v.openL, v.openR]];
  if (kind === "pair") {
    // Meeting stiles under a flat astragal.
    if (ctx.astragal === false) out.push(line(mid, 0, mid, top));
    else out.push(line(mid - ASTRAGAL_IN / 2, 0, mid - ASTRAGAL_IN / 2, top), line(mid + ASTRAGAL_IN / 2, 0, mid + ASTRAGAL_IN / 2, top));
    if (withLever) out.push(...lever("active"), ...lever("inactive"));
  } else if (kind === "slider") {
    out.push(line(mid, 0, mid, top));
    // Operator header across the frame, over the head.
    out.push({ ...rect(v.frameL, top + ctx.frameIn, v.frameR, top + ctx.frameIn + HEADER_IN), tag: "operatorHeader" });
  } else if (kind === "gate") {
    out.push(...mesh(v, line));
    if (withLever) out.push(...lever("active"));
  } else if (kind === "overhead") {
    // Sixteen horizontal sections, as Galaxy SEC-L05 draws a roll-up door (4.5 pt on its 72 pt door).
    for (let k = 1; k < 16; k++) out.push(line(v.openL, (k * top) / 16, v.openR, (k * top) / 16));
  } else if (withLever) {
    out.push(...lever("active"));
  }
  if (ctx.glass || kind === "slider") for (const [a, b] of leaves) out.push(...lite(a, b, top, line));
  return out;
}

/** An exit device's push bar: 1-1/2 in tall, 3 in off the hinge stile to 2 in off the latch edge. */
export function crashBar(v: DoorView, leaf: "active" | "inactive", affIn: number): Prim {
  const { hinge, latch, latchSign } = edges(v, leaf);
  const x0 = px(v, hinge + latchSign * 3);
  const x1 = px(v, latch - latchSign * 2);
  const y0 = py(v, affIn - 0.75);
  const y1 = py(v, affIn + 0.75);
  return { t: "poly", pts: [[x0, y0], [x0, y1], [x1, y1], [x1, y0]], closed: true, w: WEIGHT.thin, tag: "crashBar" };
}

/**
 * A glass leaf as SE-011 SEC-L07 G1 draws it: no inner leaf outline, a top
 * rail 6 in under the head (y 94.5 on page 87) and a bottom rail 6.4 in off the floor, and
 * Schneider's three hatch strokes at the upper left and the lower right
 * (measured in points on the 72 pt door, here in real inches: x 4/3 of a point).
 */
function lite(x0: number, x1: number, top: number, line: Pen): Prim[] {
  const k = 4 / 3;
  const tl = (a: number, b: number, c: number, d: number) => line(x0 + a * k, top - b * k, x0 + c * k, top - d * k);
  const br = (a: number, b: number, c: number, d: number) => line(x1 + a * k, b * k, x1 + c * k, d * k);
  return [
    line(x0, top - 6, x1, top - 6),
    line(x0, 6.4, x1, 6.4),
    tl(5.07, 7.31, 1.69, 10.12), tl(7.21, 10.12, 3.83, 12.94), tl(7.32, 7.87, 1.69, 12.32),
    br(-5.62, 11.81, -9, 9), br(-3.48, 9, -6.86, 6.19), br(-3.37, 11.25, -9, 6.81),
  ];
}

/** SE-011 SEC-L03 B4's mesh: a pattern of bars filling the opening, cut at its edges, no leaf outline (page 83). */
function patternMesh(v: DoorView, grid: { pitch: number; bar: number; dx: number; dxEntry?: number }): Prim[] {
  const x0 = px(v, v.openL);
  const x1 = px(v, v.openR);
  const y0 = py(v, v.ctx.heightIn);
  const y1 = v.floorY;
  const bar = (x: number, y: number, w: number, h: number): Prim => ({ t: "rect", x, y, w, h, sw: 0, fill: "#000", tag: "mesh" });
  const out: Prim[] = [];
  const dx = v.face === "entry" ? (grid.dxEntry ?? grid.dx) : grid.dx;
  for (let x = x0 - pt(dx); x < x1; x += pt(grid.pitch)) {
    const a = Math.max(x, x0);
    const b = Math.min(x + pt(grid.bar), x1);
    if (b > a) out.push(bar(a, y0, b - a, y1 - y0));
  }
  for (let y = y0; y < y1; y += pt(grid.pitch)) out.push(bar(x0, y, x1 - x0, Math.min(pt(grid.bar), y1 - y)));
  return out;
}

/** Cage door mesh: SE-011 B4's pattern when the context has one, else sixteen rows of square cells inside a 1-1/2 in leaf frame. */
function mesh(v: DoorView, line: Pen): Prim[] {
  if (v.ctx.mesh) return patternMesh(v, v.ctx.mesh);
  const top = v.ctx.heightIn;
  const f = 1.5;
  const out: Prim[] = [line(v.openL + f, f, v.openR - f, f), line(v.openL + f, top - f, v.openR - f, top - f), line(v.openL + f, f, v.openL + f, top - f), line(v.openR - f, f, v.openR - f, top - f)];
  const step = (top - 2 * f) / 16;
  for (let x = v.openL + f + step; x < v.openR - f - step / 4; x += step) out.push(line(x, f, x, top - f));
  for (let k = 1; k < 16; k++) out.push(line(v.openL + f, f + k * step, v.openR - f, f + k * step));
  return out;
}

/**
 * Door hardware drawn at the lock height, as SE-011 draws it (points on its
 * 72 pt door, real inches here): plate (B4: a 3.38 x 6.75 pt trim plate
 * 1.68 pt in from the latch edge, cylinder near its top), pull (G1 entry: a
 * 1.12 pt bar 3.38 to 4.5 pt off the latch edge, 18 to 94.5 in), bar (G1 exit:
 * a closed L, down the hinge stile then across to the latch at the lock height).
 */
export function drawTrim(v: DoorView, kind: string, lockIn: number): Prim[] {
  if (kind === "none" || kind === "lever") return [];
  const { hinge, latch, latchSign } = edges(v);
  const k = 4 / 3;
  if (kind === "plate") {
    const xEdge = px(v, latch) - latchSign * pt(1.68);
    const x = latchSign > 0 ? xEdge - pt(3.38) : xEdge;
    const y = py(v, lockIn) - pt(3.375);
    return [
      { t: "rect", x, y, w: pt(3.38), h: pt(6.75), sw: WEIGHT.thin, fill: "#fff", tag: "trim" },
      { t: "circle", cx: x + pt(1.69), cy: y + pt(1.87), r: pt(0.85), sw: WEIGHT.thin, tag: "trim" },
    ];
  }
  if (kind === "pull") {
    // SE-011 G1 (page 87): a white 1.12 pt bar, 3.38 to 4.5 pt off the latch edge (147.37-148.49 against 151.87).
    const a = px(v, latch - latchSign * 3.38 * k);
    const b = px(v, latch - latchSign * 4.5 * k);
    return [{ t: "rect", x: Math.min(a, b), y: py(v, 94.5), w: Math.abs(b - a), h: py(v, 18) - py(v, 94.5), sw: WEIGHT.thin, fill: "#fff", tag: "trim" }];
  }
  // bar (SE-011 G1 exit, page 87): one closed outline 1.12 pt wide, 3.23 pt in from the hinge edge, from 1.97 pt under
  // the head down to the lock height, bending (3.75 and 2.41 pt radii) to run to 3.24 pt short of the latch edge, where
  // a cap closes it. White inside, so the glass rail breaks around it as on the page.
  const d = latchSign; // from the hinge edge into the leaf
  const xo = px(v, hinge) + d * pt(3.23);
  const xi = xo + d * pt(1.12);
  const yTop = py(v, v.ctx.heightIn) + pt(1.97);
  const yo = py(v, lockIn) + pt(1.12);
  const yi = py(v, lockIn);
  const end = px(v, latch) - d * pt(3.24);
  const ro = pt(3.75);
  const ri = pt(2.41);
  const c = 0.5523;
  const segs: PathSeg[] = [
    ["M", xi, yTop], ["L", xo, yTop], ["L", xo, yo - ro],
    ["C", xo, yo - ro + c * ro, xo + d * (ro - c * ro), yo, xo + d * ro, yo],
    ["L", end, yo], ["L", end, yi], ["L", xi + d * ri, yi],
    ["C", xi + d * (ri - c * ri), yi, xi, yi - ri + c * ri, xi, yi - ri],
    ["Z"],
  ];
  return [{ t: "path", segs, w: WEIGHT.thin, fill: "#fff", tag: "trim" }];
}

/** Two pedestal cabinets either side of the lane, glass barrier wings into it. */
function pedestals(v: DoorView, rect: Pen): Prim[] {
  const lane = v.openR - v.openL;
  const wing = lane * 0.42;
  return [
    { ...rect(v.frameL, 0, v.openL, PEDESTAL_IN), tag: "pedestal" },
    { ...rect(v.openR, 0, v.frameR, PEDESTAL_IN), tag: "pedestal" },
    rect(v.openL, 12, v.openL + wing, PEDESTAL_IN + 8),
    rect(v.openR - wing, 12, v.openR, PEDESTAL_IN + 8),
  ];
}

/**
 * A barrier arm lane, from the makers' documents (LiftMaster MegaArm Tower manual, read 2026-12-02): p.6 the tower
 * cabinet 41-1/2 in tall and about 14 in wide, on a pad 6 in above grade; p.3 and p.19 a 12 ft, 3 in tubular aluminum
 * arm. The arm's hub sits near the cabinet top. The station stands on its own gooseneck pedestal on the approach side
 * (2N IP Verso; the engineer's E9.02: within 12 ft of the arm), drawn on the entry face only, its post from grade to the
 * station's foot. Fox Lane MS (blind test set 9 job 01 gap 11) drew two gate leaves with a grid for D5.
 */
export const BARRIER = { padIn: 6, padWideIn: 20, cabinetIn: 41.5, cabinetWideIn: 14.25, armIn: 3, armBelowTopIn: 5, postWideIn: 3, plateWideIn: 10, plateIn: 1 } as const;

function barrier(v: DoorView, rect: Pen): Prim[] {
  const { hinge, latch, latchSign } = edges(v);
  const out: Prim[] = [];
  // The operator cabinet beyond the hinge-side curb, as the operator part's own slot puts it (door-view.ts wallHinge).
  const cab = hinge - latchSign * (v.ctx.frameIn + WALL_OFFSET_IN);
  const top = BARRIER.padIn + BARRIER.cabinetIn;
  out.push({ ...rect(cab - BARRIER.padWideIn / 2, 0, cab + BARRIER.padWideIn / 2, BARRIER.padIn), tag: "pad" });
  out.push({ ...rect(cab - BARRIER.cabinetWideIn / 2, BARRIER.padIn, cab + BARRIER.cabinetWideIn / 2, top), tag: "armOperator" });
  // The arm, down, from the cabinet's lane side across the lane.
  const armY = top - BARRIER.armBelowTopIn;
  const from = cab + latchSign * (BARRIER.cabinetWideIn / 2);
  out.push({ ...rect(from, armY - BARRIER.armIn / 2, latch, armY + BARRIER.armIn / 2), tag: "arm" });
  if (v.face === "entry") {
    // The station's pedestal beyond the latch-side curb (wallLatch), its post up to the station's foot.
    const post = latch + latchSign * (v.ctx.frameIn + WALL_OFFSET_IN);
    const foot = Math.max(BARRIER.plateIn + 12, (v.ctx.pedestalIn ?? 36));
    out.push({ ...rect(post - BARRIER.plateWideIn / 2, 0, post + BARRIER.plateWideIn / 2, BARRIER.plateIn), tag: "pedestalPlate" });
    out.push({ ...rect(post - BARRIER.postWideIn / 2, BARRIER.plateIn, post + BARRIER.postWideIn / 2, foot), tag: "pedestalPost" });
    // The station on the post: the Verso's three-module stack, about 4-1/4 x 13-3/4 in (door-2n-gate.ts).
    if (v.ctx.stationIn) out.push({ ...rect(post - v.ctx.stationIn.w / 2, foot, post + v.ctx.stationIn.w / 2, foot + v.ctx.stationIn.h), tag: "station" });
  }
  return out;
}
