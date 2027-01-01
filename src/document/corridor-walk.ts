import type { ConePoint } from "./view-cone-geometry.ts";

/**
 * A corridor's length read off the plan's own lines, so `camera coverage` can count a corridor the plan only names
 * (KAL-612 set 7 fixes 118, job 01: every CORRIDOR on the Galaxy level 9 to 11 plans sat under toOutline until each was
 * outlined by hand). The plan's strokes are drawn into a grid of cells; from the corridor's name Plot finds the
 * narrowest way across (its width) and walks its center line both ways, a third of its width a step, re-centered
 * between its walls each step, over a door's swing, round a corner and past a side opening as wide as a door alcove or
 * a branch, until a wall closes it or it opens into a room, a lobby or open floor for more than a few steps. This is
 * how a person reads a corridor's run off a CAD plan; the 50 ft spacing it feeds is camera-room-rules.ts's.
 */

/** A plan's lines as a grid of cells: 1 where a line runs. `x0`, `y0` the top left in Viewport inches, `cell` inches. */
export type InkGrid = { readonly width: number; readonly height: number; readonly x0: number; readonly y0: number; readonly cell: number; readonly dark: Uint8Array };

/** Cells across, at most, so a big plan at a fine cell stays small. */
const MOST_CELLS = 4000;

/** Draw lines (Viewport inches) into a grid over `box`, one cell `cell` inches, each line at least a cell thick. */
export function inkGrid(runs: readonly (readonly ConePoint[])[], box: { x0: number; y0: number; x1: number; y1: number }, cellIn: number): InkGrid {
  const cell = Math.max(cellIn, (box.x1 - box.x0) / MOST_CELLS, (box.y1 - box.y0) / MOST_CELLS);
  const width = Math.max(1, Math.ceil((box.x1 - box.x0) / cell));
  const height = Math.max(1, Math.ceil((box.y1 - box.y0) / cell));
  const dark = new Uint8Array(width * height);
  for (const run of runs) {
    for (let i = 1; i < run.length; i += 1) {
      const a = run[i - 1]!;
      const b = run[i]!;
      const ax = (a.xIn - box.x0) / cell;
      const ay = (a.yIn - box.y0) / cell;
      const bx = (b.xIn - box.x0) / cell;
      const by = (b.yIn - box.y0) / cell;
      if ((ax < 0 && bx < 0) || (ay < 0 && by < 0) || (ax >= width && bx >= width) || (ay >= height && by >= height)) continue;
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
      for (let s = 0; s <= steps; s += 1) {
        const x = Math.floor(ax + ((bx - ax) * s) / steps);
        const y = Math.floor(ay + ((by - ay) * s) / steps);
        if (x >= 0 && y >= 0 && x < width && y < height) dark[y * width + x] = 1;
      }
    }
  }
  return { width, height, x0: box.x0, y0: box.y0, cell, dark };
}

/** A gap a wall line closes over, in feet: a single door's opening (a 3 ft leaf in its frame). A pair's 6 ft stays open. */
export const DOOR_GAP_FT = 4;
/** The shortest wall line kept, in feet, once its pieces are joined across door openings. */
export const WALL_LEAST_FT = 8;

/**
 * The plan's wall lines: the straight pieces that lie on one line (same angle within a degree, same offset within a
 * quarter foot), joined across gaps up to a door's opening, kept when the joined line runs 8 ft or more. A door's swing,
 * a symbol, a dashed outline cut into dashes, furniture and letters are short pieces on lines of their own, so they drop
 * out and a corridor reads as the clear way between its two walls, its doors closed over.
 */
