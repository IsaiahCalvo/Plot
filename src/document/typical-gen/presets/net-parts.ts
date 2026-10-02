import type { CableSpec, PartSpec, Terminal } from "../types.ts";

/**
 * Parts shared by the network typicals (docs/ui/build-v3/typical-gen/network-typicals.md).
 * Sizes and ports are the makers' published numbers; where the maker's own
 * Visio look exists it loads at run time as vendor art (symbols/network-art.ts).
 *
 * Circuit roles: an RJ45 a PoE device takes power on is `data` (PoE counts as
 * power over the A1 cable, so the checker reads it as a data link), a line
 * cord or an AC inlet is `mains`, a UPS or PDU outlet is `mains` too (building
 * power passed on, not a DC supply the checker tests).
 */

export const NET_LEGEND = ["Cable Label:", "yy-Floor Number", "zz-Device Number"];

/** Cable code words: A1 is CAT 6, A4 is CAT 6A (cable-codes.md). */
export type Cat = "A1" | "A4";
export const catWord = (code: Cat) => (code === "A4" ? "CAT6A" : "CAT6");

const rj45 = (name: string, text?: string): Terminal => ({ name, jack: "rj45", role: "data", ...(text ? { text } : {}) });

/** HPE Aruba AP-635, Wi-Fi 6E: 8.66 x 8.66 x 2.01 in, 802.3at/bt PoE class 4, two RJ45 (hpe-aruba.md). */
export function arubaAp(id = "AP"): PartSpec {
  return {
    id,
    kind: "accessPoint",
    label: "Wireless Access Point",
    keyText: "HPE Aruba, Wi-Fi 6E Access Point, AP-635",
    productId: "HPE Aruba AP-635",
    size: { w: 8.66, h: 2.01, d: 8.66 },
    mount: { heightIn: 0, ref: "ceiling" },
    slot: "ceiling",
    face: "both",
    // E0 takes PoE from the switch; E1 is a second uplink, unused here.
    terminals: [rj45("E0", "E0 (PoE)"), rj45("E1")],
    internals: [{ kind: "jack", terminals: ["E0"] }],
    art: "vendor:hpe-aruba/AP-635:front|netApFront",
  };
}

/** Aruba's ceiling rail adapter for 9/16 in and 15/16 in T-bar (JW044A), clipped to the AP's back. */
export const RAIL_ADAPTER: PartSpec = {
  id: "MK", kind: "mountKit", label: "Ceiling Rail Adapter", keyText: "HPE Aruba, Ceiling Rail Adapter Kit, AP-220-MNT-C1",
  productId: "HPE Aruba AP-220-MNT-C1", size: { w: 2.5, h: 0.4, d: 6 }, mount: { heightIn: -0.2, ref: "ceiling" }, slot: "ceiling", face: "both", terminals: [],
};

/** Aruba's flat-surface wall and ceiling bracket (JW046A). */
export const FLAT_MOUNT: PartSpec = {
  id: "MK2", kind: "mountKit", label: "Flat Surface Mount", keyText: "HPE Aruba, Flat Surface Wall/Ceiling Mount Kit, AP-220-MNT-W1",
  productId: "HPE Aruba AP-220-MNT-W1", size: { w: 5, h: 0.4, d: 5 }, mount: { heightIn: -0.2, ref: "ceiling" }, slot: "ceiling", face: "both", terminals: [],
};

/** A telecom outlet: one RJ45 jack on a faceplate, in the box above the device (SE-011 N1's). */
export function outlet(id = "TO", label = "Telecom Outlet", within = "JB"): PartSpec {
  return {
    id, kind: "telecomOutlet", label, productId: "CAT6 jack on faceplate", keyed: false, role: "inEnclosure",
    size: { w: 2.75, h: 4.5, d: 1.5 }, mount: { heightIn: -8, ref: "ceiling" }, slot: "aboveCeiling", face: "both",
    terminals: [{ name: "Jack", jack: "rj45", role: "data" }], within,
  };
}

/** The box the outlet sits in (unkeyed, as N1). */
export function box(id = "JB", label = "Junction Box", size = { w: 4, h: 4, d: 2.125 }): PartSpec {
  return {
    id, kind: "junctionBox", label, productId: "4 in. square box", keyed: false, role: "enclosure",
    size, mount: { heightIn: -8, ref: "ceiling" }, slot: "aboveCeiling", face: "both", terminals: [],
  };
}

/** The PoE home run onto the outlet and the patch cord from it into the device (N1's two cables). */
export function poeRun(code: Cat, label: string, device: string, outletId = "TO", home = "To PoE Switch (By Others)"): CableSpec[] {
  return [
    { id: "A1", code, label, home, plugTo: outletId, conductors: [] },
    { id: "PC", code: "PC", tickText: `${catWord(code)} Patch Cord`, from: outletId, plugTo: device, conductors: [] },
  ];
}
