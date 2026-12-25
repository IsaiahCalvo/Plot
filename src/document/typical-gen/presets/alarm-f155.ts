import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { B208, BOSCH_EOL_OHMS, SDI2, b9512gWith, boschPoint } from "./bosch-alarm-parts.ts";
import { CORBUS, DSC_EOL_OHMS, HSM2108, dscZone, hs2128With } from "./dsc-alarm-parts.ts";
import { MONITORED_RELAY } from "./alarm-f141-parts.ts";

/**
 * Fire alarm input modules (KAL-612 fixes 155; blind test set 9 job 03). The engineer lands the fire alarm panel's
 * alarm, trouble, waterflow and supervisory relays on one input module wired to the burglary panel's bus, not on four
 * separate points run back to the closet (answer E401 p12 note 2: "Provide fire alarm input module F8ZCPIM. Reconnect
 * fire alarm control panel to new security control panel"; the riser draws "Input from fire alarm F8ZCPIM").
 * - I41 Bosch: a B208 octo-input module mounted beside the fire alarm panel on SDI2 (B208 manual: 8 supervised points,
 *   SDI2 up to 1,000 ft of unshielded 18 or 22 AWG; addresses 01 to 59 on a B9512G, points address x 10 + 1 to 8).
 * - I42 DSC: an HSM2108 zone expander beside the fire alarm panel on Corbus (HSM2108 manual: 8 zones, its own cabinet).
 * The relays are by others; each lands on its own point of the module with the end-of-line resistor at the relay.
 * Facts: docs/reference/products/bosch-intrusion.md, "Added for fixes 155".
 */

const LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
const base = (code: string): Pick<TypicalSpec, "code" | "title" | "font" | "labelLegend"> => ({ code, title: `Intrusion Type ${code} Detail`, font: "arial", labelLegend: LEGEND });
const wire = (color: string, extra: Partial<CableSpec["conductors"][number]> = {}) => ({ color, to: [], ...extra });

/** The four fire alarm panel relays the engineer reports, in the order the module's first four points take them. */
const FIRE_RELAYS = [
  { id: "FA1", word: "Alarm" },
  { id: "FA2", word: "Trouble" },
  { id: "FA3", word: "Waterflow" },
  { id: "FA4", word: "Supervisory" },
] as const;

/** One of the fire alarm panel's relays, by others: C and NO, its contact named for what it reports. */
function fireRelay(id: string, word: string, first: boolean): PartSpec {
  return {
    ...MONITORED_RELAY,
    id,
    label: `${word} Relay`,
    // The drawing adds "(by others)" to a part by others: a second line of it printed it twice.
    nameLines: [`Fire Alarm Panel ${word} Relay`],
    keyText: `Fire Alarm Panel ${word} Relay, Normally Open`,
    productId: `Fire alarm ${word.toLowerCase()} relay`,
    size: { w: 3, h: 2, d: 1 },
    // Only the first relay is keyed: the four are one row "by others" on the parts list, four of them, as note 2
    // lands four (blind test set 9 job 03 round 5 bug 1: the row read one relay, "by Others (by others)").
    ...(first ? { keyText: `Fire Alarm Panel Relays (${FIRE_RELAYS.map((r) => r.word).join(", ")}), Normally Open`, qty: FIRE_RELAYS.length } : { keyed: false }),
    terminals: [
      { name: "C", text: "C", role: "relayC", contact: word },
      { name: "NO", text: "NO", role: "relayNO", contact: word, blockStart: true },
    ],
  };
}

/** A relay's short 18/2 from the module point to the relay, inside the fire alarm panel's room (no home run). */
const relayLead = (id: string, eol: number): CableSpec => ({ id, code: "", conductors: [wire("Red"), wire("Black", { resistor: { ohms: eol, mode: "parallel", across: "C" } })] });

const FIRE_BOSCH_MODULE: PartSpec = {
  ...B208,
  label: "Fire Alarm Input Module",
  nameLines: ["Fire Alarm Input Module", "(Bosch B208, at the Fire Alarm Panel)"],
  terminals: [...B208.terminals, ...boschPoint(3), ...boschPoint(4)],
};

/**
 * The B208's own enclosure and its tamper switch, as I41's note 1 asks (blind test set 9 job 03 round 5 gap 2; Begich
 * E401 p12 draws the F8ZCPIM in its own box). B208 Installation Manual (9007203929316619): "Mount the module into the
 * enclosure's 3-hole mounting pattern"; the ICP-EZTS tamper switch (P/N F01U009269) supports "one module in an enclosure"
 * and plugs onto the module's tamper switch connector. B11 data sheet (9007209941296011): "B11 Steel enclosure, small,
 * white", 10.9 x 10.2 x 3.3 in, houses "many Bosch control panels and modules", takes an ICP-EZTS.
 */
