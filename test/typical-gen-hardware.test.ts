import { describe, expect, it } from "vitest";
import {
  DOOR_CAGE,
  DOOR_MAGLOCK,
  DOOR_OVERHEAD,
  DOOR_PAIR_EXIT,
  DOOR_SLIDER,
  DOOR_STRIKE_MOTION,
  TURNSTILE,
  exitDevice,
  findCollisions,
  generateTypical,
  glassBreak,
  maglock,
  powerSupplyPs914,
  rexMotion,
  rexPushButton,
  textBox,
  turnstileController,
  overheadContact,
  type TypicalSpec,
} from "../src/document/typical-gen/index.ts";
import { endDevices, planWiring } from "../src/document/typical-gen/wiring-layout.ts";
import { growPart } from "./typical-gen-grow.ts";

/** The hardware round: separate and combined hardware, door contexts, presets. */

export const PRESETS: [string, TypicalSpec][] = [
  ["B4 maglock, motion, push button", DOOR_MAGLOCK],
  ["G1 strike, motion", DOOR_STRIKE_MOTION],
  ["B3 pair, exit devices", DOOR_PAIR_EXIT],
  ["D2 overhead door", DOOR_OVERHEAD],
  ["D5 cage gate", DOOR_CAGE],
  ["G5 sliding glass door", DOOR_SLIDER],
  ["T1 turnstile", TURNSTILE],
];

/**
 * The splice links Schneider and Galaxy draw straight across other conductors
 * in the junction box (SE-011 B4: five; Galaxy B3: one). The fidelity rule
 * keeps them; nothing else may cross.
 */
// T1: the returns link crosses OUT-VALID and FACP Red, as Madison's returns cross on page 76.
const SPLICE_CROSSINGS: Record<string, number> = { B4: 5, B3: 1, T1: 2 };
const notSpliceLink = (c: { kind: string; a: string; b: string }) => !(c.kind === "wire/wire" && (c.a.startsWith("splice#") || c.b.startsWith("splice#")));

const leads = (p: { terminals: { name: string; lead?: string }[] }) => p.terminals.map((t) => `${t.name}=${t.lead ?? ""}`);
const texts = (p: { terminals: { name: string; text?: string }[] }) => p.terminals.map((t) => t.text ?? t.name);

describe("every hardware preset", () => {
  it.each(PRESETS)("%s: no collisions, no crossings, no height conflicts, nothing off the page", (_, spec) => {
    const t = generateTypical(spec);
    expect(findCollisions(t.drawing).filter(notSpliceLink)).toEqual([]);
    expect(t.report.crossings).toBe(SPLICE_CROSSINGS[spec.code] ?? 0);
    expect(t.report.conflicts).toEqual([]);
    for (const p of t.drawing.prims) if (p.t === "text") expect(textBox(p, "calibri").x).toBeGreaterThanOrEqual(0);
  });

  it.each(PRESETS)("%s: operable parts within the 15-48 in reach range", (_, spec) => {
    const t = generateTypical(spec);
    for (const p of spec.parts.filter((q) => q.operable)) {
      expect(t.aff[p.id]).toBeGreaterThanOrEqual(15);
      expect(t.aff[p.id]).toBeLessThanOrEqual(48);
    }
  });

  it.each(PRESETS)("%s: a device grows to 10 terminals with nothing colliding", (_, spec) => {
    for (const part of endDevices(spec).filter((p) => p.terminals.length < 10).slice(0, 2)) {
      let s = spec;
      while (s.parts.find((p) => p.id === part.id)!.terminals.length < 10) s = growPart(s, part.id, false);
      expect(findCollisions(generateTypical(s).drawing).filter(notSpliceLink), part.id).toEqual([]);
    }
  });
});

describe("parts carry the terminals the primer gives", () => {
  it("Securitron M62 maglock: Red/Black power; DPS Blue NO, Yellow C, Brown NC; BondSTAT Green, White C, Orange", () => {
    expect(leads(maglock())).toEqual(["Lock +=Red", "Lock -=Black"]);
    expect(leads(maglock({ dps: true, bond: true })).slice(2)).toEqual(["DPS NO=Blue", "DPS C=Yellow", "DPS NC=Brown", "Bond NO=Green", "Bond C=White", "Bond NC=Orange"]);
  });
  it("Von Duprin exit device: RX-LC Blue NO, Green C, Yellow NC; QEL adds two power leads", () => {
    expect(leads(exitDevice())).toEqual(["RX NO=Blue", "RX C=Green", "RX NC=Yellow"]);
    expect(exitDevice({ qel: true }).terminals.length).toBe(5);
  });
  it("Bosch DS160: twelve terminals in two printed blocks, words as SE-011 prints them", () => {
    const m = rexMotion();
    expect(texts(m)).toEqual([
      "12-30VAC/VDC (-)", "12-30VAC/VDC (+)", "R Terminal", "D Terminal", "Tamper Contact (T)", "Tamper Contact (T)",
      "Normal Closed (NC)", "COMMON (C)", "Normal Open (NO)", "Normal Closed (NC)", "COMMON (C)", "Normal Open (NO)",
    ]);
    expect(m.terminals.filter((t) => t.blockStart).map((t) => t.name)).toEqual(["Relay 1 NC"]);
  });
  it("push buttons: form Z White/White NO, Red/Red NC; form C White NO, Black C, Red NC", () => {
    expect(leads(rexPushButton())).toEqual(["NO 1=White", "NO 2=White", "NC 1=Red", "NC 2=Red"]);
    expect(leads(rexPushButton("PB", "C"))).toEqual(["NO=White", "C=Black", "NC=Red"]);
  });
  it("glass break, turnstile, PS914, overhead contact", () => {
    expect(texts(glassBreak())).toEqual(["V+", "V-", "NC", "EOL", "C", "NO", "TMPR"]);
    // 550 Madison SEC-T04's words: the Gunnebo access card, then the DTC card's power.
    expect(texts(turnstileController())).toEqual(["Ground", "Enter", "Exit", "Invalid", "FACP", "Enter Disable", "Exit Disable", "General Alarm", "24VDC", "Common"]);
    expect(texts(powerSupplyPs914())).toEqual(["SC", "I1", "O1", "I2", "O2", "GND"]);
    expect(leads(overheadContact())).toEqual(["NO=Red", "C=Black", "NC=White"]);
    expect(glassBreak().mount.heightIn).toBeGreaterThanOrEqual(78);
  });
});

