import type { TypicalSpec } from "../types.ts";

/**
 * Camera Type N1 as Schneider drew it for Rock Center (SE-011, SEC-O01):
 * interior fixed mini-dome, drawn in both mounting views (recessed in the
 * ceiling tile, and surface under a junction box). One CAT6 home run to a
 * telecom outlet in the junction box, then a patch cord to the camera.
 */
export const CAMERA_N1: TypicalSpec = {
  code: "N1",
  title: "Camera Type N1 Detail",
  font: "arial",
  scene: "rc-n1",
  context: {
    kind: "ceiling",
    ceilingIn: 108,
    plenumIn: 20,
    tileIn: 0.75,
    spanIn: 72,
    caption: "Recessed Ceiling Mounted - Interior",
    views: [
      { mount: "recessed", caption: "Recessed Ceiling Mounted - Interior" },
      { mount: "surface", caption: "Surface Ceiling Mounted - Interior" },
    ],
    homeCallout: ["CAT6 Cable", `thru J-hooks or 3/4" conduit`],
  },
  parts: [
    {
      id: "CAM",
      kind: "camera",
      label: "IP Camera",
      keyText: "Axis, Fixed Camera, P3265-LV",
      productId: "Axis P3265-LV",
      size: { w: 5.9, h: 4.4, d: 5.9 },
      mount: { heightIn: 0, ref: "ceiling" },
      slot: "ceiling",
      face: "both",
      terminals: [],
      internals: [{ kind: "jack", terminals: [] }],
    },
    {
      id: "MK",
      kind: "mountKit",
      label: "Recessed Mount Kit",
      keyText: "Axis, Recessed Mount Kit, TP3202",
      productId: "Axis TP3202",
      size: { w: 8.5, h: 4, d: 8.5 },
      mount: { heightIn: -2, ref: "ceiling" },
      slot: "ceiling",
      face: "both",
      priority: -1,
      terminals: [],
    },
    {
      id: "TO",
      kind: "telecomOutlet",
      label: "Telecom Outlet",
      productId: "CAT6 jack (placeholder)",
      keyed: false,
      role: "inEnclosure",
      size: { w: 2.75, h: 4.5, d: 1.5 },
      mount: { heightIn: -8, ref: "ceiling" },
      slot: "aboveCeiling",
      face: "both",
      terminals: [{ name: "Jack", role: "data" }],
    },
    {
      id: "JB",
      kind: "junctionBox",
      label: "Junction Box",
      productId: "4 in. square box",
      keyed: false,
      role: "enclosure",
      size: { w: 4, h: 4, d: 2 },
      mount: { heightIn: -8, ref: "ceiling" },
      slot: "aboveCeiling",
      face: "both",
      terminals: [],
    },
  ],
  cables: [
    { id: "A1", code: "A1", label: "C-yy-zz", home: "To PoE Switch (By Others)", plugTo: "TO", conductors: [] },
    { id: "PC", code: "PC", tickText: "CAT6 Patch Cord", from: "TO", plugTo: "CAM", conductors: [] },
  ],
  labelLegend: ["Cable Label:", "yy-Floor Number", "zz-Device Number"],
  notes: { heading: "Note:", paragraphs: ["Reference to SEC-N series drawings for mounting type."] },
};
