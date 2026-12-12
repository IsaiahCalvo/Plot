import { describe, expect, it } from "vitest";
import { systemFromWords } from "../src/document/closet-homes.ts";

/** Regressions the Nov 15 re-check of jobs 59 to 117 found. */

describe("rebuild re-check Nov 15", () => {
  it("job 88: a cellular gateway is network gear again, while a booster's antenna stays out of every system", () => {
    expect(systemFromWords("network Network Cellular Gateway")).toBe("network");
    expect(systemFromWords("misc Miscellaneous Cellular Panel Antenna")).toBeNull();
    expect(systemFromWords("WilsonPro booster")).toBeNull();
  });
});
