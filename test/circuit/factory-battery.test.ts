import { describe, expect, it } from "vitest";
import { checkCircuit } from "../../src/document/circuit/index.ts";
import { generateTypical } from "../../src/document/typical-gen/index.ts";
import { DOOR_VERKADA_MAGLOCK } from "../../src/document/typical-gen/presets/door-verkada-maglock.ts";
import type { Jumper, PartSpec, TypicalSpec } from "../../src/document/typical-gen/types.ts";
import { lintPart, lintSpec } from "../../src/agent/lint.ts";

/**
 * A part's own factory wiring (Altronix AL600ULACM: the supply board feeds the
 * ACM8's Power and Control inputs inside the box) and a supply's BAT
 * terminals (battery+ / battery-), from the agent-native proof log snags 2 and 4.
 */

const SUPPLY: PartSpec = {
  id: "PS",
  kind: "powerSupply",
  label: "Lock Power Supply",
  productId: "Altronix AL600ULACM",
  size: { w: 15.5, h: 12, d: 4.5 },
  mount: { heightIn: 72, ref: "floor" },
  slot: "backboard",
  face: "exit",
  drawMa: 0,
  terminals: [
    { name: "DC +", role: "source+" },
    { name: "DC -", role: "source-" },
    { name: "Power +", role: "power+" },
    { name: "Power -", role: "power-" },
    { name: "BAT +", role: "battery+" },
    { name: "BAT -", role: "battery-" },
  ],
  factoryWiring: [
    { from: "DC +", to: "Power +" },
    { from: "DC -", to: "Power -", note: "Factory wired" },
  ],
};

const BATTERY: PartSpec = {
  id: "BT",
  kind: "battery",
  label: "Battery",
  productId: "Altronix BT126",
  size: { w: 6, h: 4, d: 2.6 },
  mount: { heightIn: 66, ref: "floor" },
  slot: "backboard",
  face: "exit",
  terminals: [
    { name: "+", role: "battery+" },
    { name: "-", role: "battery-" },
  ],
};

const jump = (a: string, b: string): Jumper => ({ a: { part: "PS", terminal: a }, b: { part: "BT", terminal: b } });
const withParts = (parts: PartSpec[], jumpers: Jumper[] = []): TypicalSpec => ({ ...DOOR_VERKADA_MAGLOCK, parts: [...DOOR_VERKADA_MAGLOCK.parts, ...parts], jumpers: [...(DOOR_VERKADA_MAGLOCK.jumpers ?? []), ...jumpers] });
const added = (spec: TypicalSpec) => {
  const before = new Set(checkCircuit(DOOR_VERKADA_MAGLOCK).problems.map((p) => p.key));
  return checkCircuit(spec).problems.filter((p) => !before.has(p.key)).map((p) => p.text);
};

describe("factory wiring inside a part", () => {
  it("feeds the supply's own inputs through the factory wiring", () => {
    expect(added(withParts([SUPPLY]))).toEqual([]);
    const report = checkCircuit(withParts([SUPPLY]));
    expect(report.net.edges.filter((e) => e.kind === "factory").map((e) => e.words)).toEqual(["factory wiring", "Factory wired"]);
  });

  it("reports No power on the inputs without it", () => {
    const { factoryWiring: _, ...bare } = SUPPLY;
    expect(added(withParts([bare]))).toEqual([
      "No power: nothing connects the power supply's + to a power supply's +.",
      "No power: nothing connects the power supply's − to a power supply's −.",
    ]);
  });

  it("is checked by part check: both ends must be terminals the part has", () => {
    expect(lintPart(SUPPLY).errors).toEqual([]);
    const bad = { ...SUPPLY, factoryWiring: [{ from: "DC +", to: "Control +" }] };
    expect(lintPart(bad).errors).toEqual(["PS: factory wiring from DC + to Control + ends at Control +, which the part does not have; name a terminal the part has"]);
    expect(lintSpec(withParts([{ ...bad, role: "remote" }])).errors).toContain("PS: factory wiring from DC + to Control + ends at Control +, which the part does not have; name a terminal the part has");
  });

  it("draws dashed inside the supply's box, never as a jumper", () => {
    const shown = { ...SUPPLY, showAllTerminals: true };
    const spec = withParts([shown]);
    spec.cables = [...spec.cables, { id: "P1", code: "L4", label: "PS-xx", conductors: [{ color: "Red", to: [{ part: "PS", terminal: "DC +" }] }, { color: "Black", to: [{ part: "PS", terminal: "DC -" }] }] }];
    const prims = generateTypical(spec).drawing.prims;
    const links = prims.filter((p) => p.tag === "factoryWiring");
    expect(links.some((p) => p.t === "poly" && !!p.dash)).toBe(true);
    expect(links.some((p) => p.t === "text" && p.s === "Factory wired")).toBe(true);
  });
});

describe("battery terminals", () => {
  it("lints: battery+ and battery- are roles Plot knows, in pairs", () => {
    expect(lintPart(BATTERY).errors).toEqual([]);
    const half = { ...BATTERY, terminals: [BATTERY.terminals[0]!] };
    expect(lintPart(half).errors).toEqual(["BT: battery terminals come in pairs: give each battery+ terminal a battery- terminal"]);
  });

  it("passes left spare, and passes landed on a battery + to + and − to −", () => {
    expect(added(withParts([SUPPLY]))).toEqual([]);
    expect(added(withParts([SUPPLY, BATTERY], [jump("BAT +", "+"), jump("BAT -", "-")]))).toEqual([]);
  });

  it("catches a battery landed backwards", () => {
    expect(added(withParts([SUPPLY, BATTERY], [jump("BAT +", "-"), jump("BAT -", "+")]))).toEqual([
      "Wrong polarity: the power supply's BAT + lands on the battery's −. Land + on + and − on −.",
      "Wrong polarity: the power supply's BAT − lands on the battery's +. Land + on + and − on −.",
    ]);
  });

  it("catches one side of the battery left off", () => {
    expect(added(withParts([SUPPLY, BATTERY], [jump("BAT +", "+")]))).toEqual([
      "Battery wiring: the power supply's BAT − is not connected to the battery's −. Land both, or leave both spare.",
    ]);
  });

  it("catches a device fed from the BAT terminals", () => {
    const ps = { ...SUPPLY, terminals: [...SUPPLY.terminals, { name: "Load +", role: "power+" as const }] };
    const spec = withParts([ps]);
    spec.jumpers = [...(spec.jumpers ?? []), { a: { part: "PS", terminal: "BAT +" }, b: { part: "PS", terminal: "Load +" } }];
    expect(added(spec)).toContain(
      "Battery wiring: the power supply's BAT + runs to the power supply's +. Battery terminals only charge a standby battery. Land a battery on them, or leave them spare.",
    );
  });
});
