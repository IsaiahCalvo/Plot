import { describe, expect, it } from "vitest";
import { dxfToPdf } from "../src/document/dxf-to-pdf.ts";
import { readDxf } from "../src/document/dxf-read.ts";
import { textCorners } from "../src/document/dxf-extents.ts";
import { mtextLines } from "../src/document/dxf-text.ts";

/** Floor plans made in ways AutoCAD, Revit and other programs do, drawn beside a second reader (ezdxf). */
type Tag = string | number;
const dxf = (entities: Tag[], blocks: Tag[] = []): Uint8Array =>
  new TextEncoder().encode([
    ...(blocks.length > 0 ? [0, "SECTION", 2, "BLOCKS", ...blocks, 0, "ENDSEC"] : []),
    0, "SECTION", 2, "ENTITIES", 0, "LINE", 8, "0", 10, 0, 20, 0, 11, 480, 21, 360, ...entities, 0, "ENDSEC", 0, "EOF",
  ].join("\n"));

async function wordsOf(bytes: Uint8Array) {
  const pdfjs = (await import(/* @vite-ignore */ "pdfjs-dist/legacy/build/pdf.mjs")) as typeof import("pdfjs-dist");
  const pdf = await pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
  const text = await (await pdf.getPage(1)).getTextContent();
  await pdf.destroy();
  return text.items.flatMap((item) => ("str" in item && item.str.trim() ? [{ str: item.str, width: item.width, turn: item.transform as number[] }] : []));
}

describe("DXF floor plans made in odd ways", () => {
  it("fills the run between the two points of Fit and Aligned words, and follows its slope", async () => {
    const between = (code: number, y: number, y2: number): Tag[] => [0, "TEXT", 8, "0", 1, "WIDE", 40, 10, 10, 100, 20, y, 72, code, 11, 300, 21, y2];
    const made = await dxfToPdf(dxf([...between(5, 50, 50), ...between(3, 150, 200)]), "fit.dxf");
    const k = made.scale.paperInPerWorldIn * 72;
    const [fit, aligned] = await wordsOf(made.bytes);
    expect(fit!.width).toBeCloseTo(200 * k, 0);
    // Fit keeps its height; Aligned grows with its width.
    expect(Math.hypot(fit!.turn[2]!, fit!.turn[3]!) * 0.718).toBeCloseTo(10 * k, 0);
    expect(Math.hypot(aligned!.turn[2]!, aligned!.turn[3]!) * 0.718).toBeGreaterThan(30 * k);
    expect(Math.atan2(aligned!.turn[1]!, aligned!.turn[0]!)).toBeCloseTo(Math.atan2(50, 200), 3);
    // The page keeps room for the whole run.
    const [text] = readDxf(dxf(between(5, 50, 50))).texts;
    expect(Math.max(...textCorners(text!).map((corner) => corner.x))).toBeCloseTo(300, 6);
  });

  it("prints letters Helvetica lacks", async () => {
    const made = await dxfToPdf(dxf([0, "TEXT", 8, "0", 1, "Größe Ω 東京 План", 40, 10, 10, 20, 20, 50]), "letters.dxf");
    expect((await wordsOf(made.bytes)).map((word) => word.str).join(" ").replace(/\s+/g, " ")).toBe("Größe Ω 東京 План");
  });

  it("sets each line of an MTEXT at the height most of its letters take", () => {
    expect(mtextLines("{\\fArial|b0;\\H5;TITLE}\\Pbody \\H2x;b\\H0.5x;ody", 2.5)).toEqual([{ text: "TITLE", size: 2 }, { text: "body body", size: 1 }]);
    // A small stacked fraction leaves the words beside it at their own height.
    expect(mtextLines("6'-10{\\H0.7x;\\S11/16;}\"", 10)).toEqual([{ text: "6'-10 11/16\"", size: 1 }]);
    const [text] = readDxf(dxf([0, "MTEXT", 8, "0", 10, 5, 20, 5, 40, 2.5, 1, "\\H10;BIG\\Psmall"])).texts;
    expect(text).toMatchObject({ height: 2.5, lines: ["BIG", "small"], sizes: [4, 4] });
  });

  it("draws 3D faces and meshes from above, each edge once", () => {
    const face = (hidden: number): Tag[] => [0, "3DFACE", 8, "0", 10, 0, 20, 0, 30, 0, 11, 10, 21, 0, 31, 0, 12, 10, 22, 10, 32, 5, 13, 0, 23, 10, 33, 5, 70, hidden];
    expect(readDxf(dxf(face(0))).paths).toHaveLength(1 + 4);
    expect(readDxf(dxf(face(5))).paths).toHaveLength(1 + 2);
    // A wall stood on edge is one line from above.
    expect(readDxf(dxf([0, "3DFACE", 8, "0", 10, 0, 20, 0, 30, 0, 11, 10, 21, 0, 31, 0, 12, 10, 22, 0, 32, 9, 13, 0, 23, 0, 33, 9])).paths).toHaveLength(1 + 1);
    const vertex = (flags: number, x: number, y: number, names: number[] = []): Tag[] => [0, "VERTEX", 8, "0", 10, x, 20, y, 70, flags, ...names.flatMap((n, i) => [71 + i, n])];
    const square = [[0, 0], [10, 0], [10, 10], [0, 10]] as const;
    // Two triangles whose shared edge is hidden.
    const polyface = [0, "POLYLINE", 8, "0", 66, 1, 70, 64, ...square.flatMap(([x, y]) => vertex(192, x, y)), ...vertex(128, 0, 0, [1, 2, -3]), ...vertex(128, 0, 0, [-1, 3, 4]), 0, "SEQEND"];
    expect(readDxf(dxf(polyface)).paths).toHaveLength(1 + 4);
    const grid = [0, "POLYLINE", 8, "0", 66, 1, 70, 16, 71, 3, 72, 2, ...[0, 1, 2].flatMap((r) => [0, 1].flatMap((c) => vertex(64, c, r))), 0, "SEQEND"];
    expect(readDxf(dxf(grid)).paths).toHaveLength(1 + 7);
    const mesh = [0, "MESH", 8, "0", 92, 4, ...square.flatMap(([x, y]) => [10, x, 20, y, 30, 0]), 93, 5, 90, 4, 90, 0, 90, 1, 90, 2, 90, 3, 94, 0];
    expect(readDxf(dxf(mesh)).paths).toHaveLength(1 + 4);
  });

  it("shows a block's fixed words once, and never the words a reference has yet to fill in", () => {
    const def = (tag: string, words: string, flags: number): Tag[] => [0, "ATTDEF", 8, "0", 10, 0, 20, 0, 40, 5, 1, words, 2, tag, 70, flags];
    const block = [0, "BLOCK", 2, "DOOR", 10, 0, 20, 0, ...def("TYPE", "FIRE DOOR", 2), ...def("NO", "number?", 0), ...def("ID", "secret", 3), 0, "ENDBLK"];
    const insert: Tag[] = [0, "INSERT", 8, "0", 2, "DOOR", 10, 50, 20, 50];
    const words = (entities: Tag[]): string[] => readDxf(dxf(entities, block)).texts.flatMap((text) => text.lines);
    expect(words(insert)).toEqual(["FIRE DOOR"]);
    expect(words([...insert, 66, 1, 0, "ATTRIB", 8, "0", 10, 50, 20, 50, 40, 5, 1, "FIRE DOOR", 2, "TYPE", 70, 2, 0, "SEQEND"])).toEqual(["FIRE DOOR"]);
  });
});
