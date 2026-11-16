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

/** KAL-622 item 3: the CY53-E flat to an exterior wall, no mount box (Manasquan DPW, hub job 77 gap 1). */
describe("KAL-622: CY53-E flat to an exterior wall", () => {
  it("ships R24 with the camera and the outlet's junction box only", () => {
    const r24 = byCode("R24")!;
    expect(r24.parts.map((p) => p.partNumber.trim() || p.description)).toEqual(["CY53-E", "Junction Box (See Note 2)"]);
  });
  it("passes the circuit checker and draws", async () => {
    const { EDC_R24 } = await import("../src/document/typical-gen/presets/camera-mounts.ts");
    const { checkCircuit } = await import("../src/document/circuit/check.ts");
    const { generateTypical } = await import("../src/document/typical-gen/detail.ts");
    expect(checkCircuit(EDC_R24).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    expect(generateTypical(EDC_R24).drawing).toBeTruthy();
  });
});
