// KAL-612 fixes 159, item 1: Q18 (CB63-TE on a wall) buys and keys its ACC-MNT-SJBOX-1 as Q7 does (Verkada mount matrix,
// help.verkada.com 10706965), and the Avigilon H5A multisensors (camera only, per the H5A multisensor datasheet) buy and
// key their H5AMH-DO-COVR1 dome cover, and on a surface ceiling the H5AMH-AD-DOME1 adapter.
import { describe, expect, it } from "vitest";
import { typicalGenInput } from "../src/document/typical-gen-input.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";

const library = builtinTypicalsLibrary();
const parts = (code: string) => library.typicals.find((t) => typicalCode(t) === code)!.parts.filter((p) => (p.qty ?? 1) > 0).map((p) => p.partNumber);
const keyed = (code: string) => typicalGenInput(library.typicals.find((t) => typicalCode(t) === code)!)?.keyExtras?.map((k) => k.text);

describe("keyed extras past the drawing (fixes 159)", () => {
  it("Q18 buys its square junction box and keys it; its Ditek stays unbought", () => {
    expect(parts("Q18")).toEqual(["CB63-TE", "ACC-MNT-SJBOX-1"]);
    expect(keyed("Q18")).toEqual(["Verkada, Square Junction Box Mount, ACC-MNT-SJBOX-1"]);
  });

  it("each H5A multisensor buys its dome cover, and a ceiling one its surface adapter", () => {
    for (const code of ["R42", "R44", "R46", "R47"]) {
      expect(parts(code).slice(1)).toEqual(["H5AMH-AD-DOME1", "H5AMH-DO-COVR1"]);
      expect(keyed(code)).toEqual(["Avigilon, Outdoor Surface Adapter, H5AMH-AD-DOME1", "Avigilon, Dome Cover, Clear, H5AMH-DO-COVR1"]);
    }
    for (const code of ["R43", "R45"]) {
      expect(parts(code)).toContain("H5AMH-AD-PEND1");
      expect(parts(code)).not.toContain("H5AMH-AD-DOME1");
      expect(keyed(code)).toEqual(["Avigilon, Dome Cover, Clear, H5AMH-DO-COVR1"]);
    }
    // R48 is another camera (no H5A multisensor): no extras.
    expect(keyed("R48")).toBeUndefined();
  });
});
