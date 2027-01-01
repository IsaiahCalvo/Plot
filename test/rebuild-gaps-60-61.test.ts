import { describe, expect, it } from "vitest";
import { drawnPartText } from "../src/document/drawn-part-checks.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** ClickUp rebuild jobs 60 (Loki 3PL, BP32) and 61 (Herno, BR13 contacts): a part typed over a Typical that draws another. */

describe("rebuild gaps 60-61", () => {
  it("a BP32 typed over I1's BP52 points at library I12, and a BR13 over a GRI contact at the new I16", () => {
    expect(drawnPartText({ typical: "I1", key: 1, row: "Verkada BP32", drawn: "Verkada BP52" })).toMatch(/Library Typical I12 is drawn and wired for Verkada BP32: .*--typical I12/);
    expect(drawnPartText({ typical: "I3", key: 1, row: "Verkada BR13", drawn: "GRI 4460A" })).toMatch(/Library Typical I16/);
    const i16 = builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-alarm-i16")!;
    expect(i16.parts.map((row) => row.partNumber)).toEqual(["BR13-HW"]);
    // A part the library has no Typical for still gets the swap words.
    expect(drawnPartText({ typical: "B1", key: 1, row: "Schlage M420P", drawn: "Securitron M62" })).toMatch(/swap-part/);
  });
});
