import { describe, expect, it } from "vitest";
import { boxesText } from "../src/document/set-schedules/bom.ts";

describe("Bill of Materials cable boxes", () => {
  it("rounds copper up to whole 1000 ft boxes once every run is measured, as EDC's calcs do", () => {
    expect(boxesText({ runs: 51, feet: 8057, measured: 51 }, "Ethernet, Data (CAT 6) 23AWG – 4P")).toBe("; order 9 boxes of 1000 ft");
    expect(boxesText({ runs: 10, feet: 3120, measured: 10 }, "Alarm Bus 18AWG – 4C, Shielded")).toBe("; order 4 boxes of 1000 ft");
    expect(boxesText({ runs: 2, feet: 620, measured: 2 }, "Low Voltage Power 18AWG – 2C")).toBe("; order 1 box of 1000 ft");
  });

  it("buys a cut length or a 500 ft box for a short total, never a whole 1000 ft box (Nov 9 audit)", () => {
    // Somerset's 10 ft L2, Camden's 30 ft A7, Avon's 75 ft of AC12 patching.
    expect(boxesText({ runs: 1, feet: 10, measured: 1 }, "Lock Power 18AWG – 2C")).toBe("; order 100 ft, cut length");
    expect(boxesText({ runs: 1, feet: 75, measured: 1 }, "Low Voltage Power 18AWG – 2C")).toBe("; order 100 ft, cut length");
    // Manchester's calculator buys 300 ft cut for its 220 ft of shielded 18/4.
    expect(boxesText({ runs: 4, feet: 220, measured: 4 }, "Wireless Lock Gateway 18AWG – 4C, Shielded")).toBe("; order 300 ft, cut length");
    expect(boxesText({ runs: 4, feet: 400, measured: 4 }, "Door Contact 22AWG – 2C")).toBe("; order 400 ft, cut length");
    expect(boxesText({ runs: 6, feet: 455, measured: 6 }, "Door Contact 22AWG – 2C")).toBe("; order 1 box of 500 ft");
    expect(boxesText({ runs: 6, feet: 501, measured: 6 }, "Door Contact 22AWG – 2C")).toBe("; order 1 box of 1000 ft");
  });

  it("a composite comes on 1000 ft and 500 ft reels, a short leftover on a 500 ft one (S16-16)", () => {
    expect(boxesText({ runs: 6, feet: 310, measured: 6 }, "Access Control Card Reader Door (OSDP) L1, L2, L3, L4", true)).toBe("; order 1 reel of 500 ft");
    expect(boxesText({ runs: 20, feet: 1450, measured: 20 }, "Access Control Card Reader Door (OSDP) L1, L2, L3, L4", true)).toBe("; order 1 reel of 1000 ft and 1 of 500 ft");
  });

  it("orders no boxes while a run is unmeasured, or for fiber cut to length", () => {
    expect(boxesText({ runs: 5, feet: 400, measured: 4 }, "Door Contact 22AWG – 2C")).toBe("");
    expect(boxesText({ runs: 1, feet: 422, measured: 1 }, "Fiber Optic Backbone 6 Strand, OM3 Multimode, Armored")).toBe("");
  });
});
