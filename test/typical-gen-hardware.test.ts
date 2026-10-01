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

const leads = (p: { terminals: { name: string; lead?: string }[] }) => p.terminals.map((t) => `${t.name}=${t.lead ?? ""}`);
const texts = (p: { terminals: { name: string; text?: string }[] }) => p.terminals.map((t) => t.text ?? t.name);

describe("every hardware preset", () => {
  it.each(PRESETS)("%s: no collisions, no crossings, no height conflicts, nothing off the page", (_, spec) => {
    const t = generateTypical(spec);
    expect(findCollisions(t.drawing)).toEqual([]);
    expect(t.report.crossings).toBe(0);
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
      expect(findCollisions(generateTypical(s).drawing), part.id).toEqual([]);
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
    expect(texts(turnstileController()).slice(0, 3)).toEqual(["Enter", "Exit", "Ground"]);
    expect(texts(turnstileController())).toContain("FACP");
    expect(texts(powerSupplyPs914())).toEqual(["SC", "I1", "O1", "I2", "O2", "GND"]);
    expect(leads(overheadContact())).toEqual(["NO=Red", "C=Black", "NC=White"]);
    expect(glassBreak().mount.heightIn).toBeGreaterThanOrEqual(78);
  });
});

describe("wiring", () => {
  it("B4: lock power runs L4 Red -> relay 2 -> push button NC -> maglock, side by side in that order", () => {
    const l4 = DOOR_MAGLOCK.cables.find((c) => c.id === "L4")!;
    expect(l4.conductors[0]!.to).toEqual([{ part: "REX", terminal: "Relay 2 NC" }]);
    expect(DOOR_MAGLOCK.jumpers!.map((j) => `${j.a.part}.${j.a.terminal}>${j.b.part}.${j.b.terminal}`)).toEqual(["REX.Relay 2 C>PB.NC 1", "PB.NC 2>ML.Lock +"]);
    expect(planWiring(DOOR_MAGLOCK).devices.map((d) => d.part.id)).toEqual(["CR", "REX", "PB", "ML"]);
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
