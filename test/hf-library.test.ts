import { describe, expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

type LibTypical = { family: string; number: number; title: string; parts: { key: number; description: string; maker: string; partNumber: string; byOthers: boolean }[] };
const lib = () => (builtinTypicalsLibrary() as unknown as { typicals: LibTypical[] }).typicals;
const byCode = (code: string) => lib().find((t) => `${t.family}${t.number}` === code);

/** KAL-622 item 2: pendant caps (Rocket arena, hub job 146 gap 7; Marine Park, hub job 166 gap 4). */
describe("KAL-622: pendant caps", () => {
  it.each(["R1", "R5"])("%s buys Verkada's ACC-MNT-HPEND-1 pendant cap", (code) => {
    expect(byCode(code)!.parts.map((p) => p.partNumber)).toContain("ACC-MNT-HPEND-1");
  });
  it("ships N39, the CD63-E on the ACC-MNT-8 cap", () => {
    expect(byCode("N39")!.parts.map((p) => p.partNumber)).toEqual(expect.arrayContaining(["ACC-MNT-8", "ACC-MNT-ARM-1"]));
  });
});
