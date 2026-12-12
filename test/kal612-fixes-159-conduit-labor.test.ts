// KAL-612 fixes 159, item 3: conduit past 2 in. takes NECA's rigid steel units (Champion Fiberglass, NECA Labor Units
// 2022: 2-1/2" 15, 3" 20, 3-1/2" 25, 4" 30 man-hours a 100 ft); past 4 in. stays under No rate.
import { describe, expect, it } from "vitest";
import { LABOR_RATES } from "../src/document/labor/rates.ts";

describe("conduit labor past 2 in. (fixes 159)", () => {
  it("has a NECA unit for each size up to 4 in.", () => {
    const hours = (id: string) => LABOR_RATES.find((rate) => rate.id === id)?.hours;
    expect(["cabling.conduit.25", "cabling.conduit.3", "cabling.conduit.35", "cabling.conduit.4"].map(hours)).toEqual([0.15, 0.2, 0.25, 0.3]);
    for (const id of ["cabling.conduit.25", "cabling.conduit.3", "cabling.conduit.35", "cabling.conduit.4"]) {
      expect(LABOR_RATES.find((rate) => rate.id === id)).toMatchObject({ per: "foot", crew: "cabling", system: "Network" });
    }
  });
});
