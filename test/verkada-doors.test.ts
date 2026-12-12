import { describe, expect, it } from "vitest";
import { buildNetlist, checkCircuit, conductorId, traceFrom } from "../src/document/circuit/index.ts";
import { generateTypical, isLockCable } from "../src/document/typical-gen/index.ts";
import { DOOR_VERKADA_MORTISE, DOOR_VERKADA_NO_REX, DOOR_VERKADA_STRIKE } from "../src/document/typical-gen/presets/door-verkada.ts";
import { DOOR_VERKADA_MAGLOCK } from "../src/document/typical-gen/presets/door-verkada-maglock.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** EDC's Verkada door typicals (docs/ui/build-v3/typical-gen/verkada-doors.md). */

const ALL = [DOOR_VERKADA_STRIKE, DOOR_VERKADA_MORTISE, DOOR_VERKADA_NO_REX, DOOR_VERKADA_MAGLOCK];
const cable = (spec: TypicalSpec, id: string) => spec.cables.find((c) => c.id === id);
const lockCable = (spec: TypicalSpec) => spec.cables.find((c) => isLockCable(spec, c))!;

describe("Verkada door typicals", () => {
  it.each(ALL.map((s) => [s.code, s] as const))("%s passes the circuit checker with no exceptions", (_, spec) => {
    expect(spec.circuitExceptions).toBeUndefined();
    expect(checkCircuit(spec).problems).toEqual([]);
  });

  it.each(ALL.map((s) => [s.code, s] as const))("%s draws with no height conflict", (_, spec) => {
    expect(generateTypical(spec).report.conflicts).toEqual([]);
  });

  it("uses the AD34's own lead names and colours", () => {
    for (const spec of ALL) {
      const reader = spec.parts.find((p) => p.id === "CR")!;
      expect(reader.productId).toBe("Verkada AD34");
      expect(reader.terminals.map((t) => [t.name, t.lead, t.role])).toEqual([
        ["RS485-A", "White", "signal"],
        ["RS485-B", "Green", "signal"],
        ["+12V", "Red", "power+"],
        ["GND", "Black", "power-"],
      ]);
      expect(cable(spec, "L1")!.homeTerminals).toEqual({ White: "A", Green: "B", Red: "+", Black: "-" });
    }
  });

  it("sends every lock to the Verkada controller's door relay, wet", () => {
    for (const spec of [DOOR_VERKADA_STRIKE, DOOR_VERKADA_MORTISE, DOOR_VERKADA_NO_REX]) {
      expect(lockCable(spec).home).toBe("To Access Control Panel");
      expect(lockCable(spec).homeTerminals).toEqual({ Red: "NO", Black: "COM" });
    }
    // The maglock is fail safe: LOCK (+) to NC.
    expect(lockCable(DOOR_VERKADA_MAGLOCK).homeTerminals).toEqual({ Red: "NC", Black: "COM" });
  });

  it("A7 has no REX device: the lock's own switch on Green/White, Red/Black spare", () => {
    expect(DOOR_VERKADA_MORTISE.parts.some((p) => p.kind === "rex")).toBe(false);
    const l2 = cable(DOOR_VERKADA_MORTISE, "L2")!;
    expect(l2.conductors.filter((k) => !k.spare).map((k) => [k.color, k.to[0]!.terminal])).toEqual([["White", "REX NO"], ["Green", "REX C"]]);
    expect(l2.conductors.filter((k) => k.spare).map((k) => k.color)).toEqual(["Red", "Black"]);
  });

  it("A8 has no REX at all", () => {
    expect(DOOR_VERKADA_NO_REX.parts.some((p) => p.kind === "rex" || p.kind === "pushButton")).toBe(false);
    expect(cable(DOOR_VERKADA_NO_REX, "L2")).toBeUndefined();
  });

  it("traces the lock from the controller's terminal by name", () => {
    const net = buildNetlist(DOOR_VERKADA_STRIKE);
    const l4 = DOOR_VERKADA_STRIKE.cables.find((c) => c.id === "L4")!;
    const red = l4.conductors.findIndex((k) => k.color === "Red");
    expect(traceFrom(net, conductorId("L4", red)).words).toBe("Access Control Panel NO + → L4 Red → Electric Strike +");
  });

  it("B5 catches the button's NO spliced onto the sensor's power, as SE-011 B4 drew it", () => {
    const broken: TypicalSpec = {
      ...DOOR_VERKADA_MAGLOCK,
      boxSplices: DOOR_VERKADA_MAGLOCK.boxSplices!.map((s) => ({
        ...s,
        ends: s.ends.map((e) => (e.cable === "L2" ? { ...e, color: e.color === "White" ? "Black" : "Red" } : e)),
      })),
    };
    expect(checkCircuit(broken).problems.some((p) => p.kind === "short")).toBe(true);
  });

  it("is in the built-in library with its wiring", () => {
    const lib = builtinTypicalsLibrary().typicals;
    for (const [id, spec] of [["lib-door-a6", DOOR_VERKADA_STRIKE], ["lib-door-a7", DOOR_VERKADA_MORTISE], ["lib-door-a8", DOOR_VERKADA_NO_REX], ["lib-door-b5", DOOR_VERKADA_MAGLOCK]] as const) {
      const t = lib.find((x) => x.id === id)!;
      expect(`${t.family}${t.number}`).toBe(spec.code);
      expect(t.wiring).toBe(spec);
      expect(t.parts.find((p) => p.description === "Card Reader")).toMatchObject({ maker: "Verkada", partNumber: "AD34" });
    }
  });
});
