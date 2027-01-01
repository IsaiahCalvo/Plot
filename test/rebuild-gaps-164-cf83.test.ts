import { describe, expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { EDC_P8 } from "../src/document/typical-gen/presets/camera-kal606.ts";

type LibTypical = { family: string; number: number; title: string; parts: { partNumber: string; maker: string }[] };
const p8 = () => (builtinTypicalsLibrary() as unknown as { typicals: LibTypical[] }).typicals.find((t) => `${t.family}${t.number}` === "P8")!;

/** Paterson, hub job 164 gap 4: EDC's CF83-E is wall mounted on ACC-MNT-ANGLE-1, not on the ceiling. */
describe("rebuild gap 164-4: CF83-E on a wall angle mount", () => {
  it("ships P8 with the CF83-E and Verkada's ACC-MNT-ANGLE-1", () => {
    expect(p8().parts.map((p) => p.partNumber.trim()).filter(Boolean)).toEqual(expect.arrayContaining(["CF83-E", "ACC-MNT-ANGLE-1"]));
  });
  it("draws one wall view, passes the circuit checker", () => {
    expect(EDC_P8.context).toMatchObject({ views: [{ mount: "surfaceWall" }] });
    expect(checkCircuit(EDC_P8).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    expect(generateTypical(EDC_P8).drawing).toBeTruthy();
  });
});
