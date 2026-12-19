import type { CableSpec, NetContext, PartSpec, TypicalSpec } from "../types.ts";
import { NET_LEGEND, catWord, type Cat } from "./net-parts.ts";

/**
 * Data outlet typicals (family J). No Schneider set draws a data outlet
 * detail of its own: Rock Center's guest-room data outlet set points each
 * outlet at the architect's room sheets (A-700 series), and SE-011 shows the
 * outlet only as the "Telecom Outlet" box in its camera and intercom wiring
 * (N1, K1, K2A). So the outlet is generated: a wall front view and an
 * enlarged section (net-wall.ts), or a ceiling section (net-section.ts), and
 * N1's wiring: one home run per jack onto the outlet, labeled, to the patch
 * panel in the IDF, and the patch cord on to the user's device.
 *
 * Parts: Leviton QuickPort single-gang faceplate (41080 series, 2.78 x 4.54 in),
 * Leviton eXtreme CAT 6 jacks (61110-RW6) or Atlas-X1 CAT 6A jacks (6AUJK-RW6),
 * a 4 in square box 2-1/8 in deep and a single-gang mud ring (by others).
 */

const jackKey = (cat: Cat) => (cat === "A4" ? "Leviton, Atlas-X1 CAT6A QuickPort Jack, 6AUJK-RW6" : "Leviton, eXtreme CAT6 QuickPort Jack, 61110-RW6");
const LETTERS = "ABCDEFGH";

function parts(jacks: number, cat: Cat, ceiling: boolean): PartSpec[] {
  const plate: PartSpec = {
    id: "FP", kind: "other", label: "Faceplate", keyText: `Leviton, QuickPort Single-Gang Faceplate, ${jacks}-Port, 41080-${jacks}WP`,
    productId: `Leviton 41080-${jacks}WP`, size: { w: 2.78, h: 4.54, d: 0.2 },
    mount: ceiling ? { heightIn: 0, ref: "ceiling" } : { heightIn: 18, ref: "floor" }, slot: ceiling ? "ceiling" : "wall", face: "both",
    dimension: !ceiling, terminals: [], art: `vendor:leviton/41080-${jacks >= 4 ? 4 : jacks}xP:front|netPlate${jacks >= 4 ? 4 : jacks === 1 ? 1 : 2}`,
  };
  const jackParts: PartSpec[] = Array.from({ length: jacks }, (_, k) => ({
    id: `JK${k + 1}`, kind: "telecomOutlet", label: jacks > 1 ? `Jack ${LETTERS[k]}` : "Telecom Outlet", keyText: jacks > 1 ? `${jackKey(cat)} (Qty ${jacks})` : jackKey(cat),
    productId: cat === "A4" ? "Leviton 6AUJK-RW6" : "Leviton 61110-RW6", size: { w: 0.6, h: 0.82, d: 1.2 },
    mount: plate.mount, slot: plate.slot, face: "both", role: "inEnclosure", within: "JB",
    terminals: [{ name: "Jack", jack: "rj45", role: "data" }], ...(k > 0 ? { keyAs: "JK1" } : {}),
  }));
  const box: PartSpec = {
    id: "JB", kind: "junctionBox", label: "Outlet Box", keyText: "4\" Square Box, 2-1/8\" Deep", productId: "4 in. square box, 2-1/8 in deep",
    byOthers: true, role: "enclosure", size: { w: 4, h: 4, d: 2.125 }, mount: plate.mount, slot: plate.slot, face: "both", terminals: [],
  };
  const ring: PartSpec = {
    id: "MR", kind: "mountKit", label: "Mud Ring", keyText: "Single-Gang Mud Ring, 5/8\" Raise", productId: "Single-gang mud ring, 5/8 in",
    byOthers: true, size: { w: 2.3, h: 3.8, d: 0.625 }, mount: plate.mount, slot: plate.slot, face: "both", terminals: [],
  };
  const device: PartSpec = {
    id: "DEV", kind: "other", label: ceiling ? "Ceiling Device" : "User Device", productId: "Device by others", byOthers: true,
    keyed: false, role: "remote", size: { w: 6, h: 6, d: 2 }, mount: plate.mount, slot: plate.slot, face: "both",
    terminals: [{ name: "RJ45", jack: "rj45", role: "data" }],
  };
  return [plate, ...jackParts, box, ring, device];
}

function cables(jacks: number, cat: Cat): CableSpec[] {
  const runs: CableSpec[] = Array.from({ length: jacks }, (_, k) => ({
    id: k === 0 ? "A1" : `A1${LETTERS[k]}`, code: cat, label: jacks > 1 ? `DO${LETTERS[k]}-yy-zz` : "DO-yy-zz",
    home: "To Patch Panel in IDF", plugTo: `JK${k + 1}`, conductors: [],
  }));
  return [...runs, { id: "PC", code: "PC", tickText: `${catWord(cat)} Patch Cord`, from: "JK1", plugTo: "DEV", conductors: [] }];
}

