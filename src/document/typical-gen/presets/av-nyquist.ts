import type { PartSpec, TypicalSpec } from "../types.ts";
import { AV_LEGEND, BACK_CAN, NEXT, SUPPORT_WIRES, TILE_BRIDGE, ceilingSpeaker, speakerLine, tapLands } from "./av-parts.ts";
import { E7010, E7010_POE, E7030, nqAmp } from "./av-nyquist-parts.ts";
import { LENS_CAB, io1522 } from "./lens-parts.ts";

/**
 * Nyquist paging (docs/reference/paging-design.md 5e): V11 a Nyquist amp
 * channel driving one existing 70 V zone, V14 a classroom station on an
 * NQ-E7030 bridge, V15 LENS into Nyquist through an NQ-E7010 contact input.
 */

const SPK = ceilingSpeaker("SPK", "1W");
const SPK2 = ceilingSpeaker("SPK2", "1W", true);
const SPK3 = ceilingSpeaker("SPK3", "2W", true);

export const NQ_ZONE_V11: TypicalSpec = {
  code: "V11",
  title: "Paging Type V11 Detail",
  font: "arial",
  context: {
    kind: "av", ceilingIn: 108, plenumIn: 24,
    views: [{ mount: "tile", caption: "Recessed Ceiling Mounted - Lay-In Tile (Existing Zone)", parts: ["SPK", "CAN", "TB", "WIRE"] }],
    cableCallout: ["18/2 Speaker Cable (U1)", "existing, toned and labeled"],
  },
  deviceOrder: ["AMP", "SPK", "SPK2", "SPK3"],
  parts: [SPK, BACK_CAN, TILE_BRIDGE, SUPPORT_WIRES, SPK2, SPK3, nqAmp(true), { id: "RACK", kind: "mountKit", role: "enclosure", label: "Wall Cabinet", productId: "10U wall cabinet", keyed: false, size: { w: 20, h: 18, d: 17 }, mount: { heightIn: 54, ref: "floor" }, slot: "backboard", face: "both", terminals: [] }],
  cables: [speakerLine("U1", undefined, "ZN-yy-zz")],
  avLines: [{ cable: "U1", from: { part: "AMP", lands: ["CH1+", "CH1-"] }, drops: [SPK, SPK2, SPK3].map((p) => ({ part: p.id, lands: tapLands(p) })), end: NEXT }],
  labelLegend: ["Cable Label:", "yy-Amp Number", "zz-Zone Number"],
  operation: { heading: "Zone Operation", paragraphs: ["Nyquist pages the zone (and every All Call) through amplifier channel 1, bridged at 70 V. The speakers hang in parallel on the line; no end-of-line device."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Head-end swap on existing wire: tone each zone's pair, label it, and confirm it can be reused and its watts before landing it.",
      "2. One bridged channel per 70 V zone. Total taps on the channel shall not exceed 80% of 120 W (96 W).",
      "3. 18/2 (U1) by default. Use 16/2 (U1H) where Bogen's wire loss chart says 18/2 is too long for the zone's watts, or split the zone.",
      "4. Every speaker on the zone uses 70 V taps; never an orange, red or brown (25 V only) lead.",
    ],
  },
};

/** 25 V classroom speaker on its 25 V tap (Orange, 1 W @ 25 V, S86-T725 label), the talkback mic of the station. */
const STATION_SPK: PartSpec = {
  id: "SPK", kind: "speaker", label: "Classroom Speaker", nameLines: ["Classroom Speaker, 25 V", "(Bogen S86T725PG8W)"],
  keyText: "Bogen, 8 in Ceiling Speaker, 25/70 V, S86T725PG8WBR", productId: "Bogen S86T725PG8WBR",
  size: { w: 13, h: 3.25, d: 13 }, mount: { heightIn: 0, ref: "ceiling" }, slot: "ceiling", face: "both",
  // The T725's 25 V taps, on the speaker's terminal strip as Bogen's 25 V table names them (Orange = 1 W @ 25 V).
  terminals: [{ name: "OR", text: "25V 1W", role: "signal" }, { name: "COM", text: "COM", role: "signal" }],
  tapTerminal: "OR", tapText: "Tap: 1 W @ 25 V", tapWatts: 1, within: "CAN",
};

