import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { PDFDocument, PDFName, decodePDFRawStream, PDFRawStream, PDFArray } from "pdf-lib";
import sharp from "sharp";
import bmp from "bmp-js";
import decodeHeic from "heic-decode";
import { cadBlocks } from "../src/document/cad-block-import.ts";
import { customSymbolSvg, fitSymbol, parseCustomArt, SYMBOL_IMAGE_LIMIT } from "../src/document/custom-symbol.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

vi.mock("heic-decode", () => ({ default: vi.fn() }));

const cli = useJob();
const put = (file: string, data: string | Uint8Array): string => {
  const where = path.join(cli.root(), file);
  writeFileSync(where, data);
  return where;
};
const doc = () => readPlot(path.join(cli.root(), FILE)).document;
const block = (name: string) => doc().stencil.blocks.find((one) => one.name === name);
const add = (name: string, at: string) => cli.ok("device", "add", JOB, "--block", name, "--sheet", "B01", "--at", at);
const dxf = [
  "0", "SECTION", "2", "BLOCKS",
  "0", "BLOCK", "2", "My Sensor", "10", "0", "20", "0",
  "0", "LINE", "10", "0", "20", "0", "11", "10", "21", "4",
  "0", "CIRCLE", "10", "5", "20", "6", "40", "2", "0", "ENDBLK",
  "0", "BLOCK", "2", "*D4", "10", "0", "20", "0",
  "0", "LINE", "10", "0", "20", "0", "11", "1", "21", "2", "0", "ENDBLK",
  "0", "ENDSEC", "0", "EOF", "",
].join("\n");

async function printed(sheet: string) {
  const file = path.join(cli.root(), sheet + ".pdf");
  await cli.ok("page", "render", JOB, sheet, "--pdf", file);
  const pdf = await PDFDocument.load(readFileSync(file));
  const page = pdf.getPage(0);
  const value = page.node.Contents();
  const contents = value instanceof PDFArray ? value.asArray().map((ref) => pdf.context.lookup(ref)) : [value];
  const ink = contents.filter((stream): stream is PDFRawStream => stream instanceof PDFRawStream)
    .map((stream) => Buffer.from(decodePDFRawStream(stream).decode()).toString()).join("\n");
  return { ink, images: page.node.Resources()?.lookup(PDFName.of("XObject"))?.toString() };
}