/** A data outlet: `jacks` drops on one faceplate, on the wall or in a gypsum ceiling. */
export function dataOutlet(code: string, jacks: number, cat: Cat, where: "wall" | "ceiling"): TypicalSpec {
  const ceiling = where === "ceiling";
  return {
    code,
    title: `Network Type ${code} Installation and Wiring Detail`,
    font: "arial",
    context: {
      kind: "net",
      ceilingIn: 108,
      plenumIn: 24,
      views: ceiling
        ? [{ mount: "outletCeiling", caption: "Ceiling Mounted - Gypsum Board", parts: ["FP", "JK1", "JB", "MR"] }]
        : [{ mount: "outletWall", caption: "Wall Mounted - Interior" }],
      cableCallout: [`(${jacks}) ${catWord(cat)} Cable${jacks > 1 ? "s" : ""} (${cat})`, "to Patch Panel in IDF"],
    },
    parts: parts(jacks, cat, ceiling),
    cables: cables(jacks, cat),
    labelLegend: NET_LEGEND,
    notes: {
      heading: "Notes:",
      paragraphs: [
        ceiling
          ? "1. Lay-in tile ceilings: the box goes above the tile on a support bracket, the plate facing down through the tile."
          : "1. Mount the outlet 18\" AFF to center unless the architect's elevations say otherwise (ADA reach 15\" to 48\").",
        `2. Terminate each cable on its own jack, T568B, and on the matching ${catWord(cat)} patch panel port in the IDF. Label both ends.`,
        "3. Test every link to its category (permanent link) and keep the report.",
      ],
    },
  };
}

export const NET_J1 = dataOutlet("J1", 2, "A1", "wall");
export const NET_J2 = dataOutlet("J2", 4, "A1", "wall");
export const NET_J3 = dataOutlet("J3", 1, "A1", "ceiling");
/** One jack on the wall: the commonest drop on a cabling job, and the library had none (hub, Rahway, 2026-11-12). */
export const NET_J4 = dataOutlet("J4", 1, "A1", "wall");

/**
 * J5: Verkada's VX52 viewing station on a one-jack wall outlet behind its display (Perth Amboy Marina, hub job 79:
 * the VS Block had no Typical, so the VX52 went in as a bare parts line). Viewing station datasheet: 3.9 x 3.9 x
 * 1.4 in, Gigabit Ethernet, HDMI 2.1 to one display, its own power cord (no PoE); the HDMI and power cords come
 * in its box. The display and its receptacle are by others.
 */
export const NET_J5: TypicalSpec = (() => {
  const base = dataOutlet("J5", 1, "A1", "wall");
  const parts = base.parts.map((part): PartSpec => part.id !== "DEV" ? part : {
    ...part, kind: "other", label: "Viewing Station", keyText: "Verkada, Viewing Station, VX52", productId: "Verkada VX52",
    byOthers: false, keyed: true, size: { w: 3.9, h: 3.9, d: 1.4 },
  });
  return {
    ...base,
    title: "Network Type J5 Installation and Wiring Detail",
    parts,
    notes: {
      heading: base.notes!.heading,
      paragraphs: [
        ...base.notes!.paragraphs,
        "4. Mount the VX52 behind its display. Its HDMI and power cords come in its box; the display and its receptacle are by others (no PoE).",
      ],
    },
  };
})();

/**
 * K1: an Aiphone IXG-2C7 tenant station on a one-jack outlet behind it, flush with the IXG-FMK-2C7 kit (OneKey
 * Highland, hub job 133 gaps 2 and 4: tenant stations were a data outlet copy, and an intercom Block had no
 * intercom Typical to pick). It is drawn as the outlet with the station on its patch cord.
 */
/** IXG-2C7: 7 in touchscreen, PoE 802.3af Class 0, 5.9 W at most, 8-15/16 W x 5-13/16 H x 1 D in (IXG-2C7 Technical Specifications). */
export const AIPHONE_IXG_2C7: PartSpec = {
  id: "DEV", kind: "other", label: "Tenant Station", keyText: "Aiphone, IXG Series Tenant Station, 7 in Touchscreen, IXG-2C7", productId: "Aiphone IXG-2C7",
  byOthers: false, keyed: true, size: { w: 8.94, h: 5.81, d: 1 }, poe: { class: 0, watts: 5.9 },
  role: "remote", mount: { heightIn: 48, ref: "floor" }, slot: "wall", face: "both", terminals: [{ name: "RJ45", jack: "rj45", role: "data" }],
};

