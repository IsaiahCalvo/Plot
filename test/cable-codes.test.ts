import { describe, expect, it } from "vitest";
import { cablePartText, cableTypeByCode, cableTypeIdFor, defaultCableTypes, gaugeText, parseCableTypes } from "../src/document/cable-types.ts";
import * as gen from "../src/document/typical-gen/index.ts";
import { wiringDiagram } from "../src/document/typical-gen/wiring.ts";
import { BUILTIN_A2, BUILTIN_A3 } from "../src/document/typicals-builtin-wiring.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";

/** One cable-code table for every system: docs/spec/v2/cable-codes.md. */
const seed = defaultCableTypes();
const row = (code: string) => cableTypeByCode(seed, code)!;
const texts = (spec: TypicalSpec) => wiringDiagram(spec).prims.flatMap((p) => (p.t === "text" ? [p.s] : []));

describe("EDC cable codes", () => {
  it("CAT6 is A1 and CAT6A has its own code", () => {
    expect(row("A1").application).toContain("CAT 6)");
    expect(row("A4").application).toContain("CAT 6A");
  });

  it("follows Isaiah's conductor rules", () => {
    expect(row("L4").description).toBe("18AWG – 2C");
    expect(row("L3").description).toBe("22AWG – 2C");
    expect(row("L2").description).toBe("22AWG – 4C");
    expect(row("L1").description).toBe("22AWG – 1P, 18AWG – 2C");
    expect(row("L6").description).toBe("18AWG – 2C, 22AWG – 1P, Shielded");
    expect(row("L5").description).toBe("22AWG – 3P");
  });

  it("has the cables EDC pulls that SE-011 lacks", () => {
    for (const code of ["N1", "N2", "J1", "D3", "F1"]) expect(row(code)).toBeDefined();
    expect(row("N2").description).toContain("Single Mode");
  });

  it("codes are unique", () => {
    expect(new Set(seed.map((t) => t.code)).size).toBe(seed.length);
  });

  it("an old PLT keeps its own cable list, 4C lock and all", () => {
    const old = [{ id: "cable-l4", code: "L4", description: "18AWG – 4C", application: "Door Lock", installation: "Plenum, Indoor", maker: "Remee", partNumber: "725184" }];
    expect(parseCableTypes(old)).toEqual(old);
    expect(parseCableTypes(undefined).map((t) => t.code)).toContain("L5");
  });
});

describe("the reader cable code follows the reader", () => {
  it("the Wiegand door tags its six-conductor reader cable L5, not L1", () => {
    const a2 = gen.withWiegandReader(gen.DOOR_A1);
    const reader = a2.cables.find((c) => c.id === "L1")!;
    expect(reader.code).toBe("L5");
    expect(reader.conductors).toHaveLength(6);
    expect(texts(a2)).toContain("L5");
    expect(texts(a2)).not.toContain("L1");
  });

  it("RS-485 readers keep L1 with four conductors, Galaxy's included", () => {
    for (const spec of [gen.DOOR_A1, gen.DOOR_A1_OSDP, gen.DOOR_PAIR_EXIT, gen.DOOR_OVERHEAD]) {
      const reader = spec.cables.find((c) => c.label?.startsWith("CR-"))!;
      expect(reader.code).toBe("L1");
      expect(reader.conductors).toHaveLength(4);
    }
  });

  it("A2 defaults to the Wiegand composite, A3 to the OSDP one", () => {
    expect(BUILTIN_A2.defaultCable).toEqual({ kind: "list", items: [{ cableTypeId: cableTypeIdFor("LW"), count: 1 }] });
    expect(BUILTIN_A3.defaultCable).toEqual({ kind: "list", items: [{ cableTypeId: cableTypeIdFor("L"), count: 1 }] });
  });
});

describe("Isaiah's 2026-10-02 cable rulings", () => {
  it("prints gauge and conductors where a cable has no part number", () => {
    expect(cablePartText(row("D3"))).toBe("18/4, shielded");
    expect(cablePartText(row("D4"))).toBe("22/4");
    expect(cablePartText(row("L6"))).toBe("18/2 + 22/2 twisted pair, shielded");
    // Card readers keep L1 with its Remee part number; the PIM has its own L6.
    expect(cablePartText(row("L1"))).toBe("725936");
    expect([row("L1").maker, row("L6").maker, row("L6").partNumber]).toEqual(["Remee", "", ""]);
    expect(cablePartText(row("A4"))).toBe("CAT 6A");
    // A part number still wins; fiber names no gauge.
    expect(cablePartText(row("E2"))).toBe("6300FE");
    expect(cablePartText(row("N1"))).toBe("");
  });

  it("runs the call-switch bus U2 on CAT 6", () => {
    expect(row("U2").description).toContain("CAT 6");
    expect(gaugeText(row("U2"))).toBe("CAT 6");
  });
});
