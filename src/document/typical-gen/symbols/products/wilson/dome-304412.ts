import type { ProductStencil } from "../types.ts";
import { circle, nConnectorUp } from "../drawn.ts";

/** WilsonPro 4G dome ceiling antenna 304412 (50 ohm, N-female): 7.3 in across, 3.3 in high, 11.9 in pigtail (spec sheet 304412-304419_SS_10.07.16). */
const DIA = 7.3;
const DH = 3.3;

const stencil: ProductStencil = {
  id: "wilson/dome-304412",
  maker: "WilsonPro",
  model: "304412",
  name: "Dome ceiling antenna, indoor (server)",
  kind: "antenna-dome",
  method: "drawn",
  source: { url: "https://pxm.patterncdn.com/3b0fb492-0daa-49f7-a925-ed8b89c4061f", page: 1, note: "Drawn to the spec sheet's 7.3 in diameter by 3.3 in high; the N connector rises through the tile" },
  published: { dia: DIA, h: DH },
  views: {
    side: {
      size: [DIA, DH + 0.57],
      prims: [
        ...nConnectorUp(DIA / 2, 0),
        { t: "path", w: 0.35, segs: [["M", 0, 0.57], ["L", DIA, 0.57], ["C", DIA, 2.4, DIA * 0.72, DH + 0.57, DIA / 2, DH + 0.57], ["C", DIA * 0.28, DH + 0.57, 0, 2.4, 0, 0.57], ["Z"]] },
      ],
    },
    bottom: { size: [DIA, DIA], prims: [circle(DIA / 2, DIA / 2, DIA / 2, 0.35), circle(DIA / 2, DIA / 2, 1.2)] },
  },
  models: [{ model: "304412", name: "Dome ceiling antenna, 50 ohm", published: { dia: DIA, h: DH } }],
};

export default stencil;
