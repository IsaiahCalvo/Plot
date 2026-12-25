import { describe, expect, it } from "vitest";
import { buildNetlist, checkCircuit, conductorId, traceFrom } from "../src/document/circuit/index.ts";
import { ADA, generateTypical, resolveHeights } from "../src/document/typical-gen/index.ts";
import { DOOR_VERKADA_INTERCOM as A9 } from "../src/document/typical-gen/presets/door-verkada-intercom.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { cableTypeIdFor } from "../src/document/cable-types.ts";

/** EDC's main-entrance intercom door (docs/ui/build-v3/typical-gen/intercom-door.md). */

const cable = (id: string) => A9.cables.find((c) => c.id === id)!;
const trace = (id: string, color: string) => {
  const i = cable(id).conductors.findIndex((k) => k.color === color);
  return traceFrom(buildNetlist(A9), conductorId(id, i)).words;
};

describe("A9 main-entrance intercom door", () => {
  it("passes the circuit checker, keeping only the ruled intercom relay", () => {
    expect(A9.circuitExceptions?.map((x) => x.key)).toEqual(["exposed:IC"]);
    expect(checkCircuit(A9).problems.filter((p) => !p.excepted)).toEqual([]);
  });

  it("draws with no height conflict and no wire crossing", () => {
    const { report } = generateTypical(A9);
    expect(report.conflicts).toEqual([]);
    expect(report.crossings).toBe(0);
  });

  it("gives every intercom terminal a role, as the TD53 datasheet prints them", () => {
    const ic = A9.parts.find((p) => p.id === "IC")!;
    expect(ic.productId).toBe("Verkada TD53");
    expect(ic.terminals.every((t) => t.role)).toBe(true);
    expect(ic.terminals.map((t) => t.text ?? t.name)).toEqual(["RJ45", "NC", "COM", "NO", "NC", "COM", "NO", "IN3", "IN2", "IN1", "GND", "RS-485 B+", "RS-485 A-"]);
  });

  it("runs the intercom on PoE over A1, plugged into its RJ45", () => {
    expect(cable("A1")).toMatchObject({ code: "A1", plugTo: "IC", conductors: [] });
    const net = buildNetlist(A9);
    expect(net.edges.some((e) => e.kind === "plug" && e.b === "T:IC:PoE")).toBe(true);
  });

  it("is the door's own controller: nothing runs to an access control panel (ruling 2026-10-02)", () => {
    expect(A9.cables.some((c) => /Access Control Panel/.test(c.home ?? ""))).toBe(false);
    expect(A9.cables.some((c) => c.conductors.some((k) => k.to.some((t) => /RS-485/.test(t.terminal))))).toBe(false);
    expect(A9.notes!.paragraphs.join(" ")).toContain("door's own access controller");
  });

  it("lands the door contact on IN 1 and the REX on IN 2, each with GND (TD53 install guide p.20)", () => {
    expect(trace("L3", "Red")).toBe("Video Intercom IN1 → L3 Red → Door Contact C → NC contact, closed at rest → Door Contact NC → L3 Black → Video Intercom GND");
    expect(trace("L2", "White")).toBe("Video Intercom IN2 → L2 White → Request-to-Exit Motion Detector Relay 1 Normal Open (NO)");
    expect(trace("L2", "Green")).toMatch(/^Video Intercom GND → L2 Green → Request-to-Exit Motion Detector Relay 1 COMMON/);
    expect(cable("L2").conductors.filter((k) => k.spare).map((k) => k.color)).toEqual(["Red", "Black"]);
  });

  it("drives the strike through a lock power supply: relay 1 to its input, the strike on its output (TD53 install guide p.20)", () => {
    expect(trace("E1", "Red")).toBe("Lock Power Supply IN → E1 Red → Video Intercom Relay 1 NO");
    expect(trace("L4", "Red")).toBe("Lock Power Supply NO + → L4 Red → Electric Strike +");
    expect(trace("E2", "Red")).toBe("Lock Power Supply AUX + → E2 Red → Request-to-Exit Motion Detector 12-30VAC/VDC (+)");
  });

  it("mounts the intercom with its top at 48 in AFF, inside ADA reach", () => {
    const ic = A9.parts.find((p) => p.id === "IC")!;
    const aff = resolveHeights(A9).aff.IC!;
    expect(aff + ic.size.h / 2).toBe(ADA.reachMaxIn);
  });

  it("is in the built-in library as A9 with its cables", () => {
    const t = builtinTypicalsLibrary().typicals.find((x) => x.id === "lib-door-a9")!;
    expect(`${t.family}${t.number}`).toBe("A9");
    expect(t.wiring).toBe(A9);
    expect(t.defaultCable).toEqual({ kind: "list", items: ["A1", "L2", "L3", "L4", "E1", "E2"].map((code) => ({ cableTypeId: cableTypeIdFor(code), count: 1 })) });
    expect(t.parts.find((p) => p.partNumber === "TD53")).toMatchObject({ maker: "Verkada" });
  });
});
