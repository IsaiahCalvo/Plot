import { describe, expect, it } from "vitest";
import { buildNetlist, checkCircuit, conductorId, traceFrom } from "../src/document/circuit/index.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";
import { DOOR_WIRELESS_PIM } from "../src/document/typical-gen/presets/door-wireless-pim.ts";
import { SENSOR_VAPE_M5 } from "../src/document/typical-gen/presets/sensor-vape.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";

/** C2 (Schlage AD-400 on a PIM400-485) and M5 (Verkada SV23 vape sensor): docs/ui/build-v3/typical-gen/wireless-lock-vape.md. */

const ALL = [DOOR_WIRELESS_PIM, SENSOR_VAPE_M5];

describe("wireless lock and vape sensor typicals", () => {
  it.each(ALL.map((s) => [s.code, s] as const))("%s passes the circuit checker with no exceptions", (_, spec) => {
    expect(spec.circuitExceptions).toBeUndefined();
    expect(checkCircuit(spec).problems).toEqual([]);
  });

  it.each(ALL.map((s) => [s.code, s] as const))("%s gives every terminal a role", (_, spec) => {
    for (const p of spec.parts) for (const t of p.terminals) expect(t.role, `${p.id} ${t.name}`).toBeTruthy();
  });

  it.each(ALL.map((s) => [s.code, s] as const))("%s draws with no conflicts, crossings or undrawn conductors", (_, spec) => {
    const { report, drawing } = generateTypical(spec);
    expect(report.conflicts).toEqual([]);
    expect(report.crossings).toBe(0);
    expect(report.undrawn).toEqual([]);
    expect(Number.isFinite(drawing.width) && Number.isFinite(drawing.height)).toBe(true);
  });

  it("C2 wires only the PIM, on Verkada's four landings: a G2 data pair and an E2 power pair", () => {
    // The data pair is any shielded twisted pair, no part number (Isaiah, 2026-10-02).
    expect(DOOR_WIRELESS_PIM.cables.map((c) => c.code)).toEqual(["G2", "E2"]);
    const landings = DOOR_WIRELESS_PIM.cables.flatMap((c) => c.conductors.map((k) => [c.code, k.color, c.homeTerminals![k.color], k.to.map((t) => `${t.part} ${t.terminal}`)]));
    expect(DOOR_WIRELESS_PIM.cables.every((c) => c.home === "To Access Control Panel")).toBe(true);
    expect(landings).toEqual([
      ["G2", "White", "A", ["PIM TDA-"]],
      ["G2", "Green", "B", ["PIM RDB+"]],
      ["E2", "Red", "+", ["PIM +"]],
      ["E2", "Black", "-", ["PIM -"]],
    ]);
    // The lock and its door position switch carry no wires: batteries and radio.
    expect(DOOR_WIRELESS_PIM.parts.filter((p) => p.terminals.length === 0).map((p) => p.id)).toEqual(["DPS", "LK"]);
  });

  it("C2's PIM draws no more than the reader port gives", () => {
    const pim = DOOR_WIRELESS_PIM.parts.find((p) => p.id === "PIM")!;
    const power = DOOR_WIRELESS_PIM.cables.find((c) => c.code === "E2")!;
    expect(pim.drawMa).toBeLessThanOrEqual(power.homeRatings!.Red!.mA);
  });

  it("C2 traces from the controller's + to the PIM's power", () => {
    const net = buildNetlist(DOOR_WIRELESS_PIM);
    const t = traceFrom(net, conductorId("E2", 0));
    expect(t.words).toBe("Access Control Panel + → E2 Red → Panel Interface Module POWER +");
  });

  it("M5 is one A1 PoE run onto an outlet and a patch cord into the sensor", () => {
    expect(SENSOR_VAPE_M5.cables.map((c) => [c.code, c.home ?? c.from, c.plugTo])).toEqual([
      ["A1", "To PoE Switch (By Others)", "TO"],
      ["PC", "TO", "SNS"],
    ]);
    expect(SENSOR_VAPE_M5.context.kind).toBe("sensor");
  });

  it("both print from the library with their codes", () => {
    const lib = builtinTypicalsLibrary().typicals;
    const c2 = lib.find((t) => t.id === "lib-door-c2")!;
    const m5 = lib.find((t) => t.id === "lib-misc-m5")!;
    expect(typicalCode(c2)).toBe("C2");
    expect(typicalCode(m5)).toBe("M5");
    expect(c2.drawing.kind).toBe("generated");
    expect(m5.drawing.kind).toBe("generated");
  });
});
