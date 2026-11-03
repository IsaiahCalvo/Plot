import { describe, expect, it } from "vitest";
import { boxesText } from "../src/document/set-schedules/bom.ts";

describe("Bill of Materials cable boxes", () => {
  it("rounds copper up to whole 1000 ft boxes once every run is measured", () => {
    expect(boxesText({ runs: 51, feet: 8057, measured: 51 }, "Ethernet, Data (CAT 6) 23AWG – 4P")).toBe("; order 9 boxes of 1000 ft");
    expect(boxesText({ runs: 1, feet: 75, measured: 1 }, "Low Voltage Power 18AWG – 2C")).toBe("; order 1 box of 1000 ft");
  });

  it("orders no boxes while a run is unmeasured, or for fiber cut to length", () => {
    expect(boxesText({ runs: 5, feet: 400, measured: 4 }, "Door Contact 22AWG – 2C")).toBe("");
    expect(boxesText({ runs: 1, feet: 422, measured: 1 }, "Fiber Optic Backbone 6 Strand, OM3 Multimode, Armored")).toBe("");
  });
});
