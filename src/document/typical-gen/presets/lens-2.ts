import type { PartSpec, Terminal, TypicalSpec } from "../types.ts";
import { BUTTON_BOX_BACK, STOPPER, STROBE_BOX, strobe } from "./lens-devices.ts";
import { LENS2_CAB, LENS2_CAB_KEYED } from "./lens-parts.ts";
import { LENS_LEGEND, ROOM, cable, landed } from "./lens-kit.ts";

/**
 * LENS-2 add-on details (docs/reference/lens-design.md 7, T10 to T12): every
 * field cable lands on the controller's 50-pair split 66 block. Right pairs
 * are the field side: 26/27 lockdown station 1 (button, LED power), 28/29
 * station 2, 37 to 43 strobe circuit A, 44 to 50 strobe circuit B (seven
 * home runs each). The block's labels are read off EDC's demo cabinet
 * (lens-demo-wall.md 2.1).
 */

function block(pairs: readonly { pair: number; words: string; roles: readonly [Terminal["role"], Terminal["role"]] }[]): PartSpec {
  return {
    id: "BLK", kind: "other", label: "66 Block", nameLines: ["66 Punch Block, 50 Pair Split", "(LENS-2 Field Side)"], productId: "66 punch block, 50 pair, split",
    keyed: false, role: "remote", size: { w: 3, h: 10, d: 1.5 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
    terminals: pairs.flatMap(({ pair, words, roles }, i): Terminal[] => [
      { name: `${pair}T`, text: `${pair} T`, strip: words, role: roles[0], ...(i ? { blockStart: true } : {}) },
      { name: `${pair}R`, text: `${pair} R`, role: roles[1] },
    ]),
    within: "CAB",
  };
}

/**
 * The LENS-2 cabinet's boards as EDC's demo wall has them (lens-demo-wall.md
 * 1.1 and 4.3, photos 06, 26, 60): the AL1012ULXB supply top left on the TED1
 * plate, the 50-pair 66 block full height at the right, the DNA-510 announcer
 * and K-202-DVA dialer side by side, the LENS-2 Rev 3 logic board with its two
 * time delay relay cards (TDR1, TDR2), and the 6-way fuse block at the floor.
 * Sizes are read off the photos against the TED1 plate. Each detail draws its
 * own parts bold, the rest thin.
 */
function lens2Layout(bold: "BLK" | "DNA") {
  const b = (id: "BLK" | "DNA", words: string, w: number, h: number) => (bold === id ? { part: id, words, w, h } : { words, w, h });
  return [
    [{ words: "AL1012ULXB", w: 9, h: 4.5 }, b("BLK", "66 Block", 3, 10)],
    [b("DNA", "DNA-510", 6, 4), { words: "K-202-DVA", w: 6, h: 4.5 }],
    [{ words: "LENS-2 Rev 3", w: 9, h: 6 }, { words: "TDR1", w: 1.5, h: 3 }, { words: "TDR2", w: 1.5, h: 3 }, { words: "Fuse Block", w: 4.5, h: 2.5 }],
  ];
}
const LENS2_VIEW = { mount: "cabinet" as const, caption: "LENS-2 Controller - Front Elevation, Door Removed", widthIn: 60, parts: ["CAB"] };

export const LENS_X10: TypicalSpec = landed({
  code: "X10",
  title: "LENS Type X10 Detail",
  font: "arial",
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Recessed Wall Mounted - Interior", widthIn: 48 }, { ...LENS2_VIEW, layout: lens2Layout("BLK") }], cableCallout: ["22/4 Cable (S2)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["LDS", "BLK"],
  parts: [STOPPER, BUTTON_BOX_BACK, LENS2_CAB, block([{ pair: 26, words: "LD BUTTON", roles: ["signal", "signal"] }, { pair: 27, words: "LD POWER", roles: ["source+", "source-"] }])],
  cables: [cable("S2", "S2", ["Red", "White", "Green", "Black"], { label: "LDS-xx-yy" })],
  avLines: [{ cable: "S2", from: { part: "BLK", lands: ["26T", "26R", "27T", "27R"] }, drops: [{ part: "LDS", lands: ["C", "NO", "LED+", "LED-"] }] }],
  labelLegend: LENS_LEGEND,
  operation: { heading: "Lockdown Station Operation", paragraphs: ["Lift the cover and press: the LENS-2 board latches, plays the lockdown message on the PA, dials police and lights the strobes. Reset with the key or the box's Reset button."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One 22/4 (S2): Red and White on right pair 26 \"LD Button\", Green and Black on pair 27 \"LD Power\". A second station uses pairs 28 and 29.",
      "2. No wetting voltage: the LENS-2 board supplies it.",
      "3. Not supervised: LENS is not a listed fire or mass notification panel.",
      "4. Station shall be mounted {LDS} AFF to center of device, unless otherwise noted.",
    ],
  },
});

export const LENS_X11: TypicalSpec = landed({
  code: "X11",
  title: "LENS Type X11 Detail",
  font: "arial",
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Surface Wall Mounted - Interior", widthIn: 48 }, { ...LENS2_VIEW, layout: lens2Layout("BLK") }], cableCallout: ["18/2 Cable (S1)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["STB", "BLK"],
  parts: [strobe(false), STROBE_BOX(false), LENS2_CAB, block([{ pair: 37, words: "STROBES A", roles: ["source+", "source-"] }])],
  cables: [cable("S1", "S1", ["Red", "Black"], { label: "ST-I-xx-yy" })],
  avLines: [{ cable: "S1", from: { part: "BLK", lands: ["37T", "37R"] }, drops: [{ part: "STB", lands: ["+", "-"] }] }],
  labelLegend: LENS_LEGEND,
  operation: { heading: "Strobe Operation", paragraphs: ["The LENS-2 board switches 12 V onto strobe circuit A on a lockdown or Strobes On, through fuse A; Reset turns it off."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One 18/2 (S1) home run per strobe: circuit A on right pairs 37 to 43, circuit B on 44 to 50. Each circuit's 5 A fuse carries six RECT-37 (0.79 A each, Tomar); more strobes go on a LENS Exp-2.",
      "2. Never daisy-chain strobes. Cap the yellow and blue leads at the strobe.",
      "3. Blue lens; never on a fire alarm circuit.",
      "4. Strobe shall be mounted {STB} AFF to center of device, unless otherwise noted.",
    ],
  },
});

const DNA510: PartSpec = {
  id: "DNA", kind: "pagingInterface", label: "Announcer", nameLines: ["Mass Notification Announcer", "(Viking DNA-510)"],
  keyText: "Viking, Mass Notification Announcer, DNA-510", productId: "Viking DNA-510",
  keyed: false, role: "remote", size: { w: 6, h: 4, d: 1.5 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "2", text: "2 AUD OUT −", role: "audioOut" }, { name: "3", text: "3 AUD OUT +", role: "audioOut" },
    { name: "8", text: "8 N.O.", role: "relayNO", contact: "Page", blockStart: true }, { name: "9", text: "9 COM", role: "relayC", contact: "Page" },
    // Its own 13.8 VAC adapter (paging-demo-wall.md 8): the voltage; not wired here, so not drawn.
    { name: "PWR", text: "13.8 VAC Adapter", jack: "cord", role: "mains", blockStart: true },
  ],
  within: "CAB",
};

