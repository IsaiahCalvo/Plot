import type { AvLine, CableSpec, PartSpec, TypicalSpec } from "../types.ts";

/**
 * M13: an on-premises server as its own Device, in the MDF: an access control or video server on the
 * closet's rack shelf, one CAT6 patch to the switch and its line cord to the UPS. South Amboy (ClickUp job 20)
 * buys two i-PRO NVR-SFL-1-4TB-V5 ("ONPREM MONITORCAST SERVER - 1x XEON 6C/12T CPU, 16GB RAM", EDC's
 * calculator), one a school, and Issue asked each for a height, a box, a voltage and a label because the
 * library had no server Typical (gap 18; Nov 9 audit).
 *
 * The calculator gives no chassis size, so the server is drawn as a 2 RU box on a shelf: field verify.
 */

export const SERVER: PartSpec = {
  id: "SVR",
  kind: "other",
  label: "Server",
  keyText: "i-PRO, On-Premises MonitorCast Server, Xeon 6C/12T, 16 GB RAM, 4 TB, Rack Shelf Mount, 120 VAC Cord, NVR-SFL-1-4TB-V5",
  productId: "i-PRO NVR-SFL-1-4TB-V5",
  size: { w: 17, h: 3.5, d: 15 },
  mount: { heightIn: 36, ref: "floor" },
  slot: "backboard",
  face: "exit",
  terminals: [
    { name: "LAN", text: "LAN 1", role: "data", jack: "rj45", blockStart: true },
  ],
};

export const SERVER_A1: CableSpec = {
  id: "A1", code: "A1", label: "SVR-xx-yy", home: "To Network Switch",
  conductors: [{ color: "CAT6", to: [{ part: "SVR", terminal: "LAN" }] }],
};

const lines: AvLine[] = [{ cable: "A1", drops: [{ part: "SVR", lands: ["LAN"] }] }];

export const SERVER_M13: TypicalSpec = {
  code: "M13",
  title: "Miscellaneous Type M13 Detail",
  font: "arial",
  context: {
    kind: "elev",
    ceilingIn: 108,
    views: [
      {
        caption: "Server - Rack Shelf Elevation", mount: "wall", widthIn: 48, ceilingIn: 108, scale: 1 / 24,
        parts: ["SVR"],
        at: { SVR: 24 },
        dims: ["SVR"],
      },
    ],
  },
  deviceOrder: ["SVR"],
  parts: [SERVER],
  cables: [SERVER_A1],
  avLines: lines,
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Server Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Set the server on a shelf in the closet's rack, with clear air front and back. Field verify the shelf space and depth before it ships.",
      "2. One CAT6 patch cable (A1) from the server's LAN 1 port to the network switch. Refer to the Patching Schedule for its switch port. The owner's IT gives it a fixed IP address.",
      "3. Plug the server's 120 VAC line cord into the closet's UPS, so the system rides through a short power loss.",
      "4. Each school or building with its own server runs its own system: its controllers, hubs and door licenses report to that server.",
    ],
  },
};
