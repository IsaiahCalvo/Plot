import type { PartSpec, TypicalSpec } from "../types.ts";
import { backBox, cat6 } from "./av-parts.ts";
import { ROOM, landed } from "./lens-kit.ts";

/**
 * Bluetooth and Wi-Fi clocks (blind test set 9 job 02, Baxter ES, E504 wireless clock one-line: "Clock Bluetooth hub,
 * typ." on a PoE switch, clocks that "utilize Bluetooth infrastructure to synchronize with server", and "there is an
 * option to use WiFi clocks, in which case Bluetooth modules will not be required"). The engineer names no maker; Plot
 * draws Primex's, the maker that sells both kinds on one OneVue server:
 * - Primex Sync Bluetooth Bridge, part 141-000001 (primexinc.com/products/bluetooth-bridge). Specifications (Primex
 *   support, "Specifications: Bluetooth Bridge"): IEEE 802.3af PoE, also a 100-240 VAC adapter; wall or surface mount;
 *   indoor only; 4.7 x 3.7 x 1.3 in. It takes NTP time over the LAN and sends it on a Bluetooth Low Energy mesh.
 * - Primex Bluetooth FAQ: "one Bridge per floor in multi-level facilities", "One bridge can cover a network of several
 *   hundred clocks (200-250)", bridge to the first clock about 100 ft, clock to clock about 50 ft through one wall,
 *   "Up to a 5 year clock battery life".
 * - Bluetooth analog clock, white plastic, 12 in, battery: 142-DC110W01 (Primex Bluetooth clock collection).
 * - Wi-Fi analog clock, plastic, battery (Primex Wi-Fi clock collection): it joins the school's Wi-Fi and needs no
 *   bridge. Primex's page prints no part number for it.
 * - Wire guard for a gym clock (KAL-612 fixes 148, Baxter ES bug 1: a CWG typed Primex stayed on Sapling's Z3 and its
 *   SAG-1200): Primex Accessories sheet (primexinc.com, read 2026-12-02), part 100-000345 "Sync 18" X 18" Analog Clock
 *   Wire Guard (for 12.5" and 16" clock)", 18 in square, 3 in deep. Z14 and Z15 are Z11 and Z13 behind that guard, as
 *   Sapling's Z3 is Z2 behind its SAG-1200.
 */

const LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
const base = (code: string): Pick<TypicalSpec, "code" | "title" | "font" | "labelLegend"> => ({ code, title: `Clock Type ${code} Detail`, font: "arial", labelLegend: LEGEND });
const WALL = (caption: string) => ({ mount: "wall" as const, caption, widthIn: 48 });