const CALL: PartSpec = {
  id: "CS", kind: "callSwitch", label: "Call-In Switch", nameLines: ["Call-In Switch", "(Bogen CA15C)"],
  keyText: "Bogen, Analog Call-In Switch, CA15C", productId: "Bogen CA15C",
  size: { w: 2.75, h: 4.5, d: 1 }, mount: { heightIn: 48, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  terminals: [{ name: "A", text: "A", role: "relayC", contact: "Call" }, { name: "G", text: "G", role: "relayNO", contact: "Call" }],
  within: "BOX",
};

export const STATION_V14: TypicalSpec = {
  code: "V14",
  title: "Paging Type V14 Detail",
  font: "arial",
  context: {
    kind: "av", ceilingIn: 108, plenumIn: 24,
    views: [
      { mount: "tile", caption: "Classroom Speaker - Lay-In Tile", parts: ["SPK", "CAN", "TB", "WIRE"] },
      { mount: "wall", caption: "Call-In Switch - By the Door", widthIn: 36, parts: ["CS", "BOX"] },
    ],
    cableCallout: ["22/4, 1 Pair Shielded (U5)", "thru J-hooks"],
  },
  deviceOrder: ["BRG", "SPK", "CS"],
  parts: [STATION_SPK, BACK_CAN, TILE_BRIDGE, SUPPORT_WIRES, CALL, { id: "BOX", kind: "mountKit", art: "backBox", label: "Single Gang Box", productId: "Single gang box", byOthers: true, keyed: false, size: { w: 2.25, h: 4, d: 2.125 }, mount: { heightIn: 48, ref: "floor" }, slot: "wall", face: "both", terminals: [] }, E7030, { id: "RACK", kind: "mountKit", role: "enclosure", label: "Wall Cabinet", productId: "10U wall cabinet", keyed: false, size: { w: 20, h: 18, d: 17 }, mount: { heightIn: 54, ref: "floor" }, slot: "backboard", face: "both", terminals: [] }],
  cables: [{ id: "U5", code: "U5", label: "STN-yy-zz", conductors: ["Red", "Black", "White", "Green"].map((color) => ({ color, to: [] })) }],
  avLines: [{ cable: "U5", from: { part: "BRG", lands: ["S1", "S2", "A", "G"] }, drops: [{ part: "SPK", lands: ["OR", "COM", null, null] }, { part: "CS", lands: [null, null, "A", "G"] }] }],
  labelLegend: ["Cable Label:", "yy-Bridge Number", "zz-Port Number"],
  operation: { heading: "Station Operation", paragraphs: ["The office talks to the room and the teacher answers hands-free: the speaker is the microphone (half duplex). Press the call-in switch to call the office: normal, urgent or emergency."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One U5 per station: the speaker on the shielded pair (Red, Black), the call switch on the plain pair (White A, Green G). Ground the drain at the bridge only.",
      "2. All stations at 25 V. Each port takes 40 W at most, each bridge 120 W and 24 stations.",
      "3. Category cable works, but Bogen advises shielded intercom cable where there is noise. Unshielded cable gets a checker warning.",
      "4. Call switch shall be mounted {CS} AFF to center, by the door, unless otherwise noted.",
    ],
  },
};

export const LENS_NYQUIST_V15: TypicalSpec = {
  code: "V15",
  title: "Paging Type V15 Detail",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "backboard", caption: "Paging Wall Cabinet - Elevation", widthIn: 60, parts: ["RACK"] }] },
  deviceOrder: ["LIO", "IO"],
  parts: [{ id: "RACK", kind: "mountKit", role: "enclosure", label: "Wall Cabinet", keyText: "Middle Atlantic, 10U Wall Cabinet, MA-EWR-10-17SD", productId: "Middle Atlantic MA-EWR-10-17SD", size: { w: 20, h: 18, d: 17 }, mount: { heightIn: 54, ref: "floor" }, slot: "backboard", face: "both", terminals: [] }, E7010_POE, LENS_CAB, io1522("LIO", "Paging", ["1C", "1NO"])],
  cables: [{ id: "U3", code: "U3", label: "PA-yy-zz", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] }],
  avLines: [{ cable: "U3", from: { part: "LIO", lands: ["1C", "1NO"] }, drops: [{ part: "IO", lands: ["IN1", "ING"] }] }],
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Port Number"],
  operation: { heading: "Lockdown Page", paragraphs: ["A LENS relay closes NQ-E7010 input 1; the Nyquist routine plays the stored lockdown message to every zone as an emergency all-call, over pages, intercom calls and bells."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Set the Nyquist routine on input 1 to emergency priority. A LENS source on a normal page fails the checker.",
      "2. Dry contact on 18/2 (U3); 22/2 is fine under 500 ft.",
      "3. Option: the NQ-C4000API Routines API license lets InformaCast start the routine over the network, with no wire.",
    ],
  },
};