export const INTERCOM_K1: TypicalSpec = (() => {
  const base = dataOutlet("K1", 1, "A1", "wall");
  const station = AIPHONE_IXG_2C7;
  const kit: PartSpec = {
    id: "FMK", kind: "mountKit", label: "Flush Mount Kit", keyText: "Aiphone, Flush Mount Kit for IXG-2C7, IXG-FMK-2C7", productId: "Aiphone IXG-FMK-2C7",
    keyed: true, size: { w: 9.5, h: 6.4, d: 0.5 }, mount: station.mount, slot: "wall", face: "both", terminals: [],
  };
  // The outlet sits behind the station, at its height.
  const raised = (part: PartSpec): PartSpec => ({ ...part, mount: station.mount });
  // The station leads: key 1 and the BOM's first row (hub job 133 re-issue: the faceplate led K1's row).
  const parts = [station, kit, ...base.parts.flatMap((part) => (part.id === "DEV" ? [] : part.id === "MR" ? [raised({ ...part, keyText: "Two-Gang Mud Ring, 5/8\" Raise", productId: "Two-gang mud ring, 5/8 in" })] : [raised(part)]))];
  return {
    ...base,
    title: "Intercom Type K1 Installation and Wiring Detail",
    parts,
    cables: base.cables.map((cable) => (cable.label === "DO-yy-zz" ? { ...cable, label: "IC-yy-zz" } : cable)),
    notes: {
      heading: base.notes!.heading,
      paragraphs: [
        "1. Mount the tenant station with its center 48\" AFF unless the architect's elevations say otherwise; the IXG-FMK-2C7 sets it flush on a 2-gang box.",
        ...base.notes!.paragraphs.slice(1),
        "4. The station runs on PoE (802.3af Class 0, 5.9 W). Program it with the IXG Support Tool.",
      ],
    },
  };
})();

/**
 * W5: an owner-furnished Wi-Fi access point fed by one CAT6A jack in a surface box beside it (Trenton McKnight ES,
 * ClickUp rebuild job 172 gap 2). EDC's scope: "horizontal cabling is Cat 6A copper, terminated at the WAP end in a
 * single-port surface-mount biscuit and at the rack in a new CAT 6A patch panel"; the WAPs are "supplied by TPS". EDC's
 * calc buys 57 surface boxes and 57 Cat 6A inserts for 57 WAPs. W3 keys neither (its outlet is an unkeyed "CAT6 jack on
 * faceplate" in a 4 in box), so the BOM bought no jack and no box. Parts: Leviton QuickPort surface mount box, plenum,
 * 1-port, 41089-1WP, 2.22 x 1.42 x 1.10 in (Leviton spec sheet), and the Atlas-X1 CAT6A QuickPort jack the J family
 * keys. The AP is the owner's: keyed, by others.
 */
export const NET_W5: TypicalSpec = (() => {
  const base = dataOutlet("W5", 1, "A4", "ceiling");
  const at = { heightIn: 0, ref: "ceiling" } as const;
  const ap: PartSpec = {
    id: "AP", kind: "accessPoint", label: "Wireless Access Point", keyText: "Wireless Access Point, Owner Furnished", productId: "Access point by owner",
    byOthers: true, keyed: true, role: "remote", size: { w: 8.66, h: 2.01, d: 8.66 }, mount: at, slot: "ceiling", face: "both",
    terminals: [{ name: "E0", jack: "rj45", role: "data", text: "E0 (PoE)" }],
  };
  const surface: PartSpec = {
    id: "SB", kind: "junctionBox", label: "Surface Box", keyText: "Leviton, QuickPort Surface Mount Box, Plenum, 1-Port, 41089-1WP", productId: "Leviton 41089-1WP",
    role: "enclosure", size: { w: 2.22, h: 1.42, d: 1.1 }, mount: at, slot: "ceiling", face: "both", terminals: [],
  };
  const jack: PartSpec = { ...base.parts.find((p) => p.id === "JK1")!, mount: at, within: "SB" };
  return {
    ...base,
    context: {
      ...(base.context as NetContext),
      views: [{ mount: "outletSurface", caption: "Ceiling Mounted - Surface Box", parts: ["SB", "JK1"] }],
      cableCallout: ["CAT6A Cable (A4)", "to Patch Panel in IDF"],
    },
    parts: [ap, surface, jack],
    cables: [
      { id: "A1", code: "A4", label: "W-yy-zz", home: "To Patch Panel in IDF", plugTo: "JK1", conductors: [] },
      { id: "PC", code: "PC", tickText: "CAT6A Patch Cord", from: "JK1", plugTo: "AP", conductors: [] },
    ],
    notes: {
      heading: "Notes:",
      paragraphs: [
        "1. Fasten the surface box to the ceiling beside the AP, the jack facing down. Bring the cable into the box back through the ceiling.",
        "2. Terminate the cable on the jack, T568B, and on its CAT6A patch panel port in the IDF. Label both ends.",
        "3. Test every link to CAT6A (permanent link) and keep the report. The owner supplies the AP; take it down and put it back.",
      ],
    },
  };
})();
