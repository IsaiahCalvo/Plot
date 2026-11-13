import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { fileKind, officeWords } from "../src/document/file-words.ts";
import { rankTypicals, readProducts, readWords, wantFromText, withNearModels } from "../src/document/typical-match.ts";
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
});
