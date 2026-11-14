// ClickUp rebuild gaps, Nov 14: Woodbury West End (hub job 103), a WilsonPro 1300 cellular booster.
import { describe, expect, it } from "vitest";
import { keyedParts } from "../src/agent/commands-typical.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { CELLULAR_M7 } from "../src/document/typical-gen/presets/cellular.ts";
import { AMP_1300 } from "../src/document/typical-gen/presets/cellular-parts.ts";
import { builtinLibraryParts } from "../src/document/typicals-builtin-wiring.ts";

describe("Woodbury West End (hub job 103)", () => {
  it("counts the parts keyed as one row: three domes on one key buy three (gap 5)", () => {
    const domes = keyedParts(CELLULAR_M7).find((row) => row.partNumber === "304412");
    expect(domes?.qty).toBe(3);
    const m7 = builtinTypicalsLibrary().typicals.find((typical) => typical.library?.id === "lib-misc-m7")!;
    expect(m7.parts.find((row) => row.partNumber === "304412")?.qty).toBe(3);
  });

  it("names the amplifier as M7's Device, gives it OUTSIDE 1 to 3, and has the -7 dB tap (gaps 2, 3)", () => {
    expect(CELLULAR_M7.leadPart).toBe("AMP");
    expect(AMP_1300.terminals.map((t) => t.text)).toEqual(expect.arrayContaining(["OUTSIDE 1", "OUTSIDE 2", "OUTSIDE 3"]));
    expect(builtinLibraryParts().map((part) => part.id)).toContain("wilsonpro-859120");
  });
});
