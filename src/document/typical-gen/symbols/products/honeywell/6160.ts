import type { ProductStencil } from "../types.ts";
import { line, roundRect } from "../drawn.ts";

/**
 * Honeywell (Ademco) 6160 alpha keypad: 7-3/8" W x 5-5/16" H x 1-3/16" D
 * (6160 data sheet). Front: the 32-character display window over the
 * hinged key door, the four function keys down its left (data sheet
 * picture). Side: the case back seam. No markings.
 */
const W = 7.375;
const H = 5.3125;
const D = 1.1875;

const stencil: ProductStencil = {
  id: "honeywell/6160",
  maker: "Honeywell",
  model: "6160",
  name: "Alarm keypad, 2-line alpha display",
  kind: "keypad",
  method: "drawn",
  source: {
    url: "https://www.alarmgrid.com/documents/honeywell-6160-data-sheet",
    page: 1,
    note: "No orthographic maker drawing: drawn to the published size; display window, key door and function keys placed from the data sheet picture",
  },
  published: { w: W, h: H, d: D },
  views: {
    front: {
      size: [W, H],
      prims: [
        roundRect(0, 0, W, H, 0.35),
        roundRect(1.35, 0.55, 4.7, 1.0, 0.08, 0.25),
        line(0.25, 2.0, W - 0.25, 2.0),
        roundRect(0.35, 2.3, 0.6, 0.4, 0.06, 0.2),
        roundRect(0.35, 2.95, 0.6, 0.4, 0.06, 0.2),
        roundRect(0.35, 3.6, 0.6, 0.4, 0.06, 0.2),
        roundRect(0.35, 4.25, 0.6, 0.4, 0.06, 0.2),
        roundRect(1.35, 2.3, 4.7, 2.6, 0.12, 0.2),
      ],
    },
    side: {
      size: [D, H],
      prims: [roundRect(0, 0, D, H, 0.2), line(0.45, 0.1, 0.45, H - 0.1)],
    },
  },
  models: [{ model: "6160", name: "Alarm keypad, 2-line alpha display", published: { w: W, h: H, d: D } }],
};
export default stencil;
