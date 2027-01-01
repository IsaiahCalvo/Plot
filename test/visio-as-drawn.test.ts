// A Visio drawing comes in as Visio draws it (KAL-1016; Survey's KAL-1017 reader, copied back).
import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { expect, it } from "vitest";
import { visioPagePdf } from "../src/document/visio-page-import.ts";
import { readVisioXml } from "../src/document/visio-read.ts";
import { visioStencilArt } from "../src/document/visio-stencil-import.ts";

const xml = (text: string) => readVisioXml(new TextEncoder().encode(text));
const cell = (name: string, value: string | number) => `<Cell N="${name}" V="${value}"/>`;
const row = (kind: string, x: number, y: number) => `<Row T="${kind}">${cell("X", x)}${cell("Y", y)}</Row>`;
const page = (shapes: string) => ({
  id: "1", name: "Page 1", image: () => undefined,
  contents: xml(`<PageContents><Shapes>${shapes}</Shapes></PageContents>`), settings: xml(`<PageSheet>${cell("PageWidth", 12)}${cell("PageHeight", 8)}</PageSheet>`),
});
async function operators(shapes: string): Promise<string> {
  const pdf = await PDFDocument.load((await visioPagePdf(page(shapes))).bytes);
  const refs = pdf.getPage(0).node.Contents();
  expect(refs).toBeInstanceOf(PDFArray);
  return (refs as PDFArray).asArray().map((ref) => new TextDecoder().decode(decodePDFRawStream(pdf.context.lookup(ref) as PDFRawStream).decode())).join("\n");
}
const line = (cells = "") => `<Shape>${cell("Width", 2)}${cell("Height", 2)}${cell("PinX", 1)}${cell("PinY", 1)}${cells}<Section N="Geometry" IX="0">${cell("NoFill", 1)}${row("MoveTo", 0, 0)}${row("LineTo", 2, 0)}</Section></Shape>`;
const box = (cells = "", words = "") => `<Shape>${cell("Width", 2)}${cell("Height", 1)}${cell("PinX", 1)}${cell("PinY", 0.5)}${cells}<Section N="Geometry" IX="0">${row("MoveTo", 0, 0)}${row("LineTo", 2, 0)}${row("LineTo", 2, 1)}${row("LineTo", 0, 1)}${row("LineTo", 0, 0)}</Section>${words}</Shape>`;
const count = (text: string, what: RegExp) => [...text.matchAll(what)].length;

it("puts an arrow at the end it belongs to, and none on a plain line", async () => {
  expect(count(await operators(line()), / m\b/g)).toBe(1);
  const arrow = await operators(line(cell("EndArrow", 4)));
  const tip = arrow.match(/144 0 m\s+([\d.]+) (-?[\d.]+) l\s+([\d.]+) (-?[\d.]+) l/);
  expect(tip, arrow).toBeTruthy();
  expect(Number(tip![1])).toBeLessThan(144);
  expect(Number(tip![2]) * Number(tip![4])).toBeLessThan(0);
  expect(await operators(line(cell("BeginArrow", 4)))).toMatch(/(^|\s)0 0 m[\s\S]*\s0 0 m\s+[\d.]+ -?[\d.]+ l/);
  expect(count(await operators(line(cell("EndArrow", 10))), / l\b/g)).toBeGreaterThan(40);
});

it("runs a connector with no path of its own between its ends", async () => {
  expect(await operators(`<Shape>${cell("Width", 3)}${cell("Height", 1)}${cell("BeginX", 1)}${cell("BeginY", 1)}${cell("EndX", 4)}${cell("EndY", 2)}</Shape>`)).toMatch(/72 72 m\s+288 144 l/);
});

it("keeps hatches, see-through fills and rounded corners", async () => {
  expect(await operators(box(cell("FillPattern", 2) + cell("FillForegnd", "#0000ff") + cell("FillBkgnd", "#ffffff")))).toMatch(/W\*\s+n\s+0 0 1 RG/);
  expect(await operators(box(cell("FillForegndTrans", 0.6)))).toMatch(/\/GS\S* gs/);
  expect(await operators(box())).not.toMatch(/ gs\b/);
  expect(await operators(box(cell("Rounding", 0.25)))).not.toMatch(/(^|\s)0 0 [ml]\b/);
});

it("writes words in other scripts in their own letters, broken lines too", async () => {
  const ink = await operators(box("", "<Text>12\u2032 6\u2033 \u0414\u0432\u0435\u0440\u044c \u05d3\u05dc\u05ea \u6f22\u5b57 \ud55c\uae00</Text>"));
  expect(ink).not.toContain("3F");
  expect(count(ink, / T[jJ]/g)).toBeGreaterThan(3);
  // A letter no face has is a question mark, so nobody reads the words as whole.
  expect(await operators(box("", "<Text>A\u{10900}</Text>"))).toContain("<3F>");
}, 30_000);

it("draws a stencil's hatch inside its outline, and mixes a see-through fill with the paper", () => {
  const art = visioStencilArt(page(box(cell("FillPattern", 2) + cell("FillForegnd", "#0000ff") + cell("FillBkgnd", "#ffffff"))));
  const hatch = art!.paths.filter((path) => path.stroke === "#0000ff");
  expect(hatch.length).toBeGreaterThan(10);
  for (const { x, y } of hatch.flatMap((path) => path.points)) {
    expect(x).toBeGreaterThan(-1e-6);
    expect(x).toBeLessThan(1 + 1e-6);
    expect(y).toBeGreaterThan(-1e-6);
    expect(y).toBeLessThan(0.5 + 1e-6);
  }
  expect(art!.paths.at(-1)).toMatchObject({ fill: null, stroke: "#000000" });
  expect(visioStencilArt(page(box(cell("FillForegnd", "#000000") + cell("FillForegndTrans", 0.5))))!.paths[0]!.fill).toBe("#808080");
});
