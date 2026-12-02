import type { PartSpec, TypicalSpec } from "../types.ts";
import { backBox, cat6 } from "./av-parts.ts";
import { PCMCPU } from "./av-nyquist-parts.ts";
import { CONVERTER, DIGITAL_CLOCK, DOUBLE, GUARD, IP_CLOCK, NETWORK_REPEATER, REPEATER, analogClock, masterWith, wiredClock } from "./clock-parts.ts";
import { ROOM, cable, landed } from "./lens-kit.ts";
import { CLOCK_Z11, CLOCK_Z12, CLOCK_Z13, CLOCK_Z14, CLOCK_Z15 } from "./clock-primex.ts";

/**
 * EDC's clock typicals, family Z (2026-10-02; docs/reference/clock-design.md
 * 4d): Z1 the master clock head end, Z2 a classroom wireless clock, Z3 a gym
 * clock with its guard, Z4 a two-sided corridor clock, Z5 an IP clock, Z6 a
 * wireless repeater, Z7 a 2-wire run, Z8 the bell tie-in to a PCM2000 that stays, Z9 a wireless digital
 * clock on 120 VAC, Z10 a network repeater on CAT6 for a building the master cannot reach; Z11 to Z13 Primex's
 * Bluetooth clock, its PoE bridge and its Wi-Fi clock, for an engineer who asks for those, and Z14 and Z15 those two
 * clocks behind Primex's wire guard for a gym (clock-primex.ts).
 */

const LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
const WALL = (caption: string, widthIn = 48) => ({ mount: "wall" as const, caption, widthIn });
const REC: PartSpec = { id: "REC", kind: "other", label: "Duplex Receptacle", keyText: "Duplex Receptacle, 120 VAC, on the UPS", productId: "Duplex receptacle", byOthers: true, size: { w: 2.75, h: 4.5, d: 0.5 }, mount: { heightIn: 54, ref: "floor" }, slot: "backboard", face: "both", terminals: [] };
const cord = (id: string, home: string): { id: string; code: string; tickText: string; home: string; conductors: [] } => ({ id, code: "", tickText: "Line Cord", home, conductors: [] });
const base = (code: string): Pick<TypicalSpec, "code" | "title" | "font" | "labelLegend"> => ({ code, title: `Clock Type ${code} Detail`, font: "arial", labelLegend: LEGEND });

