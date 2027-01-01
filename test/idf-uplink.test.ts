import { describe, expect, it } from "vitest";
import { defaultCableTypes, findCableType } from "../src/document/cable-types.ts";
import { defaultBackboneCables, fiberBackboneCables } from "../src/document/closet-actions.ts";

const types = defaultCableTypes();
const codes = (items: ReturnType<typeof defaultBackboneCables>) => items.map((item) => `${item.count} ${findCableType(types, item.cableTypeId)?.code}`);

describe("an IDF's default uplink (Isaiah, 2026-10-02)", () => {
  it("is one CAT6 to the owner's switch inside one building", () => {
    expect(codes(defaultBackboneCables(types))).toEqual(["1 A1"]);
    expect(codes(defaultBackboneCables(types, true, 300))).toEqual(["1 A1"]);
  });

  it("is 6-strand OM3 armored multimode fiber between buildings or past 300 ft", () => {
    expect(codes(defaultBackboneCables(types, false))).toEqual(["1 N1"]);
    expect(codes(defaultBackboneCables(types, true, 301))).toEqual(["1 N1"]);
    const n1 = types.find((type) => type.code === "N1")!;
    expect(n1.description).toBe("6 Strand, OM3 Multimode, Armored");
  });

  it("keeps single mode as a pick", () => {
    expect(codes(fiberBackboneCables(types))).toEqual(["1 N1"]);
    expect(codes(fiberBackboneCables(types, true))).toEqual(["1 N2"]);
  });
});
