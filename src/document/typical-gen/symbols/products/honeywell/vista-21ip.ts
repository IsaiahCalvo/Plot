import type { ProductStencil } from "../types.ts";
import { circle, line, roundRect } from "../drawn.ts";

/**
 * Honeywell (Resideo) VISTA-21iP / VISTA-21iPLTE control cabinet:
 * 12-1/2" W x 14-1/2" H x 3" D (installation guide 800-25358V1A p. 77). Front:
 * the hinged door with its lock knockout top right (p. 3, Figure 1) and the
 * LTE-21V antenna adapter plates on the cabinet top (p. 18). Side: door
 * seam. No markings.
 */
const W = 12.5;
const H = 14.5;
const D = 3;

const stencil: ProductStencil = {
  id: "honeywell/vista-21ip",
  maker: "Honeywell",
  model: "VISTA-21iP / VISTA-21iPLTE",
  name: "Alarm control panel cabinet",
  kind: "alarm-panel",
  method: "drawn",
  source: {
    url: "https://www.alarmgrid.com/documents/vista-21iplte-install-guide-dated-8-19",
    page: 81,
    note: "No orthographic maker drawing: drawn to the published size (guide p. 77, PDF p. 81); lock knockout per p. 3 Figure 1, antenna plates per p. 18",
  },
  published: { w: W, h: H, d: D },
  views: {
    front: {
      size: [W, H],
      prims: [
        roundRect(0, 0, W, H, 0.12),
        roundRect(0.25, 0.25, W - 0.5, H - 0.5, 0.08, 0.25),
        circle(W - 1.2, 1.2, 0.38),
        line(W - 1.2, 0.95, W - 1.2, 1.45),
        // Knockouts along the top edge: the LTE-21V antenna plates sit over the outer two (p. 18).
        circle(1.6, 0.6, 0.28),
        circle(W / 2, 0.6, 0.28),
      ],
    },
    side: {
      size: [D, H],
      prims: [roundRect(0, 0, D, H, 0.08), line(0.35, 0, 0.35, H)],
    },
  },
  models: [
    { model: "VISTA-21iP", name: "Alarm control panel (IP)", published: { w: W, h: H, d: D } },
    { model: "VISTA-21iPLTE", name: "Alarm control panel (IP and LTE)", published: { w: W, h: H, d: D } },
  ],
};
export default stencil;