export function wallRuns(runs: readonly (readonly ConePoint[])[], perFt: number): [ConePoint, ConePoint][] {
  const groups = new Map<string, { t0: number; t1: number }[]>();
  const step = 0.25 * perFt;
  for (const run of runs) {
    for (let i = 1; i < run.length; i += 1) {
      const a = run[i - 1]!;
      const b = run[i]!;
      const len = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
      if (!(len > 0)) continue;
      let deg = Math.round((Math.atan2(b.yIn - a.yIn, b.xIn - a.xIn) * 180) / Math.PI);
      deg = ((deg % 180) + 180) % 180;
      const rad = (deg * Math.PI) / 180;
      const [c, s] = [Math.cos(rad), Math.sin(rad)];
      const offset = Math.round((-s * a.xIn + c * a.yIn) / step);
      const [ta, tb] = [c * a.xIn + s * a.yIn, c * b.xIn + s * b.yIn];
      const key = `${deg} ${offset}`;
      const list = groups.get(key) ?? [];
      list.push({ t0: Math.min(ta, tb), t1: Math.max(ta, tb) });
      groups.set(key, list);
    }
  }
  const out: [ConePoint, ConePoint][] = [];
  for (const [key, list] of groups) {
    const [deg, offset] = key.split(" ").map(Number) as [number, number];
    const rad = (deg * Math.PI) / 180;
    const [c, s] = [Math.cos(rad), Math.sin(rad)];
    const at = (t: number): ConePoint => ({ xIn: c * t - s * offset * step, yIn: s * t + c * offset * step });
    list.sort((p, q) => p.t0 - q.t0);
    let cur = { ...list[0]! };
    const keep = () => { if (cur.t1 - cur.t0 >= WALL_LEAST_FT * perFt) out.push([at(cur.t0), at(cur.t1)]); };
    for (const one of list.slice(1)) {
      if (one.t0 - cur.t1 <= DOOR_GAP_FT * perFt) cur.t1 = Math.max(cur.t1, one.t1);
      else { keep(); cur = { ...one }; }
    }
    keep();
  }
  return out;
}

/** Whether the cell under a point is a line, or past the grid's edge (a crop edge closes a corridor too). */
function inkAt(grid: InkGrid, p: ConePoint): boolean {
  const x = Math.floor((p.xIn - grid.x0) / grid.cell);
  const y = Math.floor((p.yIn - grid.y0) / grid.cell);
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return true;
  return grid.dark[y * grid.width + x] === 1;
}

type Dir = { readonly x: number; readonly y: number };
const along = (p: ConePoint, d: Dir, t: number): ConePoint => ({ xIn: p.xIn + d.x * t, yIn: p.yIn + d.y * t });
const left = (d: Dir): Dir => ({ x: d.y, y: -d.x });
const back = (d: Dir): Dir => ({ x: -d.x, y: -d.y });

/** How far a ray runs from p before it meets a line, in inches, up to `most`. */
function ray(grid: InkGrid, p: ConePoint, d: Dir, most: number): number {
  const step = grid.cell / 2;
  for (let t = step; t <= most; t += step) if (inkAt(grid, along(p, d, t))) return t - step;
  return most;
}

/** A corridor read off the lines: its center line, length and width in feet. */
export type CorridorRun = { readonly path: readonly ConePoint[]; readonly lengthFt: number; readonly widthFt: number };

/** The narrowest corridor and the widest, in feet: a corridor is 44 in. at the least (IBC 1020.2), and a wider way is a hall or a lobby. */
export const CORRIDOR_WIDTH_FT = { least: 3.5, most: 14 } as const;
/** Longest run walked one way from the name, in feet: a long floor's corridor, never the whole building by a leak. */
const MOST_FT = 400;
/** Turns one walk takes at most: a corridor round a core turns four times. */
const MOST_TURNS = 4;

/**
 * The corridor whose name stands at `at`, or null when the lines there don't read as one: no way across between 3.5 and
 * 14 ft, or no run along it at least twice its width. `perFt` is Viewport inches a foot.
 */
