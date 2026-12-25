import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { fileKind, officeWords } from "../src/document/file-words.ts";
import { rankTypicals, readProducts, readWords, typicalsNamedIn, wantFromText, withNearModels } from "../src/document/typical-match.ts";
import { applyTypicalAction } from "../src/document/typical-actions.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * The New Typical window's finder: picks, words and a dropped file's text
 * rank the EDC library by the parts each Typical's wiring draws.
 */

const library = builtinTypicalsLibrary().typicals;
const best = (text: string, kind?: Parameters<typeof wantFromText>[2]): string => typicalCode(rankTypicals(library, wantFromText(text, library, kind))[0]!.typical);

describe("typical finder", () => {
  it("reads device words, ruled-out parts and door shape", () => {
    const want = readWords("Card reader, maglock and push button, no REX, pair of doors");
    expect(want.kind).toBe("door");
    expect(want.partKinds).toEqual(expect.arrayContaining(["cardReader", "maglock", "pushButton"]));
    expect(want.partKinds).not.toContain("rex");
    expect(want.notKinds).toEqual(["rex"]);
    expect(want.door).toBe("double");
    // "Clock" is not a lock.
    expect(readWords("wireless clock").partKinds).not.toContain("lock");
  });

  it("picks the library Typical that has just what he asked for", () => {
    expect(best("Verkada reader, electric strike, REX motion sensor")).toBe("A6");
    expect(best("card reader, maglock, push button and REX")).toBe("B5");
    expect(best("double door, reader, strike, REX")).toBe("A15");
    expect(best("reader, strike, no REX")).toBe("A8");
    expect(best("Securitron M62 magnalock")).toBe("B5");
  });

  it("finds models, and a near model one family step away", () => {
    const found = readProducts("Verkada CD62-E Outdoor Dome Camera, mount ACC-MNT-PEND-1", library);
    expect(found.exact.map((p) => p.model)).toContain("ACC-MNT-PEND-1");
    expect(found.near.map((n) => [n.said, n.near.model])).toEqual([["CD62-E", "CD63-E"]]);
    // Cable and size words are not models.
    expect(readProducts("CAT6 cable, 4-inch box, 24VDC, RS485", library).exact).toEqual([]);
  });

  it("puts the near model into the copy's key rows and subtitle", () => {
    const n18 = library.find((t) => typicalCode(t) === "N18")!;
    const { near } = readProducts("Verkada CD62-E", library);
    const copy = withNearModels(n18, near);
    expect(copy.subtitle).toContain("CD62-E");
    expect(copy.parts.some((row) => row.partNumber.includes("CD62-E"))).toBe(true);
    expect(copy.parts.some((row) => row.partNumber.includes("CD63-E"))).toBe(false);
  });

  it("keeps to the kind he picked", () => {
    const ranked = rankTypicals(library, { kind: "camera", partKinds: ["strike"] });
    expect(ranked.every((row) => row.typical.kind === "camera")).toBe(true);
  });

  it("reads the words of a Visio or Word file", () => {
    const vsdx = zipSync({ "visio/pages/page1.xml": strToU8("<PageContents><Text>Verkada AD34 &amp; Bosch DS160</Text></PageContents>"), "visio/document.xml": strToU8("<x>ignored</x>") });
    expect(officeWords(vsdx)).toBe("Verkada AD34 & Bosch DS160");
    const docx = zipSync({ "word/document.xml": strToU8("<w:t>Electric strike</w:t>") });
    expect(officeWords(docx)).toBe("Electric strike");
    expect(officeWords(strToU8("not a zip"))).toBe("");
    expect(fileKind("Spec.VSDX")).toBe("office");
    expect(fileKind("cut.pdf")).toBe("pdf");
    expect(fileKind("photo.jpg")).toBe("picture");
  });

  it("names every Typical a whole file holds, the fewest that cover its models", () => {
    const text = "LOBBY: Verkada CD62-E dome on ACC-MNT-PEND-1. DOOR 101: Verkada AD34, Securitron M62 maglock. GYM: JBL AC599 (4). RACK: Shure SLXD4D, QSC Core 8 Flex, QSC CX-Q 2K4";
    const named = typicalsNamedIn(text, library);
    expect(named.map((row) => typicalCode(row.typical))).toEqual(["N12", "B5", "V28", "V30"]);
    // The door's controller and maglock land on one door Typical; the mount rides on its camera's.
    expect(named[1]!.models).toEqual(["AD34", "M62"]);
    expect(named[0]!.models).toContain("ACC-MNT-PEND-1");
    expect(named[0]!.near.map((n) => n.said)).toEqual(["CD62-E"]);
    // A mount alone starts no Typical.
    expect(typicalsNamedIn("Verkada ACC-MNT-PEND-1", library)).toEqual([]);
  });

  it("copies all the named Typicals in one action", () => {
    const lib = builtinTypicalsLibrary();
    const picks = ["B5", "V28", "V30"].map((code) => library.find((t) => typicalCode(t) === code)!);
    const host = { typicals: [], cableTypes: [], devices: [], stencil: { blocks: [] } } as unknown as Parameters<typeof applyTypicalAction>[0];
    const next = applyTypicalAction(host, { type: "copyLibraryTypicals", typicals: picks, cableTypes: lib.cableTypes, ids: ["t1", "t2", "t3"] });
    expect(next.typicals!.map((t) => [t.id, typicalCode(t)])).toEqual([["t1", "B5"], ["t2", "V28"], ["t3", "V30"]]);
    expect(next.cableTypes!.some((c) => c.code === "U6")).toBe(true);
  });
});
