import { describe, expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

type LibTypical = { family: string; number: number; title: string; parts: { partNumber: string }[] };
const partNumbers = (code: string) =>
  (builtinTypicalsLibrary() as unknown as { typicals: LibTypical[] }).typicals.find((t) => `${t.family}${t.number}` === code)!.parts.map((p) => p.partNumber.trim()).filter(Boolean);

/**
 * Lebanon Library, hub job 155 gap 2: the calc buys ACC-MNT-CJBOX-1 for the indoor CD53s. The CD53 Block keeps N14 on the
 * recessed REC-2 (a drop ceiling's tile takes it); a hard ceiling takes N21 by `--typical N21`.
 */
describe("rebuild gap 155-2: indoor CD53 on a circle junction box", () => {
  it("N21 is in the library: the CD53 on ACC-MNT-CJBOX-1, no REC-2", () => {
    expect(partNumbers("N21")).toEqual(expect.arrayContaining(["CD53", "ACC-MNT-CJBOX-1"]));
    expect(partNumbers("N21")).not.toContain("ACC-MNT-REC-2");
  });
  it("N14, the CD53 Block's default, stays on the recessed mount", () => {
    expect(partNumbers("N14")).toContain("ACC-MNT-REC-2");
  });
});