export function corridorAt(grid: InkGrid, at: ConePoint, perFt: number): CorridorRun | null {
  if (inkAt(grid, at) || !(perFt > 0)) return null;
  const most = CORRIDOR_WIDTH_FT.most * 4 * perFt;
  let best: { deg: number; w: number; a: number; b: number } | null = null;
  for (let deg = 0; deg < 180; deg += 5) {
    const d = { x: Math.cos((deg * Math.PI) / 180), y: Math.sin((deg * Math.PI) / 180) };
    const a = ray(grid, at, d, most);
    const b = ray(grid, at, back(d), most);
    if (!best || a + b < best.w) best = { deg, w: a + b, a, b };
  }
  if (!best) return null;
  const widthIn = best.w;
  const widthFt = widthIn / perFt;
  if (widthFt < CORRIDOR_WIDTH_FT.least || widthFt > CORRIDOR_WIDTH_FT.most) return null;
  const across = { x: Math.cos((best.deg * Math.PI) / 180), y: Math.sin((best.deg * Math.PI) / 180) };
  const mid = along(at, across, (best.a - best.b) / 2);
  const axis = left(across);
  const one = walk(grid, mid, axis, widthIn, perFt);
  const two = walk(grid, mid, back(axis), widthIn, perFt);
  const lengthIn = one.length + two.length;
  if (lengthIn < 2 * widthIn) return null;
  const path = [...two.path.slice(1).reverse(), mid, ...one.path.slice(1)];
  // A strip along the plan's crop edge is the part of a room the crop cuts off, not a corridor: the edge is no wall.
  const [x1, y1] = [grid.x0 + grid.width * grid.cell, grid.y0 + grid.height * grid.cell];
  const byEdge = path.filter((p) => Math.min(p.xIn - grid.x0, p.yIn - grid.y0, x1 - p.xIn, y1 - p.yIn) < widthIn).length;
  if (byEdge * 3 > path.length) return null;
  return { path, lengthFt: Math.round(lengthIn / perFt), widthFt: Math.round(widthFt * 10) / 10 };
}

/** How far from its name Plot looks for a clear spot to read a corridor from, in feet, and the step between spots. */
const NEAR_FT = 3;
const NEAR_STEP_FT = 1;

/**
 * The corridor named at `at`, read from the clearest spot near the name: a corridor's name often sits over a door's swing,
 * a column or a symbol, so Plot reads from each spot within 3 ft of it and keeps the longest run found (a spot in the room
 * beside the corridor reads as no corridor or a short one).
 */
export function corridorNear(grid: InkGrid, at: ConePoint, perFt: number): CorridorRun | null {
  let best: CorridorRun | null = null;
  for (let dy = -NEAR_FT; dy <= NEAR_FT; dy += NEAR_STEP_FT) {
    for (let dx = -NEAR_FT; dx <= NEAR_FT; dx += NEAR_STEP_FT) {
      const run = corridorAt(grid, { xIn: at.xIn + dx * perFt, yIn: at.yIn + dy * perFt }, perFt);
      if (run && (!best || run.lengthFt > best.lengthFt)) best = run;
    }
  }
  return best;
}

/** The width across at p, square to d, and the point half way across. */
function widthAt(grid: InkGrid, p: ConePoint, d: Dir, most: number): { w: number; mid: ConePoint } {
  const side = left(d);
  const a = ray(grid, p, side, most);
  const b = ray(grid, p, back(side), most);
  return { w: a + b, mid: along(p, side, (a - b) / 2) };
}

