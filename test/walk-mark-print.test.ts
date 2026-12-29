import { zlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { picturePixels } from "../src/agent/picture-pixels.ts";
import { cleanFillStyle, fillKey, parseFillStyle } from "../src/document/fill-style.ts";
import { shapeFillSvg } from "../src/document/fill-paint.ts";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { createProject } from "../src/document/model.ts";
import { decodePngRgb, imageFromBytes, PdfPageBuilder, writeArchDPdf } from "../src/document/pdf-write.ts";
import { drawShapes } from "../src/document/print-shapes.ts";
import type { Shape } from "../src/document/shapes.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { landed, walkOf } from "./walk-kit.ts";

/** KAL-1016: a walk's signature printed on a black box, a filled and hatched shape lost its fill, and a length read 23?-0 3/4?. */
const box = [{ x: 0.1, y: 0.1 }, { x: 0.3, y: 0.1 }, { x: 0.3, y: 0.2 }, { x: 0.1, y: 0.2 }];
const mark = (id: string, shape: string, extra: object = {}) => ({ kind: "markup", id, pageId: "P1", shape, points: box, color: "#0000ff", ...extra });

async function land(marks: readonly object[]) {
  const { document } = await landed(createProject({ name: "Marks" }), await walkOf({ nodes: [], pages: [{ id: "a", turn: 0 }], marks }));
  const sheet = allSheets(document).find((one) => one.suitePage)!;
  const print = () => {
    const page = new PdfPageBuilder();
    drawShapes(page, sheet);
    return page.build();
  };
  return { document, sheet, print, shape: (id: string) => sheet.shapes.find((one) => one.id === `field-mark-${id}`) as Shape };
}

function png(colorType: number, width: number, pixels: readonly number[], extra: readonly (readonly [string, readonly number[]])[] = []): Uint8Array {
  const chunk = (type: string, data: Uint8Array): number[] => [...new Uint8Array(new Uint32Array([data.length]).buffer).reverse(), ...new TextEncoder().encode(type), ...data, 0, 0, 0, 0];
  const head = new Uint8Array([0, 0, 0, width, 0, 0, 0, 1, 8, colorType, 0, 0, 0]);
  return new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, ...chunk("IHDR", head), ...extra.flatMap(([type, data]) => chunk(type, new Uint8Array(data))), ...chunk("IDAT", zlibSync(new Uint8Array([0, ...pixels]))), ...chunk("IEND", new Uint8Array())]);
}
const SIGNATURE = png(6, 3, [0, 0, 0, 0, 10, 20, 30, 128, 1, 2, 3, 255]);

describe("a see-through picture", () => {
  it("keeps what is see-through, in each way a PNG says it", () => {
    expect([...decodePngRgb(SIGNATURE)!.alpha!]).toEqual([0, 128, 255]);
    expect([...decodePngRgb(SIGNATURE)!.rgb]).toEqual([255, 255, 255, 10, 20, 30, 1, 2, 3]);
    expect([...decodePngRgb(png(4, 2, [9, 0, 7, 255]))!.alpha!]).toEqual([0, 255]);
    expect([...decodePngRgb(png(3, 2, [0, 1], [["PLTE", [0, 0, 0, 5, 5, 5]], ["tRNS", [0]]]))!.alpha!]).toEqual([0, 255]);
    expect([...decodePngRgb(png(2, 2, [1, 2, 3, 4, 5, 6], [["tRNS", [0, 1, 0, 2, 0, 3]]]))!.alpha!]).toEqual([0, 255]);
    expect(decodePngRgb(png(6, 1, [1, 2, 3, 255]))!.alpha).toBeUndefined();
  });

  it("prints with its own mask, and a solid one as before", async () => {
    const src = `data:image/png;base64,${Buffer.from(SIGNATURE).toString("base64")}`;
    const { print } = await land([mark("sign", "image", { image: { src, width: 3, height: 1 } })]);
    const page = print();
    expect(page.images).toHaveLength(1);
    expect(page.images[0]!.alpha).toBeDefined();
    expect(Buffer.from(await writeArchDPdf([page])).toString("latin1")).toMatch(/\/SMask \d+ 0 R/);
    expect(imageFromBytes({ mimeType: "image/png", bytes: png(2, 1, [1, 2, 3]) })!.alpha).toBeUndefined();
  });

  it("reads as it looks on white where Plot looks for clear paper", async () => {
    expect([...(await picturePixels("image/png", SIGNATURE))!.rgb]).toEqual([255, 255, 255, 132, 137, 142, 1, 2, 3]);
  });
});

