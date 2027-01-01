import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";

/**
 * M5: a Verkada SV23 vape and air quality sensor on the ceiling, lay-in tile
 * and gypsum board, on one CAT6 (A1) PoE home run. ClickUp gap 10
 * (docs/reference/edc-project-gaps.md): EDC's school jobs put one SV23 per
 * marked restroom; SV25 adds sound and is the same install (part swap).
 * Sources and page numbers: docs/ui/build-v3/typical-gen/wireless-lock-vape.md.
 *
 * The SV2x is PoE only (802.3af, 3 W typical, 4 W max) and Verkada documents
 * no relay or dry I/O on it; its RS-485 port (install guide p.5) has no
 * published use, so it stays unwired.
 */

/** Verkada SV23: 6.69 x 6.67 x 1.88 in with its mount plate; RJ45 (PoE) and an RS-485 port (guide p.5). */
export const VERKADA_SV23: PartSpec = {
  id: "SNS",
  kind: "other",
  label: "Vape and Air Quality Sensor",
  keyText: "Verkada, Air Quality and Vape Sensor with Mount Plate, SV23-HW",
  productId: "Verkada SV23",
  size: { w: 6.69, h: 1.88, d: 6.67 },
  mount: { heightIn: 0, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminals: [
    { name: "PoE", text: "RJ45 (PoE)", jack: "rj45", role: "data" },
    { name: "RS-485", role: "signal" },
  ],
  internals: [{ kind: "jack", terminals: ["PoE"] }],
};

/** In the box: three M4 x 50 mm machine screws with wing nuts and washers, for a lay-in tile (guide p.3). */
export const SV_TILE_SCREWS: PartSpec = {
  id: "SCR",
  kind: "mountKit",
  label: "Machine Screws",
  keyText: "Verkada, M4 x 50 mm Machine Screws, Wing Nuts and Washers (Qty 3, in the box)",
  productId: "Verkada SV2x mounting hardware",
  size: { w: 0.16, h: 1.97, d: 0.16 },
  mount: { heightIn: 0, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminals: [],
};

/** The telecom outlet in the box over the ceiling (SE-011 N1's), unkeyed and named by callout. */
const OUTLET: PartSpec = {
  id: "TO", kind: "telecomOutlet", label: "Telecom Outlet", productId: "CAT6 jack on faceplate", keyed: false, role: "inEnclosure",
  size: { w: 2.75, h: 4.5, d: 1.5 }, mount: { heightIn: -8, ref: "ceiling" }, slot: "aboveCeiling", face: "both",
  terminals: [{ name: "Jack", jack: "rj45", role: "data" }], within: "JB",
};

const BOX: PartSpec = {
  id: "JB", kind: "junctionBox", label: "Junction Box", productId: "4 in. square box", keyed: false, role: "enclosure",
  size: { w: 4, h: 4, d: 2.125 }, mount: { heightIn: -8, ref: "ceiling" }, slot: "aboveCeiling", face: "both", terminals: [],
};

/** N1's two cables: the A1 home run onto the outlet, the patch cord into the sensor's RJ45. */
export const SENSOR_CABLES: CableSpec[] = [
  { id: "A1", code: "A1", label: "VS-yy-zz", home: "To PoE Switch (By Others)", plugTo: "TO", conductors: [] },
  { id: "PC", code: "PC", tickText: "CAT6 Patch Cord", from: "TO", plugTo: "SNS", conductors: [] },
];

export const SENSOR_VAPE_M5: TypicalSpec = {
  code: "M5",
  title: "Miscellaneous Type M5 Detail",
  font: "arial",
  context: {
    kind: "sensor",
    ceilingIn: 108,
    plenumIn: 24,
    views: [
      { mount: "sensorGrid", caption: "Ceiling Mounted - Lay-In Tile (Grid)", parts: ["SNS", "SCR", "TO"] },
      { mount: "sensorHardLid", caption: "Ceiling Mounted - Gypsum Board (Hard Lid)", parts: ["SNS", "TO"] },
    ],
    cableCallout: ["CAT6 Cable (A1)", "thru J-hooks to IDF"],
    ceilingCallout: ["Ceiling 9'-0\" AFF or lower", "(8'-0\" best for vape)"],
    sensorCallout: ["Mount Plate (with sensor)"],
  },
  parts: [VERKADA_SV23, SV_TILE_SCREWS, OUTLET, BOX],
  cables: SENSOR_CABLES,
  labelLegend: ["Cable Label:", "yy-Floor Number", "zz-Device Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Mount on the ceiling, 8'-0\" to 9'-0\" above the floor. Higher ceilings detect less vape. Do not mount on a wall for vape.",
      "2. Restrooms: one sensor for every two stalls. Keep it 3 ft from vents, fans, windows and walls, and out of direct sun.",
      "3. Grid: screw the mount plate through the tile with the three M4 machine screws, wing nuts and washers. Hard lid: fix the plate to the single-gang ring. Lock the sensor on with its T10 security screw.",
      "4. PoE 802.3af, 4 W max (3 W typical). No relay or dry contact output; alerts come from Verkada Command.",
    ],
  },
};

/**
 * Verkada SV21 air quality sensor (no vape): temperature, humidity, CO2 and particles, made for IDF and MDF
 * closets, server rooms and storage (SV21 datasheet, read 2026-11-14). 6.67 x 6.69 x 1.8 in, 17.6 oz, PoE
 * 802.3af, 4 W. Same mount plate and install as the SV23 (SV21/23/25 install guide).
 */
export const VERKADA_SV21: PartSpec = {
  ...VERKADA_SV23,
  label: "Air Quality Sensor",
  keyText: "Verkada, Air Quality Sensor with Mount Plate, SV21-HW",
  productId: "Verkada SV21",
};

/**
 * Verkada SV25: the SV23 with noise (20-120 dB SPL), light and pressure added; same 6.69 x 6.67 x 1.88 in, 568 g,
 * PoE 802.3af at 4 W, same mount plate and install (SV25 product page, read 2026-11-15). A school's restroom
 * sensor when the design wants sound alerts (hub jobs 78, 129: M5 drew an SV23 and there was no SV25 to swap).
 */
export const VERKADA_SV25: PartSpec = {
  ...VERKADA_SV23,
  label: "Vape, Air Quality and Sound Sensor",
  keyText: "Verkada, Air Quality, Vape and Sound Sensor with Mount Plate, SV25-HW",
  productId: "Verkada SV25",
};

/** M14: the SV21 on the ceiling, grid and hard lid, as M5 draws the SV23 (Daybright's MDF, hub job 50). */
export const SENSOR_AIR_M14: TypicalSpec = {
  ...SENSOR_VAPE_M5,
  code: "M14",
  parts: SENSOR_VAPE_M5.parts.map((part) => (part === VERKADA_SV23 ? VERKADA_SV21 : part)),
  context: { ...SENSOR_VAPE_M5.context, ceilingCallout: ["Ceiling 8'-0\" to 9'-0\" AFF"] } as TypicalSpec["context"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Mount on the ceiling of the room it watches (closet, server room, storage), 8'-0\" to 9'-0\" above the floor, away from vents and the rack exhaust.",
      "2. Grid: screw the mount plate through the tile with the three M4 machine screws, wing nuts and washers. Hard lid: fix the plate to the single-gang ring. Lock the sensor on with its T10 security screw.",
      "3. PoE 802.3af, 4 W. No relay or dry contact output; alerts come from Verkada Command.",
    ],
  },
};

/**
 * The ceiling sensor wirings, named for `plot spec presets`: start any
 * ceiling-mounted PoE sensor (vape, air quality, people counting) here, as a
 * Typical of kind "misc" (family M) with context kind "sensor".
 */
export const SENSOR_PRESETS: readonly { name: string; use: string; spec: TypicalSpec }[] = [
  { name: "Sensor M5", use: "Ceiling PoE sensor (vape, air quality) on one CAT6 run, lay-in tile and hard lid views. Verkada SV23; swap the SNS part for another maker's.", spec: SENSOR_VAPE_M5 },
];