export const LENS_X12: TypicalSpec = landed({
  code: "X12",
  title: "LENS Type X12 Detail",
  font: "arial",
  context: { kind: "av", ...ROOM, views: [{ ...LENS2_VIEW, layout: lens2Layout("DNA") }] },
  deviceOrder: ["DNA"],
  parts: [LENS2_CAB_KEYED, DNA510],
  cables: [
    cable("AUD", "U4", ["Black", "Red"], { label: "PA-yy-zz", home: "To Paging Head End, Override or Emergency Page Input (By Others)" }),
    cable("RLY", "E1", ["Red", "Black"], { label: "PA-yy-zz", home: "To Paging Head End, Priority Contact Input (By Others)" }),
  ],
  avLines: [
    { cable: "AUD", from: { part: "DNA", lands: ["2", "3"] }, drops: [] },
    { cable: "RLY", from: { part: "DNA", lands: ["8", "9"] }, drops: [] },
  ],
  labelLegend: ["Cable Label:", "yy-Cabinet Number", "zz-Port Number"],
  operation: { heading: "PA Message", paragraphs: ["On a lockdown the DNA-510 closes its page relay into the paging head end's priority input and plays the lockdown message, 600 ohm line level, into its override input: an emergency all-call."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Audio on 22/2 shielded (U4): ground the shield at the head end only.",
      "2. Land the audio on the head end's emergency or override input (PCM2000: OVERRIDE), never a normal page port.",
      "3. LENS IP with Nyquist: no wires here; InformaCast pages Nyquist over the network, or a LENS relay closes an NQ-E7010 input (Paging Type V15).",
    ],
  },
});
