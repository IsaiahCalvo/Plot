import { describe, expect, it } from "vitest";
import { dropTextOutside } from "../src/document/pdf-text-crop.ts";

/**
 * A cropped plan kept every hidden word in the issued PDF's text layer: Find landed on the architect's
 * title block notes on a Sheet that shows one wing (Rahway Franklin gap 11). Words wholly outside the
 * crop leave the content; every other byte stays.
 */

const bytes = (text: string): Uint8Array => Uint8Array.from(text, (ch) => ch.charCodeAt(0));
const text = (data: Uint8Array | null): string => (data ? String.fromCharCode(...data) : "null");
const keep = { x0: 100, y0: 100, x1: 300, y1: 300 };
const drop = (content: string): string => text(dropTextOutside(bytes(content), keep));

describe("words a crop hides", () => {
  it("leave the content when they sit wholly outside it, and stay when inside", () => {
    const out = drop("BT /F1 10 Tf 1 0 0 1 150 150 Tm (ROOM 104) Tj 1 0 0 1 900 900 Tm (TITLE BLOCK) Tj ET");
    expect(out).toContain("(ROOM 104) Tj");
    expect(out).not.toContain("TITLE BLOCK");
    expect(out).toContain("1 0 0 1 900 900 Tm");
  });

  it("stay when the line starts outside and could reach in", () => {
    const content = "BT /F1 10 Tf 1 0 0 1 60 150 Tm (A LONG NOTE THAT RUNS INTO THE CROP) Tj ET";
    expect(drop(content)).toBe(content);
  });

  it("stay or go as one line: words after a font change ride the same place", () => {
    // The second run starts where the first ended, which this reader does not measure: the line is judged whole.
    const near = "BT /F1 10 Tf 1 0 0 1 40 150 Tm (OUT) Tj /F2 10 Tf (AND ON INTO THE CROP) Tj ET";
    expect(drop(near)).toBe(near);
    const far = drop("BT /F1 10 Tf 1 0 0 1 900 900 Tm (OUT) Tj /F2 10 Tf (STILL OUT) Tj ET");
    expect(far).not.toContain("OUT");
    expect(far).toContain("/F2 10 Tf");
  });

  it("follow the page's own transforms", () => {
    // Drawn at 10,10 in a space moved by 140,140: inside the crop.
    const inside = "q 1 0 0 1 140 140 cm BT /F1 10 Tf 10 10 Td (IN) Tj ET Q";
    expect(drop(inside)).toBe(inside);
    expect(drop("q 1 0 0 1 800 800 cm BT /F1 10 Tf 10 10 Td (GONE) Tj ET Q")).not.toContain("GONE");
  });

  it("keep the move to the next line that ' and \" make", () => {
    const out = drop("BT /F1 10 Tf 12 TL 1 0 0 1 900 900 Tm (ONE) ' 1 2 (TWO) \" ET");
    expect(out).not.toContain("ONE");
    expect(out).not.toContain("TWO");
    expect(out.match(/T\*/g)).toHaveLength(2);
    expect(out).toContain("1 Tw 2 Tc");
  });

  it("read kerned arrays, hex strings and brackets inside strings", () => {
    const out = drop("BT /F1 10 Tf 900 900 Td [(TI) -20 (TLE) 15 <424C4F434B>] TJ 1 0 0 1 150 150 Tm (A \\(B\\) (C) \\051) Tj ET");
    expect(out).not.toContain("TLE");
    expect(out).toContain("(A \\(B\\) (C) \\051) Tj");
  });

  it("give the same bytes back when nothing is hidden", () => {
    const data = bytes("0 0 m 10 10 l S BT /F1 10 Tf 150 150 Td (IN) Tj ET");
    expect(dropTextOutside(data, keep)).toBe(data);
  });

  it("touch nothing they cannot read for sure", () => {
    expect(dropTextOutside(bytes("BI /W 1 /H 1 ID \u0000 EI BT /F1 10 Tf 900 900 Td (X) Tj ET"), keep)).toBeNull();
    expect(dropTextOutside(bytes("BT /F1 10 Tf 900 900 Td (unclosed Tj ET"), keep)).toBeNull();
    expect(dropTextOutside(bytes("BT /F1 10 Tf 900 900 Td (X) Tj"), keep)).toBeNull();
    // A graphics change inside the text: the rest of that line stays.
    const mixed = "BT /F1 10 Tf 900 900 Td q (X) Tj Q ET";
    expect(drop(mixed)).toBe(mixed);
  });
});
