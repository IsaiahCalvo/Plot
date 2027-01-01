import { describe, expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";
import { EDC_R25, EDC_R26 } from "../src/document/typical-gen/presets/camera-kal606.ts";

type LibTypical = { family: string; number: number; title: string; parts: { partNumber: string; maker: string; qty?: number }[] };
const lib = () => (builtinTypicalsLibrary() as unknown as { typicals: LibTypical[] }).typicals;
const byCode = (code: string) => lib().find((t) => `${t.family}${t.number}` === code);
const partNumbers = (code: string) => byCode(code)!.parts.map((p) => p.partNumber.trim()).filter(Boolean);

function checksAndDraws(spec: TypicalSpec) {
  expect(checkCircuit(spec).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
  expect(generateTypical(spec).drawing).toBeTruthy();
}

/** Marine Park, hub job 166 gap 2: EDC's SOW buys ACC-MNT-8 + XLARM + POLE-1 for each CH52-E on a light pole. */
describe("rebuild gap 166-2: CH52-E on a pole", () => {
  it("ships R25 with the ACC-MNT-8 cap, the large arm and the pole mount, and no HPEND-1", () => {
    const parts = partNumbers("R25");
    expect(parts).toEqual(expect.arrayContaining(["CH52-E", "ACC-MNT-8", "ACC-MNT-XLARM-1", "ACC-MNT-POLE-1"]));
    expect(parts).not.toContain("ACC-MNT-HPEND-1");
  });
  it("passes the circuit checker and draws", () => checksAndDraws(EDC_R25));
});

/** Rocket arena, hub job 146 gap 7: the design buys HPEND-1 and an I-beam adapter for each pendant CH63-E. */
describe("rebuild gap 146-7: CH63-E pendant from an I-beam", () => {
  it("ships R26 with the HPEND-1 cap and VMP's IBA1 adapter", () => {
    expect(partNumbers("R26")).toEqual(expect.arrayContaining(["CH63-E", "ACC-MNT-HPEND-1", "IBA1"]));
    expect(byCode("R26")!.parts.find((p) => p.partNumber === "IBA1")!.maker).toBe("Video Mount Products");
  });
  it("R5, the plain pendant, still buys the cap and no adapter", () => {
    expect(partNumbers("R5")).toContain("ACC-MNT-HPEND-1");
    expect(partNumbers("R5")).not.toContain("IBA1");
  });
  it("passes the circuit checker and draws", () => checksAndDraws(EDC_R26));
});

/** Paterson, hub job 164 gap 4: EDC's CH63-E on a corner is CORNER-1 + XLARM-1 + HPEND-1, which R14 already is. */
describe("rebuild gap 164-4: CH63-E on a corner", () => {
  it("R14 buys the corner mount, the large arm and the HPEND-1 cap", () => {
    expect(partNumbers("R14")).toEqual(expect.arrayContaining(["CH63-E", "ACC-MNT-CORNER-1", "ACC-MNT-XLARM-1", "ACC-MNT-HPEND-1"]));
  });
});
