import type { ProductStencil } from "../types.ts";
import { circle, line, poly, roundRect } from "../drawn.ts";

/**
 * Ubiquiti airFiber 60 LR, the 60 GHz point-to-point radio with its built-in
 * dish: Ø16.3 x 14.2 in with the Precision Alignment Kit, for a Ø1 to 3 in
 * pole (Ubiquiti AF60-LR data sheet p.2). Ubiquiti publishes no orthographic
 * drawing, so the views are drawn to those sizes. Front: the radome as the
 * far radio sees it. Side: radome, dish, radio body and alignment mount, the
 * pole clamp at the back. No markings, no logo.
 */
const D = 16.3;
const L = 14.2;
const R = D / 2;

const stencil: ProductStencil = {
  id: "ubiquiti/af60-lr",
  maker: "Ubiquiti",
  model: "AF60-LR",
  name: "airFiber 60 LR point-to-point radio with alignment mount",
  kind: "radio-ptp",
  method: "drawn",
  source: {
    url: "https://dl.ubnt.com/ds/af60-lr_ds",
    page: 2,
    note: "No orthographic maker drawing: drawn to the data sheet's Ø413 x 360 mm (Ø16.3 x 14.2 in) with mount",
  },
  published: { dia: D, d: L, w: D, h: D },
  views: {
    front: {
      size: [D, D],
      prims: [circle(R, R, R, 0.35), circle(R, R, R - 0.9, 0.2), circle(R, R, 1.2, 0.2)],
    },
    side: {
      size: [L, D],
      prims: [
        // Radome face and its rim.
        roundRect(0, 0, 1.0, D, 0.3),
        // Dish back, from the rim to the radio body.
        poly([[1.0, 0.4], [4.2, 2.6], [7.0, 5.4], [7.0, D - 5.4], [4.2, D - 2.6], [1.0, D - 0.4]], false, 0.35),
        // Radio body.
        roundRect(7.0, R - 2.6, 3.0, 5.2, 0.4),
        // Alignment mount: bracket and pole clamp.
        roundRect(10.0, R - 1.6, 2.2, 3.2, 0, 0.25),
        line(11.1, R - 1.6, 11.1, R + 1.6),
        roundRect(12.2, R - 2.4, 2.0, 4.8, 0.3, 0.25),
      ],
    },
  },
  models: [{ model: "AF60-LR", name: "airFiber 60 LR, 60 GHz, 12+ km", published: { dia: D, d: L, w: D, h: D } }],
};

export default stencil;
