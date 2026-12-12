import type { TypicalSpec } from "../types.ts";
import { cat6 } from "./av-parts.ts";
import { BUTTON_BOX_BACK, IP_BUTTON, STOPPER, buttonBox } from "./lens-devices.ts";
import { LENS_CAB, fuseBlock, io1522 } from "./lens-parts.ts";
import { LENS_LEGEND, ROOM, boardWire, cable, fieldStrip, jump, landed, stripRun, switchedOn } from "./lens-kit.ts";

/**
 * LENS inputs (docs/reference/lens-design.md 7): X1 the IP lockdown button,
 * X2 a wired Stopper on an IP-1522LR, X3 the 2-button box, X4 the 4-button box.
 * An IP-1522LR input is optically isolated (4 to 26 VDC), so every dry button
 * is wetted from the module's Vout and its In− is tied to Gnd on the module.
 */

const WALL = { mount: "wall" as const, caption: "Recessed Wall Mounted - Interior", widthIn: 48 };

export const LENS_X1: TypicalSpec = landed({
  code: "X1",
  title: "LENS Type X1 Detail",
  font: "arial",
  context: { kind: "av", ...ROOM, views: [WALL], cableCallout: ["CAT6 Cable (A1)", "own PoE switch port"] },
  parts: [IP_BUTTON, BUTTON_BOX_BACK],
  cables: [cat6("A1", "To PoE Switch, Own Port (By Others)", "LDB-xx-yy", "LDB")],
  avLines: [{ cable: "A1", drops: [{ part: "LDB", lands: ["ETHERNET"] }], outlet: true }],
  labelLegend: LENS_LEGEND,
  operation: { heading: "Lockdown Button Operation", paragraphs: ["Lift the cover and press: the button calls InformaCast, which starts the Lockdown scenario (pages, phones, the 911 call, strobes and signs)."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Lockdown buttons are PoE and need their own CAT6 run and switch port. Do not share the run or the port with cameras or access control.",
      "2. CAT6 runs stop at 295 ft from the switch: the 328 ft (100 m) channel less the patch cords.",
      "3. Button shall be mounted {LDB} AFF to center of device, unless otherwise noted.",
    ],
  },
});

const x2Run = stripRun({
  strip: "TS",
  cable: cable("S2", "S2", ["Red", "White", "Green", "Black"], { label: "LDS-xx-yy" }),
  device: { part: "LDS", lands: ["C", "NO", "LED+", "LED-"] },
  routes: [["IO", "Vout"], ["IO", "In1+"], ["IO2", "1NO"], ["FB", "V2-"]],
});
const x2Feed = boardWire("F12", ["Red"], ["FB", ["V2+"]], ["IO2", ["1C"]]);

