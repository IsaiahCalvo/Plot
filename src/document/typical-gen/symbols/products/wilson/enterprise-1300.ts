import type { ProductStencil } from "../types.ts";
import { line, nConnectorUp, roundRect } from "../drawn.ts";

/**
 * WilsonPro Enterprise 1300 cell signal amplifier, wall mount: 19 x 12 x
 * 2.5 in (Enterprise 1300 spec sheet 460149-460150_1300R-1300_SS_US_080119).
 * Front: the case with its mounting flange ends and the 4.3 in touch screen.
 * Top: the four N-female ports, three outside (one per band in split mode)
 * and one inside, all on the top (installation guide GDE000151 pp. 4 and 7).
 * No markings.
 */
const W = 19;
const H = 12;
const D = 2.5;

const ports = [5.5, 8.5, 11.5, 15.5];

const stencil: ProductStencil = {
  id: "wilson/enterprise-1300",
  maker: "WilsonPro",
  model: "Enterprise 1300",
  name: "Cell signal amplifier, wall mount",
  kind: "cell-booster",
  method: "drawn",
  source: {
    url: "https://www.wilsonamplifiers.com/content/pdfs/WilsonPro_Enterprise1300-1300R_Manual.pdf",
    page: 9,
    note: "No orthographic maker drawing: drawn to the spec sheet's 19 x 12 x 2.5 in; ports on the top as the guide's p. 7 picture shows (PDF p. 9)",
  },
  published: { w: W, h: H, d: D },
  views: {
    front: {
      size: [W, H],
      prims: [
        roundRect(0, 0, W, H, 0.3),
        line(1.0, 0, 1.0, H),
        line(W - 1.0, 0, W - 1.0, H),
        roundRect(8.0, 4.4, 3.8, 2.4, 0.1, 0.25),
      ],
    },
    top: {
      size: [W, D + 0.57],
      prims: [roundRect(0, 0.57, W, D, 0.15), ...ports.flatMap((x) => nConnectorUp(x, 0).map((p) => p))],
    },
  },
  models: [{ model: "1300", name: "Enterprise 1300 (460149)", published: { w: W, h: H, d: D } }],
};
export default stencil;