/** Walk one way down the corridor from p: its length in inches and its center line. */
function walk(grid: InkGrid, start: ConePoint, dir: Dir, widthIn: number, perFt: number): { length: number; path: ConePoint[] } {
  // The width it reads by follows the corridor: the middle of the last few widths read, as a corridor narrows past a
  // column or widens at a recess, and a first reading taken beside a symbol corrects itself.
  let ref = widthIn;
  const widths: number[] = [];
  const reads = (w: number) => w >= 0.6 * ref && w <= 1.6 * ref;
  const path: ConePoint[] = [start];
  let p = start;
  let d = dir;
  let length = 0;
  let open = 0;
  let turns = 0;
  while (length < MOST_FT * perFt) {
    const step = Math.max(perFt, ref / 3);
    const most = ref * 3;
    if (ray(grid, p, d, step) < step) {
      // A door's swing or a threshold across the corridor: a thin line with the corridor going on past it.
      const hop = hopPast(grid, p, d, 4 * perFt, ref, most, reads);
      if (hop) {
        p = hop.mid;
        length += hop.t;
        path.push(p);
        continue;
      }
      // A corner: the corridor goes on to one side.
      const turn = turns < MOST_TURNS && open === 0 ? turnAt(grid, p, d, ref, most, reads) : null;
      if (!turn) break;
      turns += 1;
      d = turn;
      continue;
    }
    const next = along(p, d, step);
    const { w, mid } = widthAt(grid, next, d, most);
    length += step;
    if (reads(w)) {
      open = 0;
      p = mid;
      path.push(p);
      widths.push(w);
      const last = widths.slice(-9).sort((a, b) => a - b);
      ref = Math.min(CORRIDOR_WIDTH_FT.most * perFt, Math.max(CORRIDOR_WIDTH_FT.least * perFt, last[Math.floor(last.length / 2)]!));
      continue;
    }
    // An opening as wide as a door alcove or a branch corridor is walked past; a longer one is a room or a lobby.
    open += step;
    p = next;
    if (open > Math.max(8 * perFt, 1.5 * ref)) {
      length -= open;
      break;
    }
  }
  return { length: Math.max(0, length), path };
}

/** Past a thin line ahead: the first clear spot within `reach` past it, when the corridor goes on there at its width. */
function hopPast(grid: InkGrid, p: ConePoint, d: Dir, reach: number, widthIn: number, most: number, reads: (w: number) => boolean): { t: number; mid: ConePoint } | null {
  const fine = grid.cell / 2;
  let hit = false;
  for (let t = fine; t <= reach; t += fine) {
    const q = along(p, d, t);
    if (inkAt(grid, q)) { hit = true; continue; }
    if (!hit) continue;
    const { w, mid } = widthAt(grid, q, d, most);
    if (!reads(w) || ray(grid, mid, d, widthIn) < widthIn) return null;
    return { t, mid };
  }
  return null;
}

/** A corner at p: the side the corridor turns to, when it runs on that way at about its width. */
function turnAt(grid: InkGrid, p: ConePoint, d: Dir, widthIn: number, most: number, reads: (w: number) => boolean): Dir | null {
  const sides = [left(d), back(left(d))].map((side) => ({ side, run: ray(grid, p, side, most) })).sort((a, b) => b.run - a.run);
  for (const { side, run } of sides) {
    if (run < widthIn) continue;
    const ahead = along(p, side, widthIn / 2 + widthIn / 3);
    if (reads(widthAt(grid, ahead, side, most).w)) return side;
  }
  return null;
}

/**
 * The same corridor name drawn on another Sheet of the floor (two halves of a floor cut from two pages that overlap at
 * the match line): `counted` says whether this Sheet counts it, `sheet` names the other Sheet, `at` the name there, and
 * `lineUp` the `sheet line-up` step that pins the two plans at the name, empty when they are lined up.
 */
export type CorridorTwin = { readonly sheet: string; readonly at: ConePoint; readonly counted: boolean; readonly lineUp: string };

/** A corridor the plan names, measured off its lines: its name's middle and its run. */
export type MeasuredCorridor = { readonly at: ConePoint; readonly run: CorridorRun; readonly twin?: CorridorTwin };

/** The part of a run no run before it walked: its own length in feet and its points, one a foot. Null for a run already walked. */
export type DistinctRun = { readonly lengthFt: number; readonly points: readonly ConePoint[] } | null;

/**
 * Each run's own stretch, longest run first: a plan prints CORRIDOR at several spots along one corridor, and each name walks
 * the same line, so a run counts only the feet no longer run walked (a foot is walked when a point of it lies within half
 * its width and a foot of an earlier run's line). A run with less than twice its width of its own, and 10 ft at the least,
 * is the same corridor as the one before it: null.
 */
