import { WEIGHT, type Prim } from "./geometry.ts";
import { BUBBLE_R } from "./door-view.ts";
import type { PartSpec } from "./types.ts";

/**
 * A wall device from the side in a wall section, drawn the size SE-011
 * SEC-O01 N2 draws its camera (0.40 x 0.58 in on paper, whatever the real
 * size) and with its key bubble inside its outline, clear of every edge, as
 * N2 keys the camera. The back of the device is on the face at `face`; the
 * room is to the left.
 */

/** N2's camera: 0.5755 in tall at most; small devices keep a scale that still reads (1 in = 0.12 in). */
const ART_MAX = 0.58;
const S_MAX = 0.12;
export const deviceScale = (p: PartSpec) => Math.min(S_MAX, ART_MAX / Math.max(p.size.h, p.size.d));

export interface DeviceArt {
  prims: Prim[];
  /** Where the key bubble's centre goes: inside the outline, clear of its lines. */
  key: [number, number];
  /** Paper extent. */
  w: number;
  h: number;
  /** Signal box bottom (siren): the knockouts. */
  bottom?: number;
}

export function deviceArt(p: PartSpec, face: number, cy: number): DeviceArt {
  const s = deviceScale(p);
  const h = p.size.h * s;
  const d = p.size.d * s;
  const y = cy - h / 2;
  const tag = `part:${p.id}`;
  const rect = (x: number, ry: number, w: number, rh: number): Prim => ({ t: "rect", x, y: ry, w, h: rh, sw: WEIGHT.box, fill: "#fff", tag });
  switch (p.kind) {
    case "siren": {
      // Edwards Figure 1: the signal box screwed flat to the wall, the horn on top of it facing the room.
      const bt = cy - 0.06 * h;
      const prims: Prim[] = [
        rect(face - 0.42 * d, bt, 0.42 * d, cy + h / 2 - bt),
        rect(face - 0.27 * d, cy - 0.15 * h, 0.1 * d, 0.09 * h),
        rect(face - 0.32 * d, cy - 0.36 * h, 0.2 * d, 0.21 * h),
        { t: "poly", pts: [[face - 0.32 * d, cy - 0.33 * h], [face - d, cy - h / 2], [face - d, cy + 0.02 * h], [face - 0.32 * d, cy - 0.18 * h]], w: WEIGHT.box, tag },
      ];
      return { prims, key: [face - 0.21 * d, cy + 0.22 * h], w: d, h, bottom: cy + h / 2 };
    }
    case "horn": {
      // Driver against the wall, bell flaring out into the room.
      const back = Math.min(d * 0.45, h * 0.6);
      return {
        prims: [
          rect(face - back, cy - h * 0.22, back, h * 0.44),
          { t: "poly", pts: [[face - back, cy - h * 0.22], [face - d, y], [face - d, y + h], [face - back, cy + h * 0.22]], w: WEIGHT.box, tag },
        ],
        key: [face - back / 2, cy],
        w: d,
        h,
      };
    }
    case "strobe":
      // Back plate on the wall, lens standing off it; the bubble on the plate under the lens.
      return { prims: [rect(face - d * 0.4, y, d * 0.4, h), rect(face - d, y + h * 0.15, d * 0.6, h * 0.4)], key: [face - d * 0.2, y + h * 0.76], w: d, h };
    case "speaker": {
      const grille = Math.min(0.012, d * 0.1);
      if (p.productId?.startsWith("Bogen WBS8")) {
        // Bogen WB8: "surface mounts at an angle ... the sloping front provides extra downward sound
        // dispersion", 9-1/2" H, 5-1/4" D at the top, 3-1/4" D at the bottom: a wedge from the side.
        const db = d * (3.25 / 5.25);
        const fx = (yy: number) => face - d + ((yy - y) / h) * (d - db);
        return {
          prims: [
            { t: "poly", pts: [[face, y], [face - d, y], [face - db, y + h], [face, y + h]], closed: true, fill: "#fff", w: WEIGHT.box, tag },
            { t: "line", x1: fx(y) + grille, y1: y, x2: fx(y + h) + grille, y2: y + h, w: WEIGHT.thin, tag },
          ],
          key: [(face + fx(cy) + grille) / 2, cy],
          w: d,
          h,
        };
      }
      return { prims: [rect(face - d, y, d, h), { t: "line", x1: face - d + grille, y1: y, x2: face - d + grille, y2: y + h, w: WEIGHT.thin, tag }], key: [face - d / 2 + grille / 2, cy], w: d, h };
    }
    default:
      return { prims: [rect(face - d, y, d, h)], key: [face - d / 2, cy], w: d, h };
  }
}

/** True when the bubble fits inside the device with a hair of white round it. */
export const bubbleFits = (a: DeviceArt) => a.w > 2 * BUBBLE_R + 0.01 && a.h > 2 * BUBBLE_R + 0.01;
