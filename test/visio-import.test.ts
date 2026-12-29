import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { strToU8, zipSync } from "fflate";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { expect, it } from "vitest";
import { applyAction, createProject, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { readVisio, readVisioXml } from "../src/document/visio-read.ts";
import { visioPagePdf } from "../src/document/visio-page-import.ts";
import { readVisioStencil, visioStencilBlocks } from "../src/document/visio-stencil-import.ts";

import { cell, element, fixture, row } from "./fixtures/visio.ts";

it("extracts distinct OpenXML stencil masters with normalized paths, labels and ports", () => {
  const masters = readVisioStencil(fixture("masters"), "symbols.vssx");
  expect(masters.map((item) => item.name)).toEqual(["Master 1", "Master 2"]);
  const art = masters[0]?.art;
  expect(art?.boundsIn).toEqual({ left: 0, right: 3, bottom: 0, top: 2 });
  expect(art?.paths[0]?.points.at(-1)).toEqual({ x: 1, y: 0 });
  expect(art?.ports).toEqual([{ x: 1, y: 1 / 3 }]);
  expect(art?.labels[0]?.text).toBe("Room 101");
});

it("reads legacy XML stencil geometry", () => {
  const data = '<VisioDocument><Masters><Master ID="1" Name="Door"><Shapes><Shape><Geom><MoveTo><X>0</X><Y>0</Y></MoveTo><LineTo><X>1</X><Y>1</Y></LineTo></Geom></Shape></Shapes></Master></Masters></VisioDocument>';
  const masters = readVisioStencil(strToU8(data), "door.vsx");
  expect(masters[0]?.art?.paths[0]?.points).toEqual([{ x: 0, y: 1 }, { x: 1, y: 0 }]);
});

it("keeps the Visio paper size and vector floor plan through a Plot save and Issue PDF", async () => {
  const { pages } = readVisio(fixture("pages"), "plans.vsdx");
  expect(pages.map((item) => item.name)).toEqual(["Page 1", "Page 2"]);
  const plan = await visioPagePdf(pages[1]!);
  expect((await PDFDocument.load(plan.bytes)).getPage(0).getSize()).toEqual({ width: 864, height: 576 });
  let document = applyAction({ document: createProject({ name: "Visio" }), action: { type: "createSheet", section: "B" } });
  document = applyAction({ document, action: {
    type: "placeUnderlay", sheetId: "B1", fileName: "Page 2.pdf", mimeType: "application/pdf",
    bytesBase64: encodeUnderlayBytes(plan.bytes), sourceWidth: plan.width, sourceHeight: plan.height,
  } });
  const saved = parsePlot(serializePlot(document));
  const issue = await PDFDocument.load(await renderIssuePdf(saved));
  const objects = issue.getPage(0).node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  const form = objects?.lookup(PDFName.of("UL1"));
  expect(form).toBeInstanceOf(PDFRawStream);
  const commands = new TextDecoder().decode(decodePDFRawStream(form as PDFRawStream).decode());
  expect(commands).toMatch(/0 0 m\s+216 0 l\s+216 144 l/);
  expect(commands).toContain("526F6F6D20313031");
});

it("rejects too many ZIP entries, path traversal, malformed XML and legacy binaries", () => {
  const many = Object.fromEntries(Array.from({ length: 1001 }, (_, i) => [String(i), new Uint8Array(0)]));
  expect(() => readVisio(zipSync(many), "bomb.vsdx")).toThrow(/1,000 files/);
  const oversized = zipSync({ "large.xml": strToU8("<x/>") });
  const directory = oversized.findIndex((byte, i) => byte === 0x50 && oversized[i + 1] === 0x4b && oversized[i + 2] === 1 && oversized[i + 3] === 2);
  new DataView(oversized.buffer, oversized.byteOffset).setUint32(directory + 24, 151 * 1024 * 1024, true);
  expect(() => readVisio(oversized, "bomb.vsdx")).toThrow(/150 MiB/);
  expect(() => readVisio(zipSync({ "../outside": strToU8("x") }), "escape.vsdx")).toThrow(/leaves the archive/);
  expect(() => readVisio(strToU8("<VisioDocument><Masters></VisioDocument>"), "bad.vsx")).toThrow(/Malformed/);
  expect(() => readVisio(strToU8('<!DOCTYPE x SYSTEM "file:///etc/passwd"><x/>'), "entity.vsx")).toThrow(/Malformed/);
  expect(() => readVisio(new Uint8Array(0), "old.vsd")).toThrow(/save.*\.vsdx/);
  const binary = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  expect(() => readVisioStencil(binary, "old.vss")).toThrow(/stencil as \.vssx/);
  expect(() => readVisioStencil(binary, "renamed.vssx")).toThrow(/stencil as \.vssx/);
  expect(() => readVisioStencil(fixture("pages"), "drawing.vsdx")).toThrow(/Choose a .* stencil/);
});

it("imports all selected pages through the CLI in one job edit", async () => {
  const root = mkdtempSync(join(tmpdir(), "plot-visio-test-"));
  try {
    writeFileSync(join(root, "plans.vsdx"), fixture("pages"));
    expect(await runCommand(root, ["job", "new", "Import", "--name", "Visio Test"])).toMatchObject({ ok: true });
    expect(await runCommand(root, ["visio", "inspect", "plans.vsdx"])).toMatchObject({
      ok: true, result: { pages: [{ name: "Page 1" }, { name: "Page 2" }] },
    });
    expect(await runCommand(root, ["visio", "import-plan", "Import", "plans.vsdx", "--page", "all"])).toMatchObject({ ok: true });
    const list = await runCommand(root, ["sheet", "list", "Import"]);
    expect(list.ok).toBe(true);
    expect(JSON.stringify(list)).toContain("Page 1");
    expect(JSON.stringify(list)).toContain("Page 2");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function inlinePage(shapes: string, image?: Uint8Array) {
  return {
    id: "1", name: "Test",
    settings: readVisioXml(strToU8(`<PageSheet>${cell("PageWidth", 12)}${cell("PageHeight", 8)}</PageSheet>`)),
    contents: readVisioXml(strToU8(element("PageContents", `<Shapes>${shapes}</Shapes>`))),
    image: () => image,
  };
}

async function pageOperators(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes);
  const contents = pdf.getPage(0).node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray().map((ref) => pdf.context.lookup(ref)) : [contents];
  return streams.filter((stream): stream is PDFRawStream => stream instanceof PDFRawStream)
    .map((stream) => new TextDecoder().decode(decodePDFRawStream(stream).decode())).join("\n");
}

it("drops out-of-range PolylineTo points while keeping valid points and the end", async () => {
  const part = inlinePage(`<Shape><Section N="Geometry">${cell("NoFill", 1)}
    ${row("MoveTo", 0, 0)}
    <Row T="PolylineTo">${cell("X", 3)}${cell("Y", 4)}<Cell N="A" F="POLYLINE(1,1,1e308,1,2,3)"/></Row>
    </Section></Shape>`);
  const commands = await pageOperators((await visioPagePdf(part)).bytes);
  expect(commands).toMatch(/0 0 m\s+144 216 l\s+216 288 l/);
  expect(commands).not.toMatch(/Infinity|NaN|e\+308/);
  const excessive = "1,1,".repeat(10_001) + "1,1";
  const oversized = inlinePage(`<Shape><Section N="Geometry"><Row T="PolylineTo">
    <Cell N="A" F="POLYLINE(1,1,${excessive})"/></Row></Section></Shape>`);
  await expect(visioPagePdf(oversized)).rejects.toThrow(/10,000 points/);
});

it("uses the mirrored shape transform for a bitmap and caps JPEG pixels", async () => {
  const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGxoAAAAASUVORK5CYII=", "base64"));
  const shape = (flipX: number, flipY: number) => `<Shape>${cell("Width", 3)}${cell("Height", 2)}
    ${cell("PinX", 4)}${cell("PinY", 5)}${cell("LocPinX", 1)}${cell("LocPinY", 0.5)}
    ${cell("FlipX", flipX)}${cell("FlipY", flipY)}
    <ForeignData><Rel r:id="rId1"/></ForeignData></Shape>`;
  const commandsX = await pageOperators((await visioPagePdf(inlinePage(shape(1, 0), png))).bytes);
  expect(commandsX).toMatch(/-1 0 0 1 360 324 cm[\s\S]*216 0 0 144 0 0 cm[\s\S]* Do/);
  const commandsY = await pageOperators((await visioPagePdf(inlinePage(shape(0, 1), png))).bytes);
  expect(commandsY).toMatch(/1 0 0 -1 216 396 cm[\s\S]*216 0 0 144 0 0 cm[\s\S]* Do/);
  // An old Windows drawing (EMF) can't go in a PDF: a box with words sits where it was.
  const emf = Uint8Array.of(1, 0, 0, 0, 108, 0, 0, 0);
  const left = await pageOperators((await visioPagePdf(inlinePage(shape(0, 0), emf))).bytes);
  expect(left).toMatch(/216 324 m\s+432 324 l\s+432 468 l\s+216 468 l\s+h\s+S/);
  expect(left).toContain(Buffer.from("Picture not shown").toString("hex").toUpperCase());
  expect(left).not.toMatch(/ Do/);
  // A JPEG frame header that declares 5,000 × 5,000 pixels.
  const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0x13, 0x88, 0x13, 0x88, 3);
  await expect(visioPagePdf(inlinePage(shape(1, 0), jpeg))).rejects.toThrow(/too big for Plot/);
});

it("imports a stencil block through the CLI and keeps its art in the issue and job package", async () => {
  const root = mkdtempSync(join(tmpdir(), "plot-stencil-test-"));
  const run = async (...args: string[]) => {
    const reply = await runCommand(root, args);
    if (!reply.ok) throw new Error(`${args.join(" ")}: ${reply.error} ${reply.detail ?? ""}`);
    return reply;
  };
  try {
    const bytes = fixture("masters");
    writeFileSync(join(root, "symbols.vssx"), bytes);
    const { fileRoute } = await import("../src/shell/file-import.ts");
    expect(await fileRoute(new File([new Uint8Array(bytes)], "symbols.vssx"))).toBe("visio-stencil");
    expect(await fileRoute(new File([new Uint8Array(fixture("pages"))], "plans.vsdx"))).toBe("visio-plan");
    await run("job", "new", "Import", "--name", "Visio Test");
    await run("visio", "import-stencil", "Import", "symbols.vssx", "--master", "Master 1", "--category", "Sensors");
    await run("device", "add", "Import", "--block", "Master 1", "--sheet", "B01", "--at", "5,5");
    const { readPlot } = await import("../src/document/plot-store.ts");
    const document = readPlot(join(root, "Import/Visio Test.plt")).document;
    const art = document.stencil.blocks.find((block) => block.name === "Master 1")?.customArt;
    expect(art).toMatchObject({ kind: "vector", ports: [{ id: "P1", x: 23, y: 12 }] });
    expect(document.stencil.blocks.some((block) => block.name === "Master 2")).toBe(false);
    await run("job", "issue", "Import", "--out", join(root, "issue.pdf"));
    const { readFileSync } = await import("node:fs");
    expect((await PDFDocument.load(readFileSync(join(root, "issue.pdf")))).getPageCount()).toBeGreaterThan(1);
    for (const sheet of ["B01", "A02"]) {
      const pdf = join(root, `${sheet}.pdf`);
      await run("page", "render", "Import", sheet, "--pdf", pdf);
      expect(await pageOperators(readFileSync(pdf))).toMatch(/Room 101|526F6F6D20313031/);
    }
    const pack = await run("job", "export-kvjob", "Import");
    await run("job", "new", "Other", "--name", "Other");
    await run("block", "import-kvjob", "Other", join(root, (pack as { result: { kvjob: string } }).result.kvjob));
    expect(readPlot(join(root, "Other/Other.plt")).document.stencil.blocks.find((block) => block.name === "Master 1")?.customArt).toEqual(art);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 60_000);

it("imports duplicate master names and selects a master by ID", () => {
  const bytes = fixture("masters", true);
  const file = "symbols.vssx";
  expect(readVisioStencil(bytes, file).map(({ name }) => name)).toEqual(["Master 1", "Master 1"]);
  expect(visioStencilBlocks(bytes, file)).toMatchObject([{ name: "Master 1" }, { name: "Master 1 (2)" }]);
  expect(visioStencilBlocks(bytes, file, [], undefined, ["master 1"])).toMatchObject([
    { name: "Master 1 (2)" }, { name: "Master 1 (3)" },
  ]);
  expect(visioStencilBlocks(bytes, file, ["2"])).toMatchObject([{ name: "Master 1" }]);
});

it("brings a scaled Visio plan in at its paper size, with its background, styles, holes and words as drawn", async () => {
  const text = (name: string, value: string | number) => `<Cell N="${name}" V="${value}"/>`;
  const box = (x: number, y: number, w: number, h: number) => `<Section N="Geometry">${row("MoveTo", x, y)}${row("LineTo", x + w, y)}${row("LineTo", x + w, y + h)}${row("LineTo", x, y + h)}${row("LineTo", x, y)}</Section>`;
  const page = (shapes: string, more = "") => ({
    ...inlinePage(shapes),
    // 12 x 8 inches of paper at 1/8" = 1'-0": the page is saved 96 times as big.
    settings: readVisioXml(strToU8(`<PageSheet>${text("PageWidth", 1152)}${text("PageHeight", 768)}${text("PageScale", 0.125)}${text("DrawingScale", 12)}${more}</PageSheet>`)),
    styles: new Map([["3", readVisioXml(strToU8(`<StyleSheet ID="3">${text("LineColor", "#ff0000")}${text("LineWeight", 0.02)}<Section N="Character"><Row IX="0">${text("Size", 0.25)}</Row></Section></StyleSheet>`))]]),
  });
  const back = page(`<Shape LineStyle="3" TextStyle="3">${text("Width", 96)}${text("Height", 96)}${text("PinX", 96)}${text("PinY", 96)}<Section N="Geometry">${cell("NoFill", 1)}${row("MoveTo", 0, 0)}${row("LineTo", 96, 0)}</Section><Text>Background</Text></Shape>`);
  const front = { ...page(`<Shape LayerMember="0">${text("LayerMember", "0")}${text("Width", 960)}${text("Height", 480)}${text("PinX", 576)}${text("PinY", 384)}${text("LinePattern", 0)}${text("FillForegnd", "#00ff00")}${box(0, 0, 960, 480)}${box(96, 96, 96, 96)}</Shape>
    <Shape>${text("LayerMember", "1")}<Text>Hidden</Text></Shape>`, `<Section N="Layer"><Row IX="0">${text("Visible", 1)}</Row><Row IX="1">${text("Visible", 0)}</Row></Section>`), back };
  const pdf = await visioPagePdf(front);
  expect([pdf.width, pdf.height]).toEqual([864, 576]);
  const commands = await pageOperators(pdf.bytes);
  // The style sheet's red 0.02 inch line, on paper, under the page itself.
  expect(commands).toMatch(/1 0 0 RG\s+1\.44 w[\s\S]*36 36 m\s+108 36 l[\s\S]*0 1 0 rg/);
  // Both boxes in one fill, so the inner one is a hole.
  expect(commands).toMatch(/0 1 0 rg\s+72 108 m[\s\S]*144 180 m[\s\S]*h\s+f\*/);
  expect(commands).toMatch(/ 18 Tf/);
  expect(commands).not.toContain(Buffer.from("Hidden").toString("hex").toUpperCase());
});

it("reads curves as Visio draws them, and a stencil shape's own changes over its master", async () => {
  const value = (name: string, of: string | number) => `<Cell N="${name}" V="${of}"/>`;
  const master = {
    ...inlinePage(`<Shape ID="5">${value("Width", 2)}${value("Height", 1)}<Section N="Geometry" IX="0">${value("NoFill", 1)}<Row T="MoveTo" IX="1">${value("X", 0)}${value("Y", 0)}</Row><Row T="LineTo" IX="2">${value("X", 2)}${value("Y", 0)}</Row><Row T="LineTo" IX="3">${value("X", 2)}${value("Y", 1)}</Row></Section></Shape>`),
    id: "7",
  };
  // Visio saves only the row that moved and the one that went.
  const moved = `<Shape Master="7">${value("Width", 2)}${value("Height", 1)}${value("PinX", 1)}${value("PinY", 0.5)}<Section N="Geometry" IX="0"><Row T="LineTo" IX="2">${value("X", 1)}</Row><Row T="LineTo" IX="3" Del="1"/></Section></Shape>`;
  expect(await pageOperators((await visioPagePdf(inlinePage(moved), [master])).bytes)).toMatch(/0 0 m\s+72 0 l\s+S/);
  // A quarter circle as one rational curve: every point is 2 inches from the corner.
  const quarter = `<Shape>${value("Width", 2)}${value("Height", 2)}${value("PinX", 1)}${value("PinY", 1)}<Section N="Geometry" IX="0">${value("NoFill", 1)}<Row T="MoveTo" IX="1">${value("X", 2)}${value("Y", 0)}</Row><Row T="NURBSTo" IX="2">${value("X", 0)}${value("Y", 2)}${value("A", 0)}${value("B", 1)}${value("C", 0)}${value("D", 1)}${value("E", "NURBS(1,2,1,1,2,2,0,0.70710678)")}</Row></Section></Shape>`;
  const drawn = await pageOperators((await visioPagePdf(inlinePage(quarter))).bytes);
  const points = [...drawn.matchAll(/([\d.]+) ([\d.]+) l\b/g)].map((found) => Math.hypot(Number(found[1]), Number(found[2])));
  expect(points.length).toBeGreaterThan(10);
  for (const far of points) expect(far).toBeCloseTo(144, 2);
});