export function distinctRuns(runs: readonly CorridorRun[], perFt: number): DistinctRun[] {
  const order = runs.map((run, i) => ({ run, i })).sort((a, b) => b.run.lengthFt - a.run.lengthFt || a.i - b.i);
  const cellIn = 4 * perFt;
  const taken = new Map<string, ConePoint[]>();
  const key = (x: number, y: number) => `${x},${y}`;
  const out: DistinctRun[] = runs.map(() => null);
  for (const { run, i } of order) {
    const reach = (run.widthFt / 2 + 1) * perFt;
    const near = (p: ConePoint) => {
      const [cx, cy] = [Math.floor(p.xIn / cellIn), Math.floor(p.yIn / cellIn)];
      for (let dx = -2; dx <= 2; dx += 1) for (let dy = -2; dy <= 2; dy += 1) for (const q of taken.get(key(cx + dx, cy + dy)) ?? []) if (Math.hypot(q.xIn - p.xIn, q.yIn - p.yIn) <= reach) return true;
      return false;
    };
    const own = feetAlong(run.path, perFt).filter((p) => !near(p));
    if (own.length < Math.max(2 * run.widthFt, 10)) continue;
    out[i] = { lengthFt: own.length, points: own };
    for (const p of own) {
      const k = key(Math.floor(p.xIn / cellIn), Math.floor(p.yIn / cellIn));
      taken.set(k, [...(taken.get(k) ?? []), p]);
    }
  }
  return out;
}

/** Points along a path one foot apart. */
export function feetAlong(path: readonly ConePoint[], perFt: number): ConePoint[] {
  const out: ConePoint[] = [];
  let carry = 0;
  for (let i = 1; i < path.length; i += 1) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const len = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
    let t = carry;
    while (t < len) {
      out.push({ xIn: a.xIn + ((b.xIn - a.xIn) * t) / len, yIn: a.yIn + ((b.yIn - a.yIn) * t) / len });
      t += perFt;
    }
    carry = t - len;
  }
  return out;
}

/** A spot where corridors the plan names meet, and how many ways run from it (3 at a T, 4 at a crossing). */
/** `waysDeg`: the way each arm runs from the spot, degrees clockwise from up, as `device aim --deg` takes them (fixes 125). */
export type CorridorCrossing = { readonly at: ConePoint; readonly arms: number; readonly waysDeg: readonly number[] };

/** How far from a crossing a corridor's way is read, past its width, in feet. */
const ARM_FT = 3;
/** Two ways out of a crossing closer than this, in degrees, are one way. */
const ARM_SAME_DEG = 35;

/**
 * The spots where two measured corridors meet at an angle, each with the ways that run from it: a corridor that runs on
 * past the spot gives two, one that ends there gives one, and two that run the same way out of it are one way. Only
 * spots with three ways or more: a T or a crossing, where an engineer's school design hangs a multisensor that looks down
 * each way (St. Joseph High School's T106A: a 3-head CM5 at a T, a 4-head CM7 at a crossing; KAL-612 set 7 fixes 118).
 */
