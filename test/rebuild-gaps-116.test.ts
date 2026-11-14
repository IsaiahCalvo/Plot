import { describe, expect, it } from "vitest";
import { boxesText } from "../src/document/set-schedules/bom.ts";

describe("one short composite run is a 100 ft cut (South River trailer, hub job 116 gap 3)", () => {
  it("orders 100 ft for a 75 ft run and reels past that", () => {
    expect(boxesText({ runs: 1, feet: 75, measured: 1 }, "Composite", true)).toBe("; order 100 ft, cut length");
    expect(boxesText({ runs: 3, feet: 300, measured: 3 }, "Composite", true)).toBe("; order 1 reel of 500 ft");
  });
});
