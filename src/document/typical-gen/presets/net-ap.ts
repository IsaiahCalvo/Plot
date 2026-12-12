import type { TypicalSpec } from "../types.ts";
import { FLAT_MOUNT, NET_LEGEND, RAIL_ADAPTER, arubaAp, box, catWord, outlet, poeRun, type Cat } from "./net-parts.ts";

/**
 * Wi-Fi access point typicals (family W). EDC's APs are HPE Aruba; Wi-Fi is
 * on CAT 6 (A1) and sometimes on CAT 6A (A4, Isaiah 2026-10-02), so each
 * typical comes on either code.
 *
 * Wall: SE-011 K2A (SEC-K02, page 78), a network device on a wall over a 4"
 * junction box with its telecom outlet, A1 "To PoE Switch (By Others)" and a
 * CAT6 patch cord, reproduced one to one with only the device swapped for
 * the AP (the scene rc-k2a). Ceiling: no Schneider page shows an AP or any
 * device hung under a lay-in tile, so the ceiling typical is generated in
 * SE-011 N1's way (slab, finished ceiling, outlet above, patch cord down,
 * words on leaders) with the AP on Aruba's ceiling rail adapter in a grid
 * and on Aruba's flat mount over a box in a hard lid (net-view.ts). Mounts are
 * the AP-MNT family HPE names for the AP-5xx and later (AP-MNT-B, AP-MNT-E).
 */

const NOTE_CEILING = [
  "1. Mount the AP level, face down, where the Wi-Fi survey places it.",
  "2. Grid: clip the rail mount to the T-bar (AP-MNT-A on a 9/16\" grid); do not hang the AP from the tile. Hard lid: screw the flat mount to the box.",
  "3. Leave a 1 ft service loop of the horizontal cable above the ceiling.",
];

/** W1 / W3: the AP under a lay-in tile on the grid, and on a box in a gypsum ceiling. */
export function apCeiling(code: string, cat: Cat): TypicalSpec {
  const ap = arubaAp();
  return {
    code,
    title: `Network Type ${code} Installation and Wiring Detail`,
    font: "arial",
    context: {
      kind: "net",
      ceilingIn: 108,
      plenumIn: 24,
      views: [
        { mount: "apGrid", caption: "Ceiling Mounted - Lay-In Tile (Grid)", parts: ["AP", "MK", "TO"] },
        { mount: "apHardLid", caption: "Ceiling Mounted - Gypsum Board (Hard Lid)", parts: ["AP", "MK2", "TO"] },
      ],
      cableCallout: [`${catWord(cat)} Cable (${cat})`, `thru J-hooks to IDF`],
    },
    parts: [ap, RAIL_ADAPTER, FLAT_MOUNT, outlet(), box()],
    cables: poeRun(cat, "W-yy-zz", "AP"),
    labelLegend: NET_LEGEND,
    notes: { heading: "Notes:", paragraphs: NOTE_CEILING },
  };
}

/** The scene item (rc-k2a) that prints "For" under "4\" Junction Box". */
const K2A_JB_FOR = 76;

/** W2 / W4: SE-011 K2A with the AP on the wall in place of the intercom substation. */
export function apWall(code: string, cat: Cat): TypicalSpec {
  const ap = arubaAp();
  // One key, as K2A keys its one device: the mount rides in the AP's words (Schneider's "w/" habit, SE-011 O1).
  ap.keyText = "HPE Aruba, Wi-Fi 6E Access Point, AP-635 w/ AP-MNT-E Mount";
  ap.slot = "wall";
  // On a wall the AP's 2.01 in depth is what stands out into the room (ADA's 4 in limit), not its 8.66 in face.
  ap.size = { w: 8.66, h: 8.66, d: 2.01 };
  // Wall APs mount at 10 ft by default (Isaiah, 2026-10-02, after Meraki's 10 to 15 ft); the scene's dimension prints it.
  ap.mount = { heightIn: 120 - 8.66 / 2, ref: "floor" };
  ap.sceneArt = { apSide: "netApSide" };
  return {
    code,
    title: `Network Type ${code} Installation and Wiring Detail`,
    font: "arial",
    scene: "rc-k2a",
    sceneSwap: ["AP"],
    // K2A's callout reads "4" Junction Box / For" and the lift ends there: finish it on a third line (decisions audit 3).
    sceneCopy: [{ items: [K2A_JB_FOR], by: [0, 0.0696], text: { [K2A_JB_FOR]: "Access Point" } }],
    context: { kind: "net", ceilingIn: 108, plenumIn: 24, views: [] },
    parts: [ap, outlet(), box("JB", "Junction Box")],
    cables: poeRun(cat, "W-yy-zz", "AP"),
    labelLegend: NET_LEGEND,
    notes: { heading: "Wiring Details:", paragraphs: ["Refer to the Patching Schedule for the switch port of each AP."] },
  };
}

export const NET_W1 = apCeiling("W1", "A1");
export const NET_W2 = apWall("W2", "A1");
export const NET_W3 = apCeiling("W3", "A4");
export const NET_W4 = apWall("W4", "A4");
