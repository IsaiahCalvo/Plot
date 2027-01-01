import type { ProductStencil } from "../types.ts";
import { line, roundRect } from "../drawn.ts";

/**
 * Honeywell IS3035 PIR motion detector (and the DT8035 DUAL TEC, same case):
 * 3.86" H x 2.24" W x 1.71" D (IS3000 and DT8000 Series data sheet p. 2).
 * Front: the Fresnel lens window over the upper half, a cover seam under it.
 * Side: the wedge face over the mounting back. No markings.
 */
const W = 2.24;
const H = 3.86;
const D = 1.71;

const stencil: ProductStencil = {
  id: "honeywell/is3035",
  maker: "Honeywell",
  model: "IS3035 / DT8035",
  name: "Motion detector, wired",
  kind: "motion-detector",
  method: "drawn",
  source: {
    url: "https://www.alarmgrid.com/documents/is3000-and-dt8000-series-data-sheet",
    page: 2,
    note: "No orthographic maker drawing: drawn to the published size (data sheet p. 2), lens window from the data sheet picture",
  },
  published: { w: W, h: H, d: D },
  views: {
    front: {
      size: [W, H],
      prims: [roundRect(0, 0, W, H, 0.3), roundRect(0.3, 0.45, W - 0.6, 1.5, 0.25, 0.25), line(0.15, 2.4, W - 0.15, 2.4)],
    },
    side: {
      size: [D, H],
      prims: [
        { t: "path", w: 0.35, segs: [["M", D, 0], ["L", 0.55, 0], ["L", 0, 1.2], ["L", 0, H - 0.3], ["L", 0.3, H], ["L", D, H], ["Z"]] },
        line(D - 0.3, 0, D - 0.3, H),
      ],
    },
  },
  models: [
    { model: "IS3035", name: "PIR motion detector", published: { w: W, h: H, d: D } },
    { model: "DT8035", name: "DUAL TEC motion detector", published: { w: W, h: H, d: D } },
  ],
};
export default stencil;