export const CLOCK_Z1: TypicalSpec = landed({
  ...base("Z1"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Master Clock - MDF Backboard", widthIn: 48, parts: ["MC", "REC"] }] },
  parts: [masterWith(["ETH", "AC"]), REC],
  cables: [{ ...cat6("A1", "To Network Switch (By Others)", "MC-xx-yy", "MC") }, cord("AC", "To 120 VAC Outlet on the UPS")],
  avLines: [{ cable: "A1", drops: [{ part: "MC", lands: ["ETH"] }] }, { cable: "AC", drops: [{ part: "MC", lands: ["AC"] }] }],
  operation: { heading: "Master Clock", paragraphs: ["The master asks an NTP time server for the time and sends it to every wireless clock on 900 MHz. Each clock passes it on to its neighbors. It changes the clocks for Daylight Saving Time by itself."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. CAT6 (A1) to a switch port: static IP or DHCP reservation, outbound UDP 123 (NTP) open.",
    "2. Plug into a duplex outlet on the UPS within 6 ft. 120 VAC, 0.2 A.",
    "3. Antenna up, outside any metal rack or cabinet; place the master as central in the building as the IT room allows.",
    "4. Bells run from the paging schedule (Nyquist); a PCM2000 that stays takes relay zone 1 (Type Z8).",
    "5. Master shall be mounted with its top 6'-0\" AFF, unless otherwise noted.",
  ] },
});

export const CLOCK_Z2: TypicalSpec = {
  ...base("Z2"),
  context: { kind: "av", ...ROOM, views: [WALL("Classroom Wall - Elevation")] },
  parts: [analogClock("CLK", 16, 96)],
  cables: [], avLines: [],
  operation: { heading: "Clock Operation", paragraphs: ["Battery clock: it listens to the master every two hours and sets itself. No cable."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. One clock per classroom, office and support room, where the teacher and the class both see it. None in toilets, closets, janitor or mechanical rooms.",
    "2. Two D cells, about 5 years. Keep clear of the speaker, the thermostat and the door swing; not over the projector screen.",
    "3. Clock shall be mounted {CLK} AFF to center, or 12 in above the door head on the door wall, unless otherwise noted.",
  ] },
};

export const CLOCK_Z3: TypicalSpec = {
  ...base("Z3"),
  context: { kind: "av", ...ROOM, ceilingIn: 240, views: [{ ...WALL("Gym Wall - Elevation", 60) }] },
  parts: [analogClock("CLK", 16, 120), GUARD],
  cables: [], avLines: [],
  operation: { heading: "Clock Operation", paragraphs: ["Battery clock behind a steel wire guard: no cable."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Every gym, multipurpose and locker room clock gets a wire guard (Sapling SAG-1200; SDG-2017 for digital clocks).",
    "2. One clock on each main wall the players and bleachers face. Not behind a basketball hoop.",
    "3. Clock shall be mounted {CLK} AFF to center, above the wall padding, unless otherwise noted.",
  ] },
};

export const CLOCK_Z4: TypicalSpec = {
  ...base("Z4"),
  context: { kind: "av", ...ROOM, views: [WALL("Corridor Wall - Elevation")] },
  parts: [DOUBLE],
  cables: [], avLines: [],
  operation: { heading: "Clock Operation", paragraphs: ["Two battery clocks back to back on a wall arm, read from both directions of the corridor."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Lowest edge 7'-0\" AFF or higher. It sticks out about 7 in, so ADA 307.2 needs 6'-8\" at least.",
    "2. At corridor turns and main crossings. None by default; add on request.",
    "3. Clock shall be mounted {DBL} AFF to center, unless otherwise noted.",
  ] },
};

export const CLOCK_Z5: TypicalSpec = landed({
  ...base("Z5"),
  context: { kind: "av", ...ROOM, views: [WALL("Classroom Wall - Elevation")], cableCallout: ["CAT6 Cable (A1)", "thru J-hooks or 3/4\" conduit"] },
  parts: [IP_CLOCK, backBox("BOX", "Single Gang Box", 96, { w: 2.25, h: 4, d: 2.125 })],
  cables: [cat6("A1", "To PoE Switch (By Others)", "CP-xx-yy", "CLK")],
  avLines: [{ cable: "A1", drops: [{ part: "CLK", lands: ["ETH"] }], outlet: true }],
  operation: { heading: "Clock Operation", paragraphs: ["The clock asks the school's NTP server (or the master) for the time over the network."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. One CAT6 drop per face; a two-sided IP clock takes two.",
    "2. PoE 802.3af Class 1: budget 4 W at the switch.",
    "3. Clock shall be mounted {CLK} AFF to center, unless otherwise noted.",
  ] },
});

export const CLOCK_Z6: TypicalSpec = landed({
  ...base("Z6"),
  context: { kind: "av", ...ROOM, views: [WALL("Far Wing Wall - Elevation")] },
  parts: [REPEATER],
  cables: [cord("AC", "To 120 VAC Outlet (Electrician)")],
  avLines: [{ cable: "AC", drops: [{ part: "RPT", lands: ["AC"] }] }],
  operation: { heading: "Repeater", paragraphs: ["The repeater hears the master and sends the time on to clocks the master cannot reach."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Place it at the far side of the building from the master, or in a separate wing; a separate building takes a network repeater on CAT6.",
    "2. Antenna up. 120 VAC outlet within reach of its cord.",
    "3. Repeater shall be mounted {RPT} AFF to center, unless otherwise noted.",
  ] },
});

const C1 = wiredClock("CLK");

export const CLOCK_Z7: TypicalSpec = landed({
  ...base("Z7"),
  context: { kind: "av", ...ROOM, views: [WALL("Classroom Wall - Elevation")], cableCallout: ["18/2 Cable (Y1)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["CB", "CLK"],
  labelLegend: ["Cable Label:", "xx-Floor", "yy-Clock"],
  parts: [{ ...CONVERTER, role: "remote", keyed: true }, C1, backBox("BOX", "Single Gang Box", 96, { w: 2.25, h: 4, d: 2.125 })],
  cables: [cable("Y1", "Y1", ["Red", "Black"], { label: "CL-xx-yy" })],
  avLines: [{ cable: "Y1", from: { part: "CB", lands: ["R1+", "R1-"] }, drops: [{ part: "CLK", lands: ["+", "-"] }], end: "To Next Clock" }],
  operation: { heading: "Clock Operation", paragraphs: ["The converter box puts power and the time on one pair; the clocks hang on it in a daisy chain."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Reuse the existing clock wire: 18/2 (Y1) stranded, 14/2 (Y2) for long runs, as Sapling's calculator says.",
    "2. Up to 3 runs per converter box, 5.5 A in all at ±24 VDC. Analog and digital clocks can share a run.",
    "3. Clock shall be mounted {CLK} AFF to center, unless otherwise noted.",
  ] },
});

export const CLOCK_Z8: TypicalSpec = landed({
  ...base("Z8"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Master Clock - MDF Backboard", widthIn: 48, parts: ["MC"] }] },
  deviceOrder: ["MC", "CPU"],
  parts: [masterWith(["R1C", "R1NO", "AC"]), PCMCPU],
  cables: [cable("U3", "U3", ["Red", "Black"], { label: "BELL-yy-zz" })],
  avLines: [{ cable: "U3", from: { part: "MC", lands: ["R1C", "R1NO"] }, drops: [{ part: "CPU", lands: ["EMSC", "GND"] }] }],
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Zone Number"],
  operation: { heading: "Class Change Tone", paragraphs: ["On each bell event in the master's schedule, relay zone 1 closes the PCM2000's EM/SC input, which plays the class change tone to its zones."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Only where an old PCM2000 stays. With Nyquist or Algo paging, the paging system runs the bells, so the detail draws no relay cable.",
    "2. One 18/2 (U3) in the head-end rack. Dry contact: the master's relays take 115 VAC 8 A at most.",
  ] },
});

export const CLOCK_Z9: TypicalSpec = landed({
  ...base("Z9"),
  context: { kind: "av", ...ROOM, views: [WALL("Classroom Wall - Elevation")] },
  parts: [DIGITAL_CLOCK],
  cables: [cord("AC", "To 120 VAC Feed Behind the Clock (Electrician)")],
  avLines: [{ cable: "AC", drops: [{ part: "CLK", lands: ["AC"] }] }],
  operation: { heading: "Clock Operation", paragraphs: ["The clock hears the master (or a repeater) on 900 MHz and sets itself. It runs on 120 VAC and passes the time on to its neighbors."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. No battery model: the electrician brings a 120 VAC outlet or a box with a 120 V feed behind the clock. 45 mA at 115 VAC.",
    "2. Gym, multipurpose and locker room clocks get a wire guard (Sapling SDG-2017).",
    "3. Clock shall be mounted {CLK} AFF to center, unless otherwise noted.",
  ] },
});

export const CLOCK_Z10: TypicalSpec = landed({
  ...base("Z10"),
  context: { kind: "av", ...ROOM, views: [WALL("Second Building Wall - Elevation")], cableCallout: ["CAT6 Cable (A1)", "thru J-hooks or 3/4\" conduit"] },
  parts: [NETWORK_REPEATER],
  cables: [cat6("A1", "To Network Switch (By Others)", "RPT-xx-yy", "RPT"), cord("AC", "To 120 VAC Outlet (Electrician)")],
  avLines: [{ cable: "A1", drops: [{ part: "RPT", lands: ["ETH"] }] }, { cable: "AC", drops: [{ part: "RPT", lands: ["AC"] }] }],
  operation: { heading: "Network Repeater", paragraphs: ["The repeater gets the time from the master over the network and sends it on 900 MHz to the clocks in its building."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. One per building the master's radio cannot reach, on the same network as the master. CAT6 (A1) to a switch port.",
    "2. Indoors only. Antenna up, near the middle of the building. 120 VAC outlet within reach of its cord.",
    "3. Repeater shall be mounted {RPT} AFF to center, unless otherwise noted.",
  ] },
});

export const CLOCK_TYPICALS: readonly TypicalSpec[] = [CLOCK_Z1, CLOCK_Z2, CLOCK_Z3, CLOCK_Z4, CLOCK_Z5, CLOCK_Z6, CLOCK_Z7, CLOCK_Z8, CLOCK_Z9, CLOCK_Z10, CLOCK_Z11, CLOCK_Z12, CLOCK_Z13, CLOCK_Z14, CLOCK_Z15];
