import type { ProductStencil } from "../types.ts";
import { circle, roundRect } from "../drawn.ts";

/**
 * Ubiquiti ETH-SP-G2 Ethernet surge protector: 91 x 61 x 32.5 mm (3.58 x
 * 2.40 x 1.28 in), two RJ45 jacks and a ground screw (Ubiquiti ETH-SP-G2
 * data sheet). Front: the housing upright, one jack at each end, the ground
 * screw between them. Side: the housing's depth. No markings, no logo.
 */
const W = 2.4;
const H = 3.58;
const D = 1.28;

const stencil: ProductStencil = {
  id: "ubiquiti/eth-sp-g2",
  maker: "Ubiquiti",
  model: "ETH-SP-G2",
  name: "Ethernet surge protector, Gen 2",
  kind: "surge-ethernet",
  method: "drawn",
  source: {
    url: "https://dl.ubnt.com/datasheets/ETH-SP/ETH-SP-G2_DS.pdf",
    page: 1,
    note: "No orthographic maker drawing: drawn to the data sheet's 91 x 61 x 32.5 mm",
  },
  published: { w: W, h: H, d: D },
  views: {
    front: {
      size: [W, H],
      prims: [
        roundRect(0, 0, W, H, 0.3),
        // RJ45 jacks, top (IN) and bottom (OUT).
        roundRect(W / 2 - 0.32, 0.25, 0.64, 0.5, 0.05, 0.2),
        roundRect(W / 2 - 0.32, H - 0.75, 0.64, 0.5, 0.05, 0.2),
        // Ground screw.
        circle(W / 2, H / 2, 0.18, 0.2),
      ],
    },
    side: {
      size: [D, H],
      prims: [roundRect(0, 0, D, H, 0.25), roundRect(0.2, 0.25, D - 0.4, 0.5, 0.05, 0.2), roundRect(0.2, H - 0.75, D - 0.4, 0.5, 0.05, 0.2)],
    },
  },
  models: [{ model: "ETH-SP-G2", name: "Ethernet surge protector, Gen 2, gigabit", published: { w: W, h: H, d: D } }],
};

export default stencil;