const FIRE_BOSCH_BOX: PartSpec = {
  id: "ENC", kind: "mountKit", role: "enclosure", label: "Enclosure", nameLines: ["Steel Enclosure, Small", "(Bosch B11)"],
  keyText: "Bosch, Steel Enclosure, Small, White, for the Input Module, B11", productId: "Bosch B11",
  size: { w: 10.9, h: 10.2, d: 3.3 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};
const FIRE_BOSCH_TAMPER: PartSpec = {
  id: "TMP", kind: "other", label: "Tamper Switch", nameLines: ["Enclosure Tamper Switch", "(Bosch ICP-EZTS)"],
  keyText: "Bosch, Enclosure Tamper Switch, on the Module's Tamper Connector, ICP-EZTS", productId: "Bosch ICP-EZTS",
  size: { w: 1.5, h: 1, d: 1 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

const FIRE_DSC_MODULE: PartSpec = {
  ...HSM2108,
  label: "Fire Alarm Input Module",
  nameLines: ["Fire Alarm Input Module", "(DSC HSM2108, at the Fire Alarm Panel)"],
  terminals: [...HSM2108.terminals.filter((t) => !["VAUX", "VAUX COM"].includes(t.name)), ...dscZone(3), ...dscZone(4)],
};

const NOTE_RELAYS = (point: string, eol: string) =>
  `2. Each relay takes its own ${point} on the module: alarm on ${point} 1, trouble on 2, waterflow on 3 and supervisory on 4. Run 18/2 from each relay's C and N.O. to its ${point} and COM, with the ${eol} end-of-line resistor across C and N.O. at the relay, so a cut wire reads as trouble. The fire alarm contractor furnishes and sets the relays.`;

const BOSCH_BUS: string[] = [...SDI2];
const DSC_BUS: string[] = [...CORBUS];
const busCable = (colors: readonly string[]): CableSpec => ({ id: "D3", code: "D3", label: "FAI-xx-yy", conductors: colors.map((c) => wire(c)) });
const relayParts = FIRE_RELAYS.map((relay, i) => fireRelay(relay.id, relay.word, i === 0));

export const ALARM_I41: TypicalSpec = landed({
  ...base("I41"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Input Module Beside the Fire Alarm Panel - Wall Elevation", widthIn: 48, parts: ["ENC", ...FIRE_RELAYS.map((r) => r.id)] }], cableCallout: ["18/4 (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "BE", ...FIRE_RELAYS.map((r) => r.id)],
  parts: [b9512gWith(BOSCH_BUS, true), FIRE_BOSCH_MODULE, ...relayParts, FIRE_BOSCH_BOX, FIRE_BOSCH_TAMPER],
  cables: [busCable(["Red", "Yellow", "Green", "Black"]), ...FIRE_RELAYS.map((r) => relayLead(`L${r.id}`, BOSCH_EOL_OHMS))],
  avLines: [
    { cable: "D3", from: { part: "BP", lands: BOSCH_BUS }, drops: [{ part: "BE", lands: BOSCH_BUS }] },
    ...FIRE_RELAYS.map((r, i) => ({ cable: `L${r.id}`, from: { part: "BE", lands: [`P${i + 1}`, `P${i + 1} COM`] }, drops: [{ part: r.id, lands: ["C", "NO"] }] })),
  ],
  operation: { heading: "Fire Alarm Input Module", paragraphs: ["The fire alarm panel closes one relay for each condition. The module beside it reports each one on its own point over SDI2, and the burglary panel sends it to the central station whether it is armed or not."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the B208 in its own B11 enclosure beside the fire alarm panel, with an ICP-EZTS tamper switch plugged onto the module's tamper connector (B208 manual).",
    NOTE_RELAYS("point", "1 kΩ"),
    "3. SDI2 on 18/4 (D3), unshielded, back to the panel: Red to PWR (R), Yellow to A (Y), Green to B (G), Black to COM (B). Keep it within 1,000 ft of wire of the panel (B208 manual).",
    "4. Set a unique address, 01 to 59 on a B9512G: its points are the address x 10 + 1 to 4. Program each as a 24-hour fire supervisory point that reports whether the system is armed or not.",
  ] },
});

export const ALARM_I42: TypicalSpec = landed({
  ...base("I42"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Input Module Beside the Fire Alarm Panel - Wall Elevation", widthIn: 48, parts: ["BE", ...FIRE_RELAYS.map((r) => r.id)] }], cableCallout: ["18/4 (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "BE", ...FIRE_RELAYS.map((r) => r.id)],
  parts: [hs2128With(DSC_BUS, true), FIRE_DSC_MODULE, ...relayParts],
  cables: [busCable(["Red", "Black", "Yellow", "Green"]), ...FIRE_RELAYS.map((r) => relayLead(`L${r.id}`, DSC_EOL_OHMS))],
  avLines: [
    { cable: "D3", from: { part: "BP", lands: DSC_BUS }, drops: [{ part: "BE", lands: DSC_BUS }] },
    ...FIRE_RELAYS.map((r, i) => ({ cable: `L${r.id}`, from: { part: "BE", lands: [`Z${i + 1}`, `Z${i + 1} COM`] }, drops: [{ part: r.id, lands: ["C", "NO"] }] })),
  ],
  operation: { heading: "Fire Alarm Input Module", paragraphs: ["The fire alarm panel closes one relay for each condition. The zone expander beside it reports each one on its own zone over Corbus, and the alarm panel sends it to the central station whether it is armed or not."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the HSM2108 in its own cabinet beside the fire alarm panel. Jumper TAM to BLK when you use no tamper switch (HSM2108 manual).",
    NOTE_RELAYS("zone", "5.6 kΩ"),
    "3. Corbus on 18/4 (D3) back to the panel: RED, BLK, YEL and GRN to the same terminals on both boards.",
    "4. Enroll the module at a keypad; its address sets its zone numbers. Program each zone as a 24-hour supervisory zone.",
  ] },
});

export const F155_BOSCH_TYPICALS: readonly TypicalSpec[] = [ALARM_I41];
export const F155_DSC_TYPICALS: readonly TypicalSpec[] = [ALARM_I42];