export const LENS_X2: TypicalSpec = landed({
  code: "X2",
  title: "LENS Type X2 Detail",
  font: "arial",
  context: { kind: "av", ...ROOM, views: [WALL], cableCallout: ["22/4 Cable (S2)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["LDS", "TS", "IO", "IO2", "FB"],
  parts: [STOPPER, BUTTON_BOX_BACK, LENS_CAB, fieldStrip("TS", 4), io1522("IO", "Lockdown", ["Vout", "Gnd", "In1+", "In1-"]), io1522("IO2", "Reset and Strobes", ["1C", "1NO"]), fuseBlock([2])],
  cables: [...x2Run.cables, x2Feed.cable],
  avLines: [...x2Run.avLines, x2Feed.line],
  jumpers: [jump("IO", "Gnd", "IO", "In1-")],
  labelLegend: LENS_LEGEND,
  operation: { heading: "Lockdown Station Operation", paragraphs: ["Lift the cover and press: the contact wets In1 of the \"Lockdown\" I/O module and InformaCast starts the Lockdown scenario. The station's LED lights while the strobes are on. Reset with the key."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One 22/4 (S2): Red and White are the push contact, Green and Black the LED. The LED rides strobe circuit A after its relay, so it lights only in a lockdown.",
      "2. The I/O input needs 4 to 26 VDC: wet it from Vout and jumper Gnd to In1−.",
      "3. Never land the LED pair on an I/O input or on the ATS integrator.",
      "4. Not supervised: LENS is not a listed fire or mass notification panel.",
      "5. Station shall be mounted {LDS} AFF to center of device, unless otherwise noted.",
    ],
  },
  circuitExceptions: [switchedOn("LDS", "LED+", "The station's LED")],
});

function boxTypical(four: boolean): TypicalSpec {
  const keys = four ? ["EV", "SH", "SO", "RS"] : ["SO", "RS"];
  const ios = ["Vout", "Gnd", "In1+", "In1-", "In2+", "In2-"];
  const colors = four ? ["Red", "White", "Green", "Blue", "Yellow", "Black"] : ["Red", "White", "Green", "Black"];
  const inputs: [string, string][] = four ? [["IO3", "In1+"], ["IO3", "In2+"], ["IO", "In1+"], ["IO", "In2+"]] : [["IO", "In1+"], ["IO", "In2+"]];
  const run = stripRun({
    strip: "TS",
    cable: cable("BOX", four ? "S3" : "S2", colors, { label: "BB-xx-yy" }),
    device: { part: "BB", lands: [`${keys[0]} C`, ...keys.map((k) => `${k} NO`), "SPARE"] },
    routes: [["IO", "Vout"], ...inputs, null],
  });
  const wet: ReturnType<typeof boardWire>[] = [];
  const code = four ? "X4" : "X3";
  return landed({
    code,
    title: `LENS Type ${code} Detail`,
    font: "arial",
    context: { kind: "av", ...ROOM, views: [{ ...WALL, caption: "Surface Wall Mounted - Interior" }], cableCallout: [four ? "22/6 Cable (S3)" : "22/4 Cable (S2)", "thru J-hooks or 3/4\" conduit"] },
    deviceOrder: ["BB", "TS", "IO", ...(four ? ["IO3"] : [])],
    parts: [buttonBox(four), LENS_CAB, fieldStrip("TS", colors.length), io1522("IO", "Reset and Strobes", ios), ...(four ? [io1522("IO3", "Evacuate and Shelter", ios.filter((t) => t !== "Vout"))] : [])],
    cables: [...run.cables, ...wet.map((w) => w.cable)],
    avLines: [...run.avLines, ...wet.map((w) => w.line)],
    jumpers: [
      jump("IO", "Gnd", "IO", "In1-"), jump("IO", "In1-", "IO", "In2-"),
      ...(four ? [jump("IO3", "Gnd", "IO3", "In1-"), jump("IO3", "In1-", "IO3", "In2-")] : []),
      ...keys.slice(1).map((k, i) => jump("BB", `${keys[i]} C`, "BB", `${k} C`)),
    ],
    labelLegend: LENS_LEGEND,
    operation: {
      heading: "Button Box Operation",
      paragraphs: [four
        ? "Evacuate and Shelter in Place each start their own InformaCast scenario. Strobes On lights the strobes with no message, for a live announcement. Reset ends the scenario and turns the strobes off."
        : "Strobes On lights the strobes with no message, for a live announcement. Reset ends the scenario and turns the strobes off."],
    },
    notes: {
      heading: "Notes:",
      paragraphs: [
        `1. One ${four ? "22/6 (S3)" : "22/4 (S2)"}: Red wets every button common from Vout (commons jumpered in the box); ${four ? "White Evacuate, Green Shelter in Place, Blue Strobes On, Yellow Reset" : "White Strobes On, Green Reset"}; Black is a spare, landed on the spare screws at both ends.`,
        "2. Jumper Gnd to each In− the buttons use.",
        ...(four ? ["3. Evacuate and Shelter land on a third IP-1522LR, \"Evacuate and Shelter\"; its Gnd ties to the first module's Gnd through the shared 12 V supply."] : []),
        `${four ? 4 : 3}. Box shall be mounted {BB} AFF to center, at the main office, unless otherwise noted.`,
      ],
    },
  });
}

export const LENS_X3 = boxTypical(false);
export const LENS_X4 = boxTypical(true);
