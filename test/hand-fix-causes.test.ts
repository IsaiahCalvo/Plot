import { describe, expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** KAL-621: the door contact and REX on the library's own doors name the part EDC buys, not TBD. */
describe("KAL-621: library door rows name EDC's parts", () => {
  const lib = builtinTypicalsLibrary() as unknown as { typicals: { family: string; number: number; parts: { description: string; maker: string; partNumber: string; byOthers: boolean }[] }[] };
  const byCode = (code: string) => lib.typicals.find((t) => `${t.family}${t.number}` === code)!;
  it.each(["A1", "A2", "A3", "A5", "B6", "B7", "E1", "A10"])("%s buys a GRI 4460A contact", (code) => {
    const row = byCode(code).parts.find((p) => /Door Contact/.test(p.description))!;
    expect(`${row.maker} ${row.partNumber}`).toBe("GRI 4460A");
  });
  it.each(["A5", "B6", "B7"])("%s buys a Bosch DS160 REX", (code) => {
    const row = byCode(code).parts.find((p) => /Motion Sensor/.test(p.description))!;
    expect(`${row.maker} ${row.partNumber}`).toBe("Bosch DS160");
  });
});