describe("wiring", () => {
  it("B4: as SE-011, lock power L4 -> E1 -> relay 2 -> E1 -> D1 -> button NC -> D1 -> L4 -> maglock, every joint spliced in the box", () => {
    const cable = (id: string) => DOOR_MAGLOCK.cables.find((c) => c.id === id)!;
    const land = (id: string, color: string) => cable(id).conductors.find((k) => k.color === color)!.to.map((t) => `${t.part}.${t.terminal}`);
    expect(land("E1", "Red")).toEqual(["REX.Relay 2 NC"]);
    expect(land("E1", "Black")).toEqual(["REX.Relay 2 C"]);
    expect(land("D1", "Red")).toEqual(["PB.NC 1"]);
    expect(land("D1", "Black")).toEqual(["PB.NC 2"]);
    expect(land("L4", "Red")).toEqual(["ML.Lock +"]);
    const joins = DOOR_MAGLOCK.boxSplices!.map((s) => s.ends.map((e) => `${e.cable}.${e.color}${e.part ? `.${e.part}` : ""}`).join("+"));
    expect(joins).toEqual(["E1.Red+L4.Red.stop", "E1.Black+D1.Black", "D1.Red+L4.Red.resume", "L2.White+D1.Green", "L2.Green+D1.White"]);
    // The button's NO pole on the REX pair, in parallel with relay 1 (the DPDT rule); no jumpers outside the box.
    expect(land("L2", "Green")).toEqual(["REX.Relay 1 C"]);
    expect(land("D1", "White")).toEqual(["PB.NO 1"]);
    expect(DOOR_MAGLOCK.jumpers ?? []).toEqual([]);
    expect(planWiring(DOOR_MAGLOCK).devices.map((d) => d.part.id)).toEqual(["CR", "REX", "PB", "ML"]);
  });
  it("D5: the push button breaks the strike's power on its NC pole and sends REX on its NO pole, spliced in the box", () => {
    const joins = DOOR_CAGE.boxSplices!.map((s) => s.ends.map((e) => `${e.cable}.${e.color}${e.part ? `.${e.part}` : ""}`).join("+"));
    expect(joins).toEqual(["D1.Red+L4.Red.stop", "D1.Black+L4.Red.resume", "L2.White.stop+D1.Green", "L2.Green.stop+D1.White"]);
  });
  it("T1: as Madison, the Exit, FACP and General Alarm returns are spliced onto IN-VALID's Black, which lands on Ground", () => {
    const joins = TURNSTILE.boxSplices!.map((s) => s.ends.map((e) => `${e.cable}.${e.color}${e.part ? `.${e.part}` : ""}`).join("+"));
    expect(joins).toEqual(["VI.Black+VO.Black.stop+FA.Black.stop+D1.Red.stop"]);
    expect(TURNSTILE.cables.find((c) => c.id === "VI")!.conductors.find((k) => k.color === "Black")!.to).toEqual([{ part: "TS", terminal: "Ground" }]);
    // Codes from the one cable table: valid outputs E1 (22/2), FACP E2 (18/2), alarm D1 (18/4) with two spares.
    expect(TURNSTILE.cables.map((c) => `${c.id}:${c.code}:${c.conductors.length}`)).toEqual(["L1:L1:4", "L1X:L1:4", "VI:E1:2", "VO:E1:2", "FA:E2:2", "D1:D1:4"]);
    expect(TURNSTILE.cables.find((c) => c.id === "D1")!.conductors.filter((k) => k.spare).map((k) => k.color)).toEqual(["White", "Green"]);
  });
  it("cable label boxes are unique on every preset", () => {
    for (const [, spec] of PRESETS) {
      const labels = spec.cables.map((c) => c.label).filter(Boolean);
      expect(new Set(labels).size, spec.code).toBe(labels.length);
    }
  });
  it("B3: the two transfer strips and their names stay apart", () => {
    const strips = planWiring(DOOR_PAIR_EXIT).strips.sort((a, b) => a.box.x - b.box.x);
    expect(strips).toHaveLength(2);
    expect(strips[1]!.box.x - (strips[0]!.box.x + strips[0]!.box.w)).toBeGreaterThan(15 / 72);
  });
  it("the DS160 box is Schneider's 90 pt wide, two pitches between its blocks", () => {
    const d = planWiring(DOOR_STRIKE_MOTION).devices.find((q) => q.part.id === "REX")!;
    expect(d.box.w * 72).toBeCloseTo(90, 6);
    expect((d.pins.get("Relay 1 NC")! - d.pins.get("Tamper 2")!) * 72).toBeCloseTo(13.5, 6);
  });
});
