import { describe, expect, it } from "vitest";
import * as gen from "../src/document/typical-gen/index.ts";
import { wiringDiagram } from "../src/document/typical-gen/wiring.ts";
import { applyWiringEdit } from "../src/document/typical-wiring-edit.ts";
import { wiringStepName } from "../src/document/typical-wiring.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";
import { cableTypeByCode, defaultCableTypes } from "../src/document/cable-types.ts";
import { BUILTIN_A5 } from "../src/document/typicals-builtin-wiring.ts";

/** Isaiah's door cabling rules (2026-10-01): docs/ui/build-v3/typical-gen/audit/doors-cabling-rules.md. */
const DOORS: Record<string, TypicalSpec> = {
  A1: gen.DOOR_A1, A1W: gen.withWiegandReader(gen.DOOR_A1), "A1-OSDP": gen.DOOR_A1_OSDP, A5: gen.DOOR_STRIKE,
  B3: gen.DOOR_PAIR_EXIT, B4: gen.DOOR_MAGLOCK, D2: gen.DOOR_OVERHEAD, D5: gen.DOOR_CAGE, G1: gen.DOOR_STRIKE_MOTION,
};
const texts = (spec: TypicalSpec) => wiringDiagram(spec).prims.flatMap((p) => (p.t === "text" ? [p.s] : []));

describe("REX cables carry four conductors", () => {
  for (const [code, spec] of Object.entries(DOORS)) {
    const rex = spec.cables.find((c) => c.label?.startsWith("REX-"));
    if (!rex) continue;
    it(`${code}: red, black, green and white`, () => {
      expect(rex.conductors.map((k) => k.color).sort()).toEqual(["Black", "Green", "Red", "White"]);
    });
  }
  it("a REX that takes no power cuts Red/Black in the box", () => {
    for (const code of ["A1", "B3", "D2", "D5"]) {
      const rex = DOORS[code]!.cables.find((c) => c.label?.startsWith("REX-"))!;
      expect(rex.conductors.filter((k) => k.spare).map((k) => k.color), code).toEqual(["Red", "Black"]);
    }
  });
  it("Galaxy typicals print the word Spare under the cut pair", () => {
    expect(texts(gen.DOOR_PAIR_EXIT)).toContain("Spare");
    expect(texts(gen.DOOR_OVERHEAD)).toContain("Spare");
    expect(texts(gen.DOOR_A1)).not.toContain("Spare");
  });
});

describe("lock, contact and reader counts", () => {
  for (const [code, spec] of Object.entries(DOORS)) {
    it(`${code}: lock and door contact cables have two conductors`, () => {
      for (const c of spec.cables.filter((c) => gen.isLockCable(spec, c) || c.label?.startsWith("DC-"))) expect(c.conductors).toHaveLength(2);
    });
  }
});

describe("lock home run", () => {
  it("every door's lock cable is found and keeps its home", () => {
    for (const code of ["A1", "A5", "B3", "B4", "D5", "G1"]) {
      const locks = DOORS[code]!.cables.filter((c) => gen.isLockCable(DOORS[code]!, c));
      expect(locks.map((c) => c.home), code).toEqual(["To Lock Power Supply"]);
    }
  });
  it("sets the home and the words over the label box follow", () => {
    const next = applyWiringEdit(gen.DOOR_STRIKE, { op: "setHome", cable: "L4", home: "To Access Control Panel" });
    expect(next.cables.find((c) => c.id === "L4")!.home).toBe("To Access Control Panel");
    expect(texts(next).filter((s) => s.includes("Lock Power"))).toEqual([]);
    expect(wiringStepName(gen.DOOR_STRIKE, { op: "setHome", cable: "L4", home: "To Access Control Panel" })).toBe("Run L4 to Access Control Panel");
  });
  it("refuses other words and cables that are not a lock's", () => {
    expect(() => applyWiringEdit(gen.DOOR_STRIKE, { op: "setHome", cable: "L4", home: "To Nowhere" })).toThrow();
    expect(() => applyWiringEdit(gen.DOOR_STRIKE, { op: "setHome", cable: "L2", home: "To Lock Power Supply" })).toThrow();
  });
});

