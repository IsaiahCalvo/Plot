import type { ProductStencil } from "../types.ts";
import { line, roundRect } from "../drawn.ts";

/**
 * 12 V 4 Ah sealed lead-acid battery, ADEMCO 467 or Yuasa NP4-12 (VISTA-21iP
 * installation guide p. 4, "Recommended Battery"): 90 x 70 x 102 mm case,
 * 106 mm over the terminals (Yuasa NP4-12 data sheet). Front: the case, lid
 * seam and the two faston terminals on top. No markings.
 */
const W = 3.54;
const H = 4.17;
const D = 2.76;
const CASE = 4.02;

const stencil: ProductStencil = {
  id: "honeywell/battery-467",
  maker: "Honeywell",
  model: "467 / NP4-12",
  name: "Battery, 12 V 4 Ah sealed lead-acid",
  kind: "battery",
  method: "drawn",
  source: {
    url: "https://www.alarmgrid.com/documents/vista-21iplte-install-guide-dated-8-19",
    page: 8,
    note: "Drawn to Yuasa's published NP4-12 size (90 x 70 x 102 mm, 106 mm over terminals); the VISTA guide p. 4 (PDF p. 8) names the ADEMCO 467 or NP4-12",
  },
  published: { w: W, h: H, d: D },
  views: {
    front: {
      size: [W, H],
      prims: [
        roundRect(0, H - CASE, W, CASE, 0.06),
        line(0, H - CASE + 0.45, W, H - CASE + 0.45),
        roundRect(0.55, 0, 0.25, H - CASE, 0, 0.25),
        roundRect(W - 0.8, 0, 0.25, H - CASE, 0, 0.25),
      ],
    },
  },
  models: [
    { model: "467", name: "Battery, 12 V 4 Ah (ADEMCO)", published: { w: W, h: H, d: D } },
    { model: "NP4-12", name: "Battery, 12 V 4 Ah (Yuasa)", published: { w: W, h: H, d: D } },
  ],
};
export default stencil;
