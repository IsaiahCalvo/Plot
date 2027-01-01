import type { ProductStencil } from "../types.ts";
import { line, roundRect } from "../drawn.ts";

/**
 * A generic point-to-point radio for M8, which names no product: a flat
 * panel radio on a tilt bracket, drawn at a common size for 5 GHz panel
 * radios (12 x 12 x 3 in with the bracket). Plot's outline, not a maker's;
 * the typical says to swap in the maker's radio and size.
 */
const W = 12;
const H = 12;
const D = 3;

const stencil: ProductStencil = {
  id: "hand/ptp-radio",
  maker: "Generic",
  model: "PTP radio",
  name: "Point-to-point radio, flat panel, generic",
  kind: "radio-ptp",
  method: "drawn",
  source: { url: "https://dl.ubnt.com/ds/af60-lr_ds", note: "Plot's generic outline (no product named); sizes are a starting figure" },
  published: { w: W, h: H, d: D, note: "generic, not a maker's size" },
  views: {
    front: {
      size: [W, H],
      prims: [roundRect(0, 0, W, H, 0.8), roundRect(0.7, 0.7, W - 1.4, H - 1.4, 0.5, 0.2)],
    },
    side: {
      size: [D, H],
      prims: [
        roundRect(0, 0, 1.6, H, 0.3),
        // Tilt bracket and pole clamp on the back.
        roundRect(1.6, H / 2 - 1.2, 0.7, 2.4, 0, 0.25),
        line(1.95, H / 2 - 1.2, 1.95, H / 2 + 1.2),
        roundRect(2.3, H / 2 - 1.8, 0.7, 3.6, 0.2, 0.25),
      ],
    },
  },
  models: [{ model: "PTP radio", name: "Point-to-point radio, generic", published: { w: W, h: H, d: D, note: "generic, not a maker's size" } }],
};

export default stencil;