describe("a shape with a fill and a hatch", () => {
  const both = { width: 6, fill: "#ff0000", fillOpacity: 0.5, hatch: "crosshatch" };

  it("shows both on the desk and in print", async () => {
    const { shape, print } = await land([mark("both", "rectangle", { style: both })]);
    expect(shape("both").fill).toMatchObject({ kind: "hatch", pattern: "ANSI37", color: "#0000ff", under: { color: "#ff0000", opacity: 0.5 } });
    const svg = shapeFillSvg(shape("both"), 96);
    expect(svg).toContain('fill="#ff0000" fill-opacity="0.5"');
    expect(svg.indexOf("hatch-under")).toBeLessThan(svg.indexOf("hatch-lines"));
    const { operators } = print();
    expect(operators.indexOf("1 0 0 rg")).toBeGreaterThan(-1);
    expect(operators.indexOf("1 0 0 rg")).toBeLessThan(operators.indexOf("W* n"));
  });

  it("goes back out as it came, each of the six patterns", async () => {
    const names = ["diagonal", "back-diagonal", "crosshatch", "horizontal", "vertical", "grid"];
    const { document, sheet, shape } = await land(names.map((hatch) => mark(hatch, "rectangle", { style: { ...both, hatch } })));
    const sent = kvjobPackage(document, [{ title: `${drawingNumber(sheet.id)} ${sheet.name}`, widthPt: 2592, heightPt: 1728 }], "2026-12-29T12:00:00Z").annotations as unknown as { id: string; style: object }[];
    for (const hatch of names) expect(sent.find((one) => one.id === `field-mark-${hatch}`)!.style).toMatchObject({ hatch, fill: "#ff0000", fillOpacity: 0.5 });
    const look = (id: string) => shapeFillSvg(shape(id), 96).match(/hatch-lines" d="M(\S+) (\S+)L(\S+) (\S+?)(?:M|")/)!.slice(1).map(Number) as [number, number, number, number];
    const [, ya, , yb] = look("horizontal");
    expect(ya).toBeCloseTo(yb, 1);
    const [xa, , xb] = look("vertical");
    expect(xa).toBeCloseTo(xb, 1);
  });

  it("keeps the color through a save, a new pattern and back to Solid", () => {
    const fill = parseFillStyle({ kind: "hatch", pattern: "ANSI31", color: "#0000ff", scale: 1, angleDeg: 0, under: { color: "#ff0000", opacity: 0.5 } })!;
    expect(fill).toMatchObject({ under: { color: "#ff0000", opacity: 0.5 } });
    expect(cleanFillStyle({ pattern: "ANSI37" }, fill)).toMatchObject({ pattern: "ANSI37", under: { color: "#ff0000", opacity: 0.5 } });
    expect(cleanFillStyle({ kind: "solid" }, fill)).toEqual({ kind: "solid", color: "#ff0000", opacity: 0.5 });
    expect(fillKey(fill)).not.toBe(fillKey(cleanFillStyle({ kind: "hatch" }, { kind: "none" })));
  });
});

it("prints a length with the walk's own foot and inch marks", async () => {
  const { print } = await land([mark("len", "line", { points: box.slice(0, 2), measure: { kind: "length", dim: { leader: 20 } }, reading: "23\u2032-0 3/4\u2033", style: { width: 2 } })]);
  const { operators } = print();
  expect(operators).not.toContain("(23?");
  expect(operators).toContain("%PlotUnicode /F1");
});
