import type { ProductStencil } from "../types.ts";
import { circle, line, roundRect } from "../drawn.ts";

/**
 * Wilson 50 ohm lightning surge protector 859902: gas discharge, N-female
 * both ends, ground screw on the body; 3.75 x 1.25 x 5 in as listed
 * (everythingrf, 867-1853-859902). Installed outside the building at the
 * point of entry, grounded, between the outside antenna and the amplifier
 * (Enterprise 1300 guide GDE000151 p. 5). Front: the body, an N connector
 * out of each end, the ground screw. No markings.
 */
const L = 5;
const H = 1.25;

const stencil: ProductStencil = {
  id: "wilson/surge-859902",
  maker: "WilsonPro",
  model: "859902",
  name: "Lightning surge protector, 50 ohm, N-female",
  kind: "surge-protector",
  method: "drawn",
  source: {
    url: "https://www.wilsonamplifiers.com/content/pdfs/WilsonPro_Enterprise1300-1300R_Manual.pdf",
    page: 7,
    note: "No orthographic maker drawing: drawn to the listed 5 in over the connectors, 1.25 in body; placement and grounding per the guide's p. 5 note (PDF p. 7)",
  },
  published: { l: L, h: H, w: 3.75 },
  views: {
    front: {
      size: [L, H + 0.5],
      prims: [
        roundRect(0.62, 0, L - 1.24, H, 0.1),
        roundRect(0, 0.3, 0.62, 0.65, 0.04, 0.25),
        roundRect(L - 0.62, 0.3, 0.62, 0.65, 0.04, 0.25),
        // Ground screw and lug under the body.
        line(L / 2, H, L / 2, H + 0.3),
        circle(L / 2, H + 0.38, 0.12),
      ],
    },
  },
  models: [{ model: "859902", name: "Lightning surge protector, 50 ohm", published: { l: L, h: H, w: 3.75 } }],
};
export default stencil;
