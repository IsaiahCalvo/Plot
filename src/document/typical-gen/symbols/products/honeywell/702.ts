import type { ProductStencil } from "../types.ts";
import { line, roundRect } from "../drawn.ts";

/**
 * Honeywell (Ademco) 702 electronic siren: 9-1/4" long, 5-3/4" high, 8" wide
 * (702 installation guide). Front: the horn mouth with its grille bars.
 * Side: the base on the wall and the horn flaring out to the room (to the
 * left). No markings.
 */
const W = 8;
const H = 5.75;
const L = 9.25;

const stencil: ProductStencil = {
  id: "honeywell/702",
  maker: "Honeywell",
  model: "702",
  name: "Electronic siren, 6-12 VDC",
  kind: "siren",
  method: "drawn",
  source: {
    url: "https://www.alarmgrid.com/documents/honeywell-702-installation-guide",
    page: 1,
    note: "No orthographic maker drawing: drawn to the published size (9-1/4 L x 5-3/4 H x 8 W)",
  },
  published: { w: W, h: H, l: L },
  views: {
    front: {
      size: [W, H],
      prims: [roundRect(0, 0, W, H, 0.6), roundRect(0.6, 0.5, W - 1.2, H - 1.0, 0.4, 0.25), line(0.6, H / 2, W - 0.6, H / 2), line(W / 2, 0.5, W / 2, H - 0.5)],
    },
    side: {
      size: [L, H],
      prims: [
        { t: "path", w: 0.35, segs: [["M", L, 0.9], ["L", L - 3.0, 0.9], ["L", 0, 0], ["L", 0, H], ["L", L - 3.0, H - 0.9], ["L", L, H - 0.9], ["Z"]] },
        line(L - 3.0, 0.9, L - 3.0, H - 0.9),
      ],
    },
  },
  models: [{ model: "702", name: "Electronic siren, 6-12 VDC", published: { w: W, h: H, l: L } }],
};
export default stencil;