export const BLUETOOTH_CLOCK: PartSpec = {
  id: "CLK", kind: "other", label: "Bluetooth Clock, 12 in", nameLines: ["Bluetooth Clock, 12 in", "(Primex 142-DC110W01, Battery)"],
  keyText: "Primex, Sync Bluetooth Analog Clock, 12 in, White, Battery, 142-DC110W01", productId: "Primex 142-DC110W01",
  size: { w: 12, h: 12, d: 2 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true, terminals: [],
};

export const WIFI_CLOCK: PartSpec = {
  id: "CLK", kind: "other", label: "Wi-Fi Clock, 12.5 in", nameLines: ["Wi-Fi Clock, 12.5 in", "(Primex Sync, Battery)"],
  keyText: "Primex, Sync Wi-Fi Analog Clock, 12.5 in, Plastic Frame, Battery, Wi-Fi Analog Clock", productId: "Primex Wi-Fi Analog Clock",
  size: { w: 12.5, h: 12.5, d: 2 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true, terminals: [],
};

/** Primex 100-000345, drawn over the clock as Sapling's guard is (clock-parts.ts GUARD). */
export const PRIMEX_GUARD: PartSpec = {
  id: "GRD", kind: "mountKit", art: "guard", within: "CLK", label: "Wire Guard", keyText: "Primex, Sync Analog Clock Wire Guard, 18 x 18 in, for 12.5 in and 16 in Clocks, 100-000345", productId: "Primex 100-000345",
  size: { w: 18, h: 18, d: 3 }, mount: { heightIn: 120, ref: "floor" }, slot: "wall", face: "both", terminals: [],
};

export const BLUETOOTH_BRIDGE: PartSpec = {
  id: "BRG", kind: "other", label: "Bluetooth Bridge", nameLines: ["Clock Bluetooth Bridge", "(Primex 141-000001, PoE)"],
  keyText: "Primex, Sync Bluetooth Bridge, PoE, 141-000001", productId: "Primex 141-000001",
  size: { w: 3.7, h: 4.7, d: 1.3 }, mount: { heightIn: 100, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  poe: { class: 0, watts: 15.4 },
  terminals: [{ name: "ETH", text: "RJ45 (PoE)", jack: "rj45", role: "data" }],
};

export const CLOCK_Z11: TypicalSpec = {
  ...base("Z11"),
  context: { kind: "av", ...ROOM, views: [WALL("Classroom Wall - Elevation")] },
  parts: [BLUETOOTH_CLOCK],
  cables: [], avLines: [],
  operation: { heading: "Clock Operation", paragraphs: ["Battery clock: it takes the time from the Bluetooth bridge, clock to clock, and sets itself. No cable."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. One Bluetooth bridge (Type Z12) per floor of each building. The clocks pass the time on to each other, about 50 ft apart through one wall.",
    "2. Battery, about 5 years. Keep clear of the speaker, the thermostat and the door swing.",
    "3. Clock shall be mounted {CLK} AFF to center, unless otherwise noted.",
  ] },
};

export const CLOCK_Z12: TypicalSpec = landed({
  ...base("Z12"),
  context: { kind: "av", ...ROOM, views: [WALL("Corridor Wall - Elevation")], cableCallout: ["CAT6 Cable (A1)", "thru J-hooks or 3/4\" conduit"] },
  // The CAT6 comes out of a single-gang box behind the bridge (by others), as for any PoE device on a wall.
  parts: [BLUETOOTH_BRIDGE, backBox("BOX", "Single-Gang Box", 100, { w: 2, h: 4, d: 2.5 })],
  cables: [cat6("A1", "To PoE Switch (By Others)", "CBH-xx-yy", "BRG")],
  avLines: [{ cable: "A1", drops: [{ part: "BRG", lands: ["ETH"] }] }],
  operation: { heading: "Bluetooth Bridge", paragraphs: ["The bridge gets the time from the school's NTP server over the network and sends it to the clocks on a Bluetooth mesh. It reports each clock's status to the clock server."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. CAT6 (A1) to a PoE switch port (802.3af). Outbound NTP (UDP 123) and the clock server open on its VLAN.",
    "2. One per floor of each building, near the middle of the floor. Indoors only, on a wall or above the ceiling within 100 ft of the first clock.",
    "3. Bridge shall be mounted {BRG} AFF to center, unless otherwise noted.",
  ] },
});

export const CLOCK_Z13: TypicalSpec = {
  ...base("Z13"),
  context: { kind: "av", ...ROOM, views: [WALL("Classroom Wall - Elevation")] },
  parts: [WIFI_CLOCK],
  cables: [], avLines: [],
  operation: { heading: "Clock Operation", paragraphs: ["Battery clock: it joins the school's Wi-Fi and takes the time from the clock server. No bridge and no cable."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. The owner's IT gives each clock a Wi-Fi network and opens NTP (UDP 123) and the clock server to it.",
    "2. Check the Wi-Fi signal at each clock before you hang it.",
    "3. Clock shall be mounted {CLK} AFF to center, unless otherwise noted.",
  ] },
};

/** A gym clock's view: the clock 10'-0" to center, above the wall padding, as Sapling's Z3 hangs it (clock.ts). */
const GYM_WALL = { mount: "wall" as const, caption: "Gym Wall - Elevation", widthIn: 60 };
const GUARD_NOTE = "Every gym, multipurpose and locker room clock gets a wire guard (Primex 100-000345).";

export const CLOCK_Z14: TypicalSpec = {
  ...base("Z14"),
  context: { kind: "av", ...ROOM, ceilingIn: 240, views: [GYM_WALL] },
  parts: [{ ...BLUETOOTH_CLOCK, mount: { heightIn: 120, ref: "floor" } }, PRIMEX_GUARD],
  cables: [], avLines: [],
  operation: { heading: "Clock Operation", paragraphs: ["Battery clock behind a steel wire guard: it takes the time from the Bluetooth bridge, clock to clock. No cable."] },
  notes: { heading: "Notes:", paragraphs: [
    `1. ${GUARD_NOTE} One Bluetooth bridge (Type Z12) per floor of each building.`,
    "2. One clock on each main wall the players and bleachers face. Not behind a basketball hoop.",
    "3. Clock shall be mounted {CLK} AFF to center, above the wall padding, unless otherwise noted.",
  ] },
};

export const CLOCK_Z15: TypicalSpec = {
  ...base("Z15"),
  context: { kind: "av", ...ROOM, ceilingIn: 240, views: [GYM_WALL] },
  parts: [{ ...WIFI_CLOCK, mount: { heightIn: 120, ref: "floor" } }, PRIMEX_GUARD],
  cables: [], avLines: [],
  operation: { heading: "Clock Operation", paragraphs: ["Battery clock behind a steel wire guard: it joins the school's Wi-Fi and takes the time from the clock server. No bridge and no cable."] },
  notes: { heading: "Notes:", paragraphs: [
    `1. ${GUARD_NOTE} Check the Wi-Fi signal at the clock before you hang it.`,
    "2. One clock on each main wall the players and bleachers face. Not behind a basketball hoop.",
    "3. Clock shall be mounted {CLK} AFF to center, above the wall padding, unless otherwise noted.",
  ] },
};