export function corridorCrossings(runs: readonly CorridorRun[], perFt: number): CorridorCrossing[] {
  const lines = runs.map((run) => ({ run, feet: feetAlong(run.path, perFt) }));
  const dirAt = (feet: readonly ConePoint[], k: number): Dir | null => {
    const [a, b] = [feet[Math.max(0, k - 2)]!, feet[Math.min(feet.length - 1, k + 2)]!];
    const len = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
    return len > 0 ? { x: (b.xIn - a.xIn) / len, y: (b.yIn - a.yIn) / len } : null;
  };
  const spots: { at: ConePoint; width: number }[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    for (let j = i + 1; j < lines.length; j += 1) {
      const [one, two] = [lines[i]!, lines[j]!];
      // A corridor that ends on another stops its walk about a width short of the other's middle line.
      const reach = Math.max(one.run.widthFt, two.run.widthFt) * perFt;
      one.feet.forEach((p, k) => {
        let best = -1;
        let bestD = reach;
        two.feet.forEach((q, m) => { const d = Math.hypot(q.xIn - p.xIn, q.yIn - p.yIn); if (d <= bestD) { bestD = d; best = m; } });
        if (best < 0) return;
        const [d1, d2] = [dirAt(one.feet, k), dirAt(two.feet, best)];
        if (!d1 || !d2 || Math.abs(d1.x * d2.x + d1.y * d2.y) > Math.cos(Math.PI / 4)) return;
        spots.push({ at: { xIn: (p.xIn + two.feet[best]!.xIn) / 2, yIn: (p.yIn + two.feet[best]!.yIn) / 2 }, width: Math.max(one.run.widthFt, two.run.widthFt) });
      });
    }
  }
  // One crossing for each cluster of meeting points, at its middle.
  const clusters: { at: ConePoint; n: number; width: number }[] = [];
  for (const spot of spots) {
    const near = clusters.find((one) => Math.hypot(one.at.xIn - spot.at.xIn, one.at.yIn - spot.at.yIn) <= spot.width * perFt);
    if (!near) { clusters.push({ at: { ...spot.at }, n: 1, width: spot.width }); continue; }
    near.at = { xIn: (near.at.xIn * near.n + spot.at.xIn) / (near.n + 1), yIn: (near.at.yIn * near.n + spot.at.yIn) / (near.n + 1) };
    near.n += 1;
    near.width = Math.max(near.width, spot.width);
  }
  const found = clusters.flatMap((cluster) => {
    const out = (cluster.width + ARM_FT) * perFt;
    const ways: Dir[] = [];
    const headings: Dir[] = [];
    for (const { feet } of lines) {
      let k = -1;
      let kd = (cluster.width + 1) * perFt;
      feet.forEach((p, m) => { const d = Math.hypot(p.xIn - cluster.at.xIn, p.yIn - cluster.at.yIn); if (d <= kd) { kd = d; k = m; } });
      if (k < 0) continue;
      for (const step of [-1, 1]) {
        for (let m = k; m >= 0 && m < feet.length; m += step) {
          const p = feet[m]!;
          const d = Math.hypot(p.xIn - cluster.at.xIn, p.yIn - cluster.at.yIn);
          if (d < out) continue;
          const way = { x: (p.xIn - cluster.at.xIn) / d, y: (p.yIn - cluster.at.yIn) / d };
          if (!ways.some((one) => one.x * way.x + one.y * way.y > Math.cos((ARM_SAME_DEG * Math.PI) / 180))) {
            ways.push(way);
            // The way's heading follows the corridor's own line a few feet on, not the slant from a spot set off its middle.
            const q = feet[Math.max(0, Math.min(feet.length - 1, m + step * 6))]!;
            const run = Math.hypot(q.xIn - p.xIn, q.yIn - p.yIn);
            headings.push(run > 0 ? { x: (q.xIn - p.xIn) / run, y: (q.yIn - p.yIn) / run } : way);
          }
          break;
        }
      }
    }
    const at = { xIn: Math.round(cluster.at.xIn * 100) / 100, yIn: Math.round(cluster.at.yIn * 100) / 100 };
    const waysDeg = headings.map((way) => Math.round(((((Math.atan2(way.x, -way.y) * 180) / Math.PI) % 360) + 360) % 360));
    return ways.length >= 3 ? [{ at, arms: Math.min(4, ways.length), waysDeg, width: cluster.width }] : [];
  });
  // Two readings of one crossing a few feet apart are one crossing: the one with the most ways.
  const kept: (CorridorCrossing & { width: number })[] = [];
  for (const one of found.sort((a, b) => b.arms - a.arms)) if (!kept.some((k) => Math.hypot(k.at.xIn - one.at.xIn, k.at.yIn - one.at.yIn) <= 1.5 * Math.max(k.width, one.width) * perFt)) kept.push(one);
  return kept.map(({ at, arms, waysDeg }) => ({ at, arms, waysDeg }));
}
