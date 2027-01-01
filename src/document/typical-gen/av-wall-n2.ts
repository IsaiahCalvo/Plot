import { TEXT, WEIGHT, type Prim } from "./geometry.ts";

/**
 * SE-011 SEC-O01 N2's wall construction, lifted from the PDF (scenes/rc-n2.ts),
 * paper inches. Left view "Recessed Wall Mounted - Interior": a 0.0625 in
 * gray wall; the finished ceiling board (0.0625 in) runs over the wall's top
 * and caps it; the Junction Box goes through the wall, its back in the
 * cavity; the 3/4" conduit stands in the cavity on the box top and stops
 * short of the ceiling with a break; the cable comes over the ceiling and
 * down the conduit to the Telecom Outlet in the box, and the patch cord
 * leaves the box for the device. Right view "Concrete Surface Wall Mounted":
 * a hatched wall, no ceiling, box and conduit on the room face.
 */

export const N2 = {
  wall: 0.0625,
  ceiling: 0.0625,
  /** The ceiling board runs this far left of the wall. */
  ceilingRun: 0.7029,
  /** Box: its left edge 0.0068 in past the wall's room face; 0.1184 x 0.4375. */
  boxIn: 0.0068,
  boxW: 0.1184,
  boxH: 0.4375,
  /** Conduit 0.0625 wide, its left side 0.0679 in right of the wall's room face; its break 0.1673 in under the ceiling top. */
  conduitX: 0.0679,
  conduitW: 0.0625,
  conduitTop: 0.1673,
  /** First device centre under the ceiling top, and wall left under the lowest device centre. */
  firstDevice: 1.0938,
  below: 1.1563,
  /** Words column right of the wall's room face; label line pitch inside a block. */
  column: 0.3882,
  gray: "#f2f2f2",
  hatchPitch: 0.0833,
} as const;

/** N2's conduit: a white closed shape, its top cut by a wavy break (two bumps across the 0.0625 in), 0.72 pt line. */
export function conduit(x: number, top: number, bottom: number): Prim {
  const r = x + N2.conduitW;
  const y = top;
  return {
    t: "path",
    segs: [
      ["M", r, bottom], ["L", r, y],
      ["C", r - 0.0064, y - 0.0122, r - 0.0187, y - 0.0146, r - 0.0273, y - 0.0056],
      ["C", r - 0.0287, y - 0.004, r - 0.0301, y - 0.0021, r - 0.0312, y],
      ["C", r - 0.0376, y + 0.0121, r - 0.05, y + 0.0146, r - 0.0586, y + 0.0056],
      ["C", r - 0.06, y + 0.0039, r - 0.0614, y + 0.0021, x, y],
      ["L", x, bottom], ["Z"],
    ],
    w: WEIGHT.frame,
    fill: "#fff",
    tag: "conduit",
  };
}

/** N2's cable from the left over the ceiling and down into the conduit's top at (x, y). */
export function cableOverCeiling(x: number, y: number): Prim {
  const P = (dx: number, dy: number): [number, number] => [x + dx, y + dy];
  const [a, b1, b2, b3, c1, c2, c3, d1, d2, d3, e1, e2] = [
    P(-0.6771, -0.2599), P(-0.6096, -0.1955), P(-0.5124, -0.1949), P(-0.4349, -0.2208), P(-0.3582, -0.2465), P(-0.301, -0.2982), P(-0.2122, -0.3185),
    P(-0.1552, -0.3315), P(-0.085, -0.3315), P(-0.0521, -0.2989), P(0.0103, -0.2372), P(-0.0607, -0.0586),
  ];
  return { t: "path", segs: [["M", ...a], ["C", ...b1, ...b2, ...b3], ["C", ...c1, ...c2, ...c3], ["C", ...d1, ...d2, ...d3], ["C", ...e1, ...e2, x, y]], w: WEIGHT.box, tag: "fieldCable" };
}

/** Gray wall from y1 to y2 (N2: 0.25 pt outline, #f2f2f2). */
export const grayWall = (x: number, y1: number, y2: number): Prim => ({ t: "rect", x, y: y1, w: N2.wall, h: y2 - y1, sw: WEIGHT.thin, fill: N2.gray, tag: "wall" });

/** N2's hatched wall: outline, and 45 degree hatch every 0.0833 in from the right edge down to the left. */
export function hatchedWall(x: number, y1: number, y2: number): Prim[] {
  const out: Prim[] = [{ t: "rect", x, y: y1, w: N2.wall, h: y2 - y1, sw: WEIGHT.thin, tag: "wall" }];
  for (let y = y1 + 0.0654; y < y2; y += N2.hatchPitch) {
    const yb = Math.min(y + N2.wall * 0.917, y2);
    out.push({ t: "line", x1: x + N2.wall, y1: y, x2: x + N2.wall - (yb - y), y2: yb, w: 0.66, tag: "hatch" });
  }
  return out;
}

/** "Wall" bold italic, reading up, just right of the wall's foot (N2, both views). */
export const wallWord = (x: number, yBot: number): Prim => ({ t: "text", x: x + N2.wall + 0.0635, y: yBot, s: "Wall", size: TEXT.body, rot: -90, bold: true, italic: true, tag: "wallLabel" });
