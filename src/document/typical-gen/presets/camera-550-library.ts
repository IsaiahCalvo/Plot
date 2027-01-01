import type { TypicalSpec } from "../types.ts";
import { M550_E1, M550_P2, M550_Q1, M550_Q2, M550_Q3, M550_R1 } from "./camera-550-madison.ts";

/**
 * Schneider's 550 Madison camera details in Plot's library (KAL-612 blind test set 6, fixes 95, job 04 gap 3): the
 * Hanwha multisensors and the Axis split cameras its camera schedule buys (answer p. 65: 19 PNM-9080VQ, 9 PNM-7000VD,
 * 16 F41 main units, 3 FA54 main units). Each is Schneider's own lifted detail (SEC-O04 to SEC-O07, pages 69 to 72),
 * renumbered to a free library code, with only the firm's name taken out of the notes (Plot is sold to any contractor).
 * Makers' facts: docs/reference/products/hanwha-vision.md and axis.md.
 */

/** `base` under a new library code: the title reads "Camera Type <code>: ..." and the notes name no firm. */
function recode(base: TypicalSpec, code: string): TypicalSpec {
  const spec: TypicalSpec = structuredClone(base);
  spec.code = code;
  spec.title = base.title.replace(/^Camera Type [A-Z]\d+:/, `Camera Type ${code}:`);
  if (spec.notes) spec.notes = { ...spec.notes, paragraphs: spec.notes.paragraphs.map((line) => line.replace(/Schneider Electric/g, "the security contractor")) };
  return spec;
}

/** Q21: PNM-9080VQ on a slab ceiling, indoors (SEC-O06, Q2). */
export const LIB_Q21 = recode(M550_Q2, "Q21");
/** Q22: PNM-9080VQ on a pendant wall mount outdoors, SBP-329HM cap and SBP-300WM (SEC-O05, Q1). */
export const LIB_Q22 = recode(M550_Q1, "Q22");
/** Q23: PNM-9080VQ on a pendant corner mount outdoors, adding SBP-300KM (SEC-O07, Q3). */
export const LIB_Q23 = recode(M550_Q3, "Q23");
/** P21: PNM-7000VD on a pendant wall or column mount, SBP-300HM6 and SBP-300WM1 (SEC-O04, P2). R4 is its ceiling mount. */
export const LIB_P21 = recode(M550_P2, "P21");
/**
 * R28: FA1105 pinhole sensor on an FA54 main unit, the lobby desk's pinhole cameras (SEC-O06, R1). The FA54 takes up to
 * four FA sensor units on RJ12 and runs on 12 V DC, 14 W typical, 30 W max (Axis FA54 datasheet T10089063): the 12 V
 * supply and its circuit come by others, as Schneider's note 2 says.
 */
export const LIB_R28 = recode(M550_R1, "R28");
/**
 * O6: F1035-E sensor in an elevator cab's access door on an F41 main unit, over the travel cable with an Altronix
 * eBridge100TM (SEC-O07, E1). The F41 takes one F sensor unit on RJ12, PoE Class 3 (7.7 W max) or 8 to 28 V DC (Axis F41
 * datasheet T10061904); the F1035-E is 194 degrees, 30 mm by 62 mm, with a 3 m or 12 m cable (T10061990).
 */
export const LIB_O6 = onTravelCable(recode(M550_E1, "O6"));

/**
 * Schneider's E1 codes the camera's home run "Travel Cable (By Others)", a cable no contractor's Cable Types hold. In the
 * library the run follows O5 (Columbia's O1, fixes 91): EDC pulls CAT 6 (A1) to a media converter at the elevator panel
 * in the EMR, and the travel cable, by others, carries it to the cab's converter. The EMR converter is drawn but not
 * keyed: Schneider's key names one eBridge100TM, and whether it ships as a pair is not checked (Altronix's pages were out
 * of reach, 2026-11-26), so it stays an owner's call in docs/research/rule-evidence-audit.md.
 */
function onTravelCable(base: TypicalSpec): TypicalSpec {
  const spec: TypicalSpec = structuredClone(base);
  const door = spec.parts.find((part) => part.id === "DOOR")!;
  const cab = spec.parts.find((part) => part.id === "S1")!;
  spec.parts.push(
    { ...structuredClone(door), id: "EMR", label: "Elevator Panel in EMR (By Others)" },
    { ...structuredClone(cab), id: "S0", label: "M/C", within: "EMR", keyed: false, keyText: undefined, terminals: [{ name: "In", role: "data" }, { name: "RG59", role: "data" }] },
  );
  spec.cables = spec.cables.flatMap((cable) =>
    cable.id === "A1"
      ? [{ id: "A1", code: "A1", label: cable.label, home: "To PoE Network Switch", plugTo: "S0", conductors: [] }, { id: "CT", code: "PC", tickText: "Travel Cable (By Others)", from: "S0", plugTo: "S1", conductors: [], connector: "bnc" }]
      : [cable],
  );
  return spec;
}

export const LIBRARY_550_CAMERAS: readonly TypicalSpec[] = [LIB_Q21, LIB_Q22, LIB_Q23, LIB_P21, LIB_R28, LIB_O6];
