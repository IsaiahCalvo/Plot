import type { ProductStencil } from "../types.ts";
import { circle, line, roundRect } from "../drawn.ts";

/**
 * Schlage PIM400-485 wireless panel interface module: 6.3 x 3.2 x 2.2 in
 * (data sheet 104447 p.2), a NEMA 4 enclosure screwed flat to the wall with
 * four #6 screws, "MOUNT THIS SIDE UP", wires in through the bottom only
 * (user guide 24303034 pp.3, 6-7). Drawn to those sizes: the case, its cover
 * seam, the four mounting holes. Hand-drawn, so it lives here and not in the
 * generated schlage/ folder (extract-products.py rewrites that one).
 */
const W = 3.2;
const H = 6.3;
const D = 2.2;

const stencil: ProductStencil = {
  id: "hand/pim400-485",
  maker: "Schlage",
  model: "PIM400-485",
  name: "Wireless panel interface module (AD-400 gateway)",
  kind: "gateway",
  method: "drawn",
  source: {
    url: "https://commercial.schlage.com/content/dam/allegion-us-2/web-files/schlage/technical-documents/PIM400-485-LBManual.pdf",
    page: 7,
    note: "No orthographic maker drawing: drawn to data sheet 104447's 6.3 x 3.2 x 2.2 in",
  },
  published: { w: W, h: H, d: D },
  views: {
    front: {
      size: [W, H],
      prims: [
        roundRect(0, 0, W, H, 0.25),
        roundRect(0.18, 0.18, W - 0.36, H - 0.36, 0.15, 0.2),
        circle(0.4, 0.4, 0.09, 0.15),
        circle(W - 0.4, 0.4, 0.09, 0.15),
        circle(0.4, H - 0.4, 0.09, 0.15),
        circle(W - 0.4, H - 0.4, 0.09, 0.15),
      ],
    },
    side: {
      size: [D, H],
      prims: [roundRect(0, 0, D, H, 0.2), line(D * 0.55, 0, D * 0.55, H, 0.2)],
    },
  },
  models: [{ model: "PIM400-485", name: "Schlage PIM400-485 (version 2)", published: { w: W, h: H, d: D } }],
};

export default stencil;
