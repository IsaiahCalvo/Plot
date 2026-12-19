import type { ProductStencil } from "../types.ts";
import { roundRect } from "../drawn.ts";

/**
 * The 48 VDC 0.65 A gigabit PoE adapter in the AF60-LR box (Ubiquiti AF60-LR
 * data sheet p.2: "48VDC, 0.65A gigabit PoE adapter (included)"). Ubiquiti
 * prints no part number or size for it there, so it is drawn at about the
 * size of Ubiquiti's 48 V gigabit adapters (about 4 x 2.3 x 1.3 in, a drawn
 * size, not a published one): the case, the LAN and POE jacks on one end.
 * No markings, no logo.
 */
const W = 2.3;
const H = 4.0;
const D = 1.3;

const stencil: ProductStencil = {
  id: "ubiquiti/poe-adapter-48v",
  maker: "Ubiquiti",
  model: "PoE adapter, 48 VDC 0.65 A (in the AF60-LR box)",
  name: "Gigabit PoE adapter, 48 VDC, 0.65 A",
  kind: "poe-injector",
  method: "drawn",
  source: {
    url: "https://dl.ubnt.com/ds/af60-lr_ds",
    page: 2,
    note: "Size not published; drawn at about 4 x 2.3 x 1.3 in",
  },
  published: { w: W, h: H, d: D, note: "drawn size, not published" },
  views: {
    front: {
      size: [W, H],
      prims: [
        roundRect(0, 0, W, H, 0.3),
        // LAN and POE jacks at the bottom end.
        roundRect(0.3, H - 0.65, 0.7, 0.45, 0.05, 0.2),
        roundRect(W - 1.0, H - 0.65, 0.7, 0.45, 0.05, 0.2),
      ],
    },
  },
  models: [{ model: "POE-48V-0.65A", name: "Gigabit PoE adapter, 48 VDC 0.65 A (AF60-LR kit)", published: { w: W, h: H, d: D, note: "drawn size, not published" } }],
};

export default stencil;