describe("custom block art", () => {
  it("extracts named DXF blocks and prints their cubic art on the plan and legend", async () => {
    const file = put("blocks.dxf", dxf);
    expect(await cli.ok("block", "list-cad", file)).toEqual({ blocks: ["My Sensor"] });
    await cli.ok("block", "import-cad", JOB, file);
    await cli.ok("block", "import-cad", JOB, file, "--block", "*D4");
    const art = block("My Sensor")!.customArt;
    expect(art).toMatchObject({ kind: "vector", primitives: [{ kind: "path" }, { kind: "path", d: expect.stringContaining(" C ") }] });
    expect(block("*D4")!.customArt).toBeDefined();
    expect(doc().stencil.blocks.find((one) => one.id === "block-c")?.customArt).toBeUndefined();
    await add("My Sensor", "5,5");
    await cli.ok("front", "add", JOB);
    for (const sheet of ["B01", "A02"]) {
      const { ink } = await printed(sheet);
      expect(ink).toMatch(/ c[\s\S]*?\nh?\s*\n?S\b/);
    }
  }, 60_000);

  it("lists SVG symbols and named groups and reads a DWG through the existing converter", async () => {
    const file = put("blocks.svg", '<svg><defs><symbol id="speaker"><circle cx="12" cy="12" r="5"/></symbol></defs><g id="sensor" transform="translate(20 10)"><rect width="10" height="5"/></g></svg>');
    expect((await cli.ok("block", "list-cad", file)).blocks).toEqual(["speaker", "sensor"]);
    await cli.ok("block", "import-cad", JOB, file, "--block", "speaker", "--block", "sensor");
    expect(block("speaker")?.customArt).toMatchObject({ kind: "vector", primitives: [{ fill: "#000000", d: expect.stringContaining(" C ") }] });
    expect(block("sensor")?.customArt).toBeDefined();
    const dwg = new URL("./fixtures/dwg/xy-param.dwg", import.meta.url);
    const source = await cadBlocks(dwg.pathname, readFileSync(dwg));
    expect(source.names).toContain("BLOCK_XY_PARAMETER");
    expect(source.art("BLOCK_XY_PARAMETER")).toMatchObject({ kind: "vector" });
  });

  it("saves primitives with ports and turns sheet drawings into blocks", async () => {
    const primitives = JSON.stringify([{ kind: "rect", x: 2, y: 2, width: 20, height: 20, fill: "#fa2244" }, { kind: "text", x: 4, y: 13, size: 3, text: "A<&" }]);
    const ports = [{ id: "in", label: "Signal in", x: 0, y: 12 }];
    await cli.ok("block", "create-shape", JOB, "--name", "Signal", "--category", "Custom", "--primitives", primitives, "--ports", JSON.stringify(ports));
    const art = block("Signal")!.customArt!;
    expect(art).toMatchObject({ ports });
    expect(customSymbolSvg(art)).toContain("A&#60;&#38;");
    const svg = put("draw.svg", '<svg><rect width="10" height="10" fill="#fc3322"/></svg>');
    await cli.ok("shape", "svg", JOB, "B01", "--file", svg);
    const shapes = await cli.ok("shape", "list", JOB, "B01");
    await cli.ok("block", "from-shapes", JOB, "--sheet", "B01", "--shapes", shapes[0].id, "--name", "From drawing", "--category", "Custom");
    expect(block("From drawing")?.customArt).toMatchObject({ kind: "vector" });
    await add("Signal", "4,5");
    await add("From drawing", "5,5");
    expect((await printed("B01")).ink).toMatch(/\bB\*/);
    const pkg = await cli.ok("job", "export-kvjob", JOB);
    await cli.ok("job", "new", "Other", "--name", "Other");
    await cli.ok("block", "import-kvjob", "Other", path.join(cli.root(), pkg.kvjob));
    const imported = readPlot(path.join(cli.root(), "Other/Other.plt")).document;
    expect(imported.stencil.blocks.find((one) => one.name === "Signal")?.customArt).toEqual(art);
  }, 60_000);

  it("accepts BMP and AVIF uploads and validates bounded PNG symbols", async () => {
    const pixels = Buffer.alloc(4 * 4 * 4, 127);
    const bitmap = bmp.encode({ width: 4, height: 4, data: pixels }).data;
    const image = sharp({ create: { width: 8, height: 6, channels: 3, background: "#bb2233" } });
    const [avif, png] = await Promise.all([image.clone().avif().toBuffer(), image.clone().png().toBuffer()]);
    for (const [file, data] of [["pixels.bmp", bitmap], ["pixels.avif", avif]] as const) {
      await cli.ok("block", "from-image", JOB, put(file, data), "--name", file, "--category", "Custom");
      expect(block(file)?.customArt?.kind).toBe("image");
    }
    const art = { kind: "image", width: 8, height: 6, dataUri: `data:image/png;base64,${png.toString("base64")}` };
    expect(parseCustomArt(art)).toEqual(art);
    expect(() => parseCustomArt({ ...art, width: 7 })).toThrow();
  });

  it.each([
    [40_000_001, 1, "invalid dimensions or too many pixels"],
    [1.5, 2, "invalid dimensions or too many pixels"],
    [3, 2, "incomplete pixel data"],
  ])("rejects invalid decoded HEIC data (%s × %s) before saving", async (width, height, message) => {
    const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "#bb2233" } }).png().toBuffer();
    const metadata = await sharp(png).metadata();
    const metadataSpy = vi.spyOn(sharp.prototype, "metadata").mockResolvedValueOnce({ ...metadata, format: "heif", compression: "hevc" });
    const decode = vi.mocked(decodeHeic).mockResolvedValueOnce({ width, height, data: new Uint8ClampedArray(16) });
    const before = cli.revision();
    try {
      const result = await cli.fails("block", "from-image", JOB, put("picture.heic", png), "--name", "HEIC", "--category", "Custom");
      expect(decode).toHaveBeenCalledOnce();
      expect(result.error).toContain(message);
      expect(cli.revision()).toBe(before);
    } finally {
      metadataSpy.mockRestore();
      decode.mockReset();
    }
  });

  it("takes a plain SVG whole, under its file name, and draws weightless CAD lines at a readable weight (KAL-972)", async () => {
    const plain = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="black" stroke-width="4"/></svg>');
    const source = await cadBlocks("/drawings/Pull station.svg", plain);
    expect(source.names).toEqual(["Pull station"]);
    expect(source.art("Pull station")).toMatchObject({ kind: "vector", primitives: [{ kind: "path" }] });
    expect(fitSymbol([{ kind: "path", d: "M 0 0 L 100 0", stroke: "#222222", fill: null, weight: 0 }])).toMatchObject({ primitives: [{ weight: 0.6 }] });
  });

  it("normalizes an uploaded picture, prints image XObjects, and rejects invalid image art", async () => {
    const bytes = await sharp({ create: { width: 1400, height: 600, channels: 3, background: "#fac421" } }).webp().toBuffer();
    const file = put("picture.webp", bytes);
    await cli.ok("block", "from-image", JOB, file, "--name", "Picture", "--category", "Custom");
    expect(block("Picture")?.customArt).toMatchObject({ kind: "image", width: 1024, height: 439, dataUri: expect.stringMatching(/^data:image\/jpeg;base64,/) });
    await add("Picture", "5,5");
    await cli.ok("front", "add", JOB);
    for (const sheet of ["B01", "A02"]) {
      const output = await printed(sheet);
      expect(output.ink).toMatch(/\/Im\d+ Do/);
      expect(output.images).toMatch(/\/Im\d+ \d+ 0 R/);
    }
    expect(() => parseCustomArt({ kind: "image", width: 1, height: 1, dataUri: "data:image/svg+xml;base64,AAAA" })).toThrow();
    expect(() => parseCustomArt({ kind: "image", width: 1, height: 1, dataUri: "javascript:void(0)" })).toThrow();
    expect(() => parseCustomArt({ kind: "image", width: 1, height: 1, dataUri: "data:image/png;base64," + Buffer.alloc(SYMBOL_IMAGE_LIMIT + 1).toString("base64") })).toThrow();
    const before = cli.revision();
    await cli.fails("block", "from-image", JOB, put("bad.png", "<html>"), "--name", "Bad", "--category", "Custom");
    expect(cli.revision()).toBe(before);
  }, 60_000);
});
