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
import { readVisioStencil } from "../src/document/visio-stencil-import.ts";

const visio = "http://schemas.microsoft.com/office/visio/2012/main";
const rels = "http://schemas.openxmlformats.org/package/2006/relationships";
const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const type = "http://schemas.microsoft.com/visio/2010/relationships";
const link = (id: string, kind: string, target: string) => `<Relationship Id="${id}" Type="${type}/${kind}" Target="${target}"/>`;
const relationships = (body: string) => `<Relationships xmlns="${rels}">${body}</Relationships>`;
const element = (name: string, body: string) => `<${name} xmlns="${visio}" xmlns:r="${office}">${body}</${name}>`;
const cell = (name: string, value: number) => `<Cell N="${name}" V="${value}"/>`;
const row = (kind: string, x: number, y: number) => `<Row T="${kind}">${cell("X", x)}${cell("Y", y)}</Row>`;
const artwork = `<Shapes><Shape ID="1">${cell("Width", 3)}${cell("Height", 2)}
<Section N="Geometry">${cell("NoFill", 1)}${row("MoveTo", 0, 0)}${row("LineTo", 3, 0)}${row("LineTo", 3, 2)}</Section>
<Section N="Connection">${row("Connection", 3, 1)}</Section>
<Text>Room <cp IX="0"/>101</Text></Shape></Shapes>`;

function fixture(kind: "masters" | "pages") {
  const master = kind === "masters";
  const item = master ? "Master" : "Page";
  const contents = master ? "MasterContents" : "PageContents";
  const stem = item.toLowerCase();
  const entries = [1, 2];
  const settings = master ? "" : `<PageSheet>${cell("PageWidth", 12)}${cell("PageHeight", 8)}</PageSheet>`;
  const contentTypes = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/></Types>';
  const parts: Record<string, string> = {
    "[Content_Types].xml": contentTypes,
    "_rels/.rels": relationships(link("rId1", "document", "visio/document.xml")),
    "visio/document.xml": element("VisioDocument", ""),
    "visio/_rels/document.xml.rels": relationships(link("rId1", kind, `${kind}/${kind}.xml`)),
    [`visio/${kind}/${kind}.xml`]: element(item + "s", entries.map((n) => `<${item} ID="${n}" Name="${item} ${n}">${settings}<Rel r:id="rId${n}"/></${item}>`).join("")),
    [`visio/${kind}/_rels/${kind}.xml.rels`]: relationships(entries.map((n) => link(`rId${n}`, stem, `./${stem}${n}.xml`)).join("")),
  };
  for (const n of entries) parts[`visio/${kind}/${stem}${n}.xml`] = element(contents, artwork);
  return zipSync(Object.fromEntries(Object.entries(parts).map(([name, xml]) => [name, strToU8(xml)])));
}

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
  const contents = pdf.getPage(0).node.lookup(PDFName.of("Contents"), PDFArray);
  return new TextDecoder().decode(decodePDFRawStream(contents.lookup(0) as PDFRawStream).decode());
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
  // A JPEG frame header that declares 5,000 × 5,000 pixels.
  const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0x13, 0x88, 0x13, 0x88, 3);
  await expect(visioPagePdf(inlinePage(shape(1, 0), jpeg))).rejects.toThrow(/16 million pixels/);
});
