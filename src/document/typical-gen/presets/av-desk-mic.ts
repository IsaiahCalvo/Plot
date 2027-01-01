import type { PartSpec, TypicalSpec } from "../types.ts";
import { AV_LEGEND, RJ45, backBox, cat6 } from "./av-parts.ts";

/**
 * The Nyquist desk paging mic (KAL-612 set 10 fixes 164, job 03: the office's zone paging station). EDC's OWNCS
 * design puts one NQ-ZPMS-G2 in the main office on a CAT 6 home run to the head-end switch, with no admin phone
 * (blind test set 2 job 08, Nyquist PA p.6 and p.7, M-1-02). Bogen's NQ-ZPMS-G2 information sheet (2026-01): "Zone
 * Paging Microphone Station", a flexible gooseneck mic on a desk stand set at 40 or 50 degrees, programmable zone
 * keys, one RJ45, "PoE or PoE+" and no class printed, so Plot budgets PoE+ (paging-products.ts). Bogen prints no
 * size: Plot draws the base about 8 x 2.5 x 4 in and never dimensions it (4 in deep, so the ADA protrusion check, which reads it as a wall part, holds; it stands on the desk, not out from the wall). The jack is a data outlet in a box under
 * the desk, 18 in to center as EDC's outlets are; the stand is the desk's, not the wall's.
 */
const ZPMS: PartSpec = {
  id: "MIC", kind: "other", label: "Paging Microphone Station", nameLines: ["Paging Microphone Station", "(Bogen NQ-ZPMS-G2, PoE)"],
  keyText: "Bogen Nyquist, Zone Paging Microphone Station, Gooseneck Mic, Desk Stand, NQ-ZPMS-G2", productId: "Bogen NQ-ZPMS-G2",
  size: { w: 8, h: 2.5, d: 4 }, mount: { heightIn: 30, ref: "floor" }, slot: "wall", face: "both",
  poe: { class: 4, watts: 30 },
  terminals: [RJ45],
  within: "BOX",
};

export const DESK_MIC_V41: TypicalSpec = {
  code: "V41",
  title: "Paging Type V41 Detail",
  subtitle: "Desk Paging Microphone",
  font: "arial",
  context: {
    kind: "av", ceilingIn: 108, plenumIn: 24,
    views: [{ mount: "wall", on: "deskMic", caption: "On the Desk or Counter - Section", widthIn: 36, parts: ["MIC", "BOX"] }],
    cableCallout: ["CAT6 Cable", "thru J-hooks or 3/4\" conduit"],
  },
  parts: [ZPMS, backBox("BOX", "Single Gang Box", 18, { w: 2.25, h: 4, d: 2.125 })],
  cables: [cat6("A1", "To PoE Switch", "PH-xx-yy", "MIC")],
  avLines: [{ cable: "A1", drops: [{ part: "MIC", lands: ["ETHERNET"] }], outlet: true }],
  labelLegend: AV_LEGEND,
  operation: { heading: "Paging Station", paragraphs: ["Press a zone key, or All Call, and talk into the gooseneck. Nyquist sends the page to the speakers of that zone."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. PoE or PoE+ from the head-end switch on one CAT6. No other wire.",
      "2. Set the desk stand to 40 or 50 degrees. Program the zone keys in the Nyquist server.",
      "3. Data outlet box shall be mounted {BOX} AFF to center, under the desk, unless otherwise noted.",
    ],
  },
};
