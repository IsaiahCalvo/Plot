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
  it("passes the circuit checker with no exceptions", () => {
    expect(A9.circuitExceptions).toBeUndefined();
    expect(checkCircuit(A9).problems).toEqual([]);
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

  it("runs no release wire from the intercom: anyone outside could short it (audit/edc-library-audit.md, A9 item 1)", () => {
    expect(cable("E1")).toBeUndefined();
    expect(A9.notes!.paragraphs[0]).toContain("Paired to a Verkada door");
  });

  it("lands the built-in reader's RS-485 and GND on the reader block, Red spare (TD53 install guide p.21)", () => {
    expect(trace("L1", "White")).toBe("Access Control Panel A → L1 White → Video Intercom RS-485 A-");
    expect(trace("L1", "Green")).toBe("Access Control Panel B → L1 Green → Video Intercom RS-485 B+");
    expect(trace("L1", "Black")).toBe("Access Control Panel − → L1 Black → Video Intercom GND");
    expect(cable("L1").conductors.filter((k) => k.spare).map((k) => k.color)).toEqual(["Red"]);
  });

  it("keeps A6's door: strike wet on NO and COM, contact on DPI, REX on REX1", () => {
    expect(trace("L4", "Red")).toBe("Access Control Panel NO + → L4 Red → Electric Strike +");
    expect(cable("L3").homeTerminals).toEqual({ Red: "DPI", Black: "GND (DPI)" });
    expect(trace("L2", "White")).toMatch(/^Access Control Panel REX1 → L2 White → Request-to-Exit Motion Detector Relay 1/);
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
    expect(t.defaultCable).toEqual({ kind: "list", items: ["L", "A1"].map((code) => ({ cableTypeId: cableTypeIdFor(code), count: 1 })) });
    expect(t.parts.find((p) => p.partNumber === "TD53")).toMatchObject({ maker: "Verkada" });
  });
});
