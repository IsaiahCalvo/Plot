import type { ProductStencil } from "../types.ts";
import { nConnectorUp, roundRect } from "../drawn.ts";

/**
 * WilsonPro coax splitters and taps, 50 ohm, N-female, 600-4000 MHz:
 * 2-way splitter 859105 (-3 dB) and the -10 dB tap 859119 share one look,
 * a cast body with the input on one end and two outputs on the other
 * (Wilson Connectivity "Splitters and Taps"). Wilson publishes no body size;
 * the 859105's carton is 4.1 x 3.8 x 1 in, so the body is drawn 3.4 x 2.4 x
 * 0.9 in inside it. Front: body, the input up, the two outputs down.
 */
const W = 3.4;
const H = 2.4;
const C = 0.57;

const stencil: ProductStencil = {
  id: "wilson/splitter-859105",
  maker: "WilsonPro",
  model: "859105 / 859119",
  name: "Coax splitter or tap, 50 ohm, N-female",
  kind: "rf-splitter",
  method: "drawn",
  source: {
    url: "https://www.wilsonconnectivity.com/accessories/category/splitters-and-taps",
    note: "Body size not published: drawn inside the 859105 carton (4.1 x 3.8 x 1 in); three N-female ports",
  },
  published: { w: W, h: H, d: 0.9, note: "Body size not published" },
  views: {
    front: {
      size: [W, H + 2 * C],
      prims: [
        roundRect(0, C, W, H, 0.12),
        ...nConnectorUp(W / 2, 0),
        // Outputs on the far end, drawn pointing down: the same connector turned over.
        roundRect(0.85 - 0.31, C + H + C - 0.32, 0.62, 0.32, 0.02, 0.25),
        roundRect(0.85 - 0.22, C + H, 0.44, 0.25, 0, 0.25),
        roundRect(W - 0.85 - 0.31, C + H + C - 0.32, 0.62, 0.32, 0.02, 0.25),
        roundRect(W - 0.85 - 0.22, C + H, 0.44, 0.25, 0, 0.25),
      ],
    },
  },
  models: [
    { model: "859105", name: "Splitter, 2-way, -3 dB", published: { w: W, h: H, d: 0.9 } },
    { model: "859119", name: "Tap, -10 dB", published: { w: W, h: H, d: 0.9 } },
  ],
};
export default stencil;