describe("DS160 DIP notes", () => {
  it("B4 holds 4 s with timer restart; G1 keeps 1, 3, 7", () => {
    const rex = (s: TypicalSpec) => s.parts.find((p) => p.id === "REX")!;
    expect(rex(gen.DOOR_MAGLOCK).dipSwitch).toEqual([1, 2, 3, 5, 6, 7]);
    expect(rex(gen.DOOR_STRIKE_MOTION).dipSwitch).toEqual([1, 3, 7]);
    expect(texts(gen.DOOR_MAGLOCK)).toContain("DIP 1, 2, 3, 5, 6, 7 ON: LED on, timer restarts, fail safe, 4 sec, high sensitivity");
    expect(texts(gen.DOOR_STRIKE_MOTION)).toContain("DIP 1, 3, 7 ON: LED on, fail safe, 0.5 sec, high sensitivity");
  });
  it("A5 and library A5 print the REX-only setting, 1, 3, 7 (ledger W8)", () => {
    const note = "DIP 1, 3, 7 ON: LED on, fail safe, 0.5 sec, high sensitivity";
    for (const spec of [gen.DOOR_STRIKE, BUILTIN_A5.wiring!]) {
      expect(spec.parts.find((p) => p.id === "REX")!.dipSwitch).toEqual([1, 3, 7]);
      expect(texts(spec)).toContain(note);
      expect(wiringDiagram(spec).prims.filter((p) => p.tag === "dipSwitch")).toHaveLength(1);
    }
  });
  it("the pneumatic button's name is two lines", () => {
    expect(gen.rexPushButton().nameLines).toEqual(["Pneumatic Push Button", "(Form Z Contact)"]);
  });
});

describe("B4's sensor power in the junction box (audit/doors-v10-fixes.md)", () => {
  const l2 = gen.DOOR_MAGLOCK.cables.find((c) => c.id === "L2")!;
  it("breaks out all four L2 conductors, Green/White where the splices are", () => {
    expect(l2.boxConductors).toEqual(["Black", "Red", "Green", "White"]);
    expect(l2.boxCenter).toEqual(["Green", "White"]);
  });
  it("splices nothing onto Red or Black", () => {
    const ends = (gen.DOOR_MAGLOCK.boxSplices ?? []).flatMap((s) => s.ends.filter((e) => e.cable === "L2").map((e) => e.color));
    expect(ends.sort()).toEqual(["Green", "White"]);
  });
});

describe("every cable is in the one table and draws all its conductors", () => {
  const types = defaultCableTypes();
  /** "22AWG – 1P, 18AWG – 2C" → 4. */
  const count = (description: string) => [...description.matchAll(/(\d+)([CP])\b/g)].reduce((n, m) => n + Number(m[1]) * (m[2] === "P" ? 2 : 1), 0);
  for (const [code, spec] of Object.entries({ A5: gen.DOOR_STRIKE, B3: gen.DOOR_PAIR_EXIT, D2: gen.DOOR_OVERHEAD, G5: gen.DOOR_SLIDER, T1: gen.TURNSTILE })) {
    it(`${code}: codes from the table, conductor counts as the table says`, () => {
      for (const c of spec.cables) {
        const row = cableTypeByCode(types, c.code);
        expect(row, `${code} ${c.id} ${c.code}`).toBeDefined();
        expect(c.conductors.length, `${code} ${c.id} ${c.code}`).toBe(count(row!.description));
      }
    });
  }
  it("T1's valid outputs are not on the lock cable", () => {
    expect(gen.TURNSTILE.cables.filter((c) => c.code === "L4")).toEqual([]);
  });
  it("D2's D1 draws all four: Red/Black on the operator, White/Green spare and labeled (ledger W9)", () => {
    const d1 = gen.DOOR_OVERHEAD.cables.find((c) => c.id === "D1")!;
    expect(d1.conductors).toHaveLength(4);
    expect(d1.conductors.filter((k) => k.spare).map((k) => k.color)).toEqual(["White", "Green"]);
    expect(d1.spareLabel).toBe("Spare");
    expect(texts(gen.DOOR_OVERHEAD).filter((s) => s === "Spare")).toHaveLength(2);
  });
  it("B3's lower REX cable cuts its Red/Black spare in the box", () => {
    const l2b = gen.DOOR_PAIR_EXIT.cables.find((c) => c.id === "L2b")!;
    expect(l2b.conductors.filter((k) => k.spare).map((k) => k.color)).toEqual(["Red", "Black"]);
    expect(texts(gen.DOOR_PAIR_EXIT).filter((s) => s === "Spare")).toHaveLength(2);
  });
});
