import type { ProductStencil } from "../types.ts";
import { line, roundRect } from "../drawn.ts";

/**
 * WilsonPro wideband directional (donor) antenna, 50 ohm, N-female: 11.5 x
 * 8.2 x 2.5 in, tilt and swivel bracket for a 1.25 to 2 in pipe mast (spec
 * sheet 311233_DirectionalAntenna_SpecSheet_Rev01_07.13.20 p. 1; it replaces
 * the 314411 in the Enterprise 1300 kit). Front: the radome. Side: the
 * radome on its bracket, the N connector out of the bottom. No markings.
 */
const W = 8.2;
const H = 11.5;
const D = 2.5;

const stencil: ProductStencil = {
  id: "wilson/directional-311233",
  maker: "WilsonPro",
  model: "311233 / 314411",
  name: "Wideband directional antenna, outdoor (donor)",
  kind: "antenna-directional",
  method: "drawn",
  source: {
    url: "https://pxm.patterncdn.com/2c211dd1-e989-4a71-ae9b-d90f82e2093e",
    page: 1,
    note: "No orthographic maker drawing: drawn to the spec sheet's 11.5 x 8.2 x 2.5 in, connector and mast bracket from its kit pictures",
  },
  published: { w: W, h: H, d: D },
  views: {
    front: {
      size: [W, H],
      prims: [roundRect(0, 0, W, H, 0.8), roundRect(0.5, 0.5, W - 1.0, H - 1.0, 0.6, 0.2)],
    },
    side: {
      size: [D + 1.2, H + 0.6],
      prims: [
        roundRect(0, 0, D, H, 0.4),
        // Tilt and swivel bracket to the mast, on the antenna's back.
        roundRect(D, H / 2 - 1.0, 1.2, 2.0, 0, 0.25),
        line(D + 0.6, H / 2 - 1.0, D + 0.6, H / 2 + 1.0),
        roundRect(D / 2 - 0.22, H, 0.44, 0.6, 0, 0.25),
      ],
    },
  },
  models: [
    { model: "311233", name: "Wideband directional antenna, 617-2700 MHz", published: { w: W, h: H, d: D } },
    { model: "314411", name: "Wideband directional antenna (Enterprise 1300 kit)", published: { w: W, h: H, d: D, note: "Kit antenna; Wilson lists 311233 as current" } },
  ],
};

export default stencil;
