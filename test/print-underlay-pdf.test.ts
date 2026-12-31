import { readFileSync } from "node:fs";
import path from "node:path";
import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef, PDFString, rgb } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, inspectIssuePdf, renderIssuePdf } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { ARCH_D_HEIGHT_PT, n, PT_PER_IN } from "../src/document/pdf-write.ts";
import { underlayFormMatrix } from "../src/document/print-underlay-pdf.ts";

type Doc = ReturnType<typeof createProject>;

const DEMO_PDF = readFileSync(path.resolve(import.meta.dirname, "../scripts/demo/demo-floor-plan.pdf"));

function withPdfUnderlay(bytes: Uint8Array, page = 1, pageCount = 1, size = { w: 3024, h: 2160 }): Doc {
  let document = applyAction({ document: createProject({ name: "Underlay Job" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  document = applyAction({
    document,
    action: {
      type: "placeUnderlay", sheetId: "B1", fileName: "Plan.pdf", mimeType: "application/pdf",
      bytesBase64: encodeUnderlayBytes(bytes), page, pageCount, sourceWidth: size.w, sourceHeight: size.h,
    },
  });
  return document;
}

function sheetOf(document: Doc): Sheet {
  return document.sections.find((section) => section.letter === "B")!.sheets[0]!;
}

function streamText(doc: PDFDocument, ref: unknown): string {
  const stream = doc.context.lookup(ref as PDFRef) as PDFRawStream;
  return new TextDecoder("latin1").decode(decodePDFRawStream(stream).decode());
}

async function issued(document: Doc): Promise<{ page: string; form: string | null }> {
  const bytes = await renderIssuePdf(document);
  const doc = await PDFDocument.load(bytes);
  const node = doc.getPage(0).node;
  const page = streamText(doc, node.get(PDFName.of("Contents")));
  const xobjects = node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  const formRef = xobjects?.get(PDFName.of("UL1"));
  return { page, form: formRef ? streamText(doc, formRef) : null };
}

describe("a PDF Underlay prints as vector artwork", () => {
  it("copies the demo floor plan's drawing into the Viewport, under the Devices", async () => {
    const document = withPdfUnderlay(DEMO_PDF);
    const { page, form } = await issued(document);
    expect(form).toContain("432 366.03 m 1368 366.03 l S");
    expect(form).toContain("(OFFICE 104) Tj");
    const view = viewportBoxInches(sheetOf(document));
    const clip = `${n(view.x * PT_PER_IN)} ${n(ARCH_D_HEIGHT_PT - (view.y + view.h) * PT_PER_IN)} ${n(view.w * PT_PER_IN)} ${n(view.h * PT_PER_IN)} re W n`;
    const at = page.indexOf("/UL1 Do");
    expect(at).toBeGreaterThan(0);
    const before = page.slice(0, at);
    expect(before.slice(before.lastIndexOf("q\n"))).toContain(clip);
    // Toned to Underlay Gray by a Screen blend after the plan, before anything Plot draws.
    expect(page.indexOf("/ULscr gs 0.715 0.73 0.761 rg")).toBeGreaterThan(at);
    expect(page).not.toContain("(Plan.pdf) Tj");
    const underlay = sheetOf(document).viewport.underlay!;
    const m = /([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) cm\n\/ULreset/.exec(before)!.slice(1).map(Number);
    const placeLeft = (view.x + underlay.placement.xIn) * PT_PER_IN;
    const placeBottom = ARCH_D_HEIGHT_PT - (view.y + underlay.placement.yIn + underlay.placement.heightIn) * PT_PER_IN;
    expect(m[4]).toBeCloseTo(placeLeft, 2);
    expect(m[5]).toBeCloseTo(placeBottom, 2);
    expect(m[0]! * 3024).toBeCloseTo(underlay.placement.widthIn * PT_PER_IN, 2);
  });

  it("leaves the plan off when the Underlay layer is hidden", async () => {
    const document = withPdfUnderlay(DEMO_PDF);
    const hidden = applyAction({ document, action: { type: "setSheetLayerHidden", sheetId: "B1", layerId: sheetOf(document).viewport.underlay!.layerId, hidden: true } });
    const { page, form } = await issued(hidden);
    expect(form).toBeNull();
    expect(page).not.toContain("/UL1 Do");
    expect(page).not.toContain("(Plan.pdf) Tj");
  });

  it("prints only the placed page of a multi-page PDF", async () => {
    const source = await PDFDocument.create();
    source.addPage([600, 400]).drawRectangle({ x: 11, y: 11, width: 50, height: 50, color: rgb(0, 0, 0) });
    source.addPage([600, 400]).drawRectangle({ x: 222, y: 33, width: 70, height: 40, color: rgb(0, 0, 0) });
    const document = withPdfUnderlay(await source.save(), 2, 2, { w: 600, h: 400 });
    const bytes = await renderIssuePdf(document);
    expect(inspectIssuePdf(bytes).pageCount).toBe(1);
    const { form } = await issued(document);
    expect(form).toContain("1 0 0 1 222 33 cm");
    expect(form).not.toContain("1 0 0 1 11 11 cm");
  });

  it("falls back to the labeled box for broken or encrypted bytes, and Issue still succeeds", async () => {
    const broken = withPdfUnderlay(new TextEncoder().encode("%PDF-1.7 this is not really a PDF"));
    const locked = await PDFDocument.create();
    locked.addPage([600, 400]);
    locked.context.trailerInfo.Encrypt = locked.context.register(locked.context.obj({ Filter: "Standard", V: 2, R: 3 }));
    const encrypted = withPdfUnderlay(await locked.save(), 1, 1, { w: 600, h: 400 });
    for (const document of [broken, encrypted]) {
      const { page, form } = await issued(document);
      expect(form).toBeNull();
      expect(page).toContain("(Floor plan) Tj");
      expect(page).toContain("(Plan.pdf) Tj");
    }
  });

  it("turns a /Rotate 90 page the way pdf.js shows it", () => {
    const source = { box: { left: 0, bottom: 0, right: 600, top: 400 }, rotation: 90 as const };
    const m = underlayFormMatrix(source as never, { x: 1, y: 1, w: 4, h: 6 });
    const apply = (x: number, y: number) => [m[0]! * x + m[2]! * y + m[4]!, m[1]! * x + m[3]! * y + m[5]!];
    // The source's top-left corner lands at the placed box's top-right.
    const [tx, ty] = apply(0, 400);
    expect(tx).toBeCloseTo(5 * PT_PER_IN, 6);
    expect(ty).toBeCloseTo(ARCH_D_HEIGHT_PT - 1 * PT_PER_IN, 6);
  });
});

describe("a PDF Underlay keeps the layers its file starts hidden", () => {
  // Schneider comparison (2026-10-22): an architect's plan with a consultant's tags turned off
  // showed them on the issued set, though the desk (pdf.js) hid them.
  async function layered(): Promise<Uint8Array> {
    const source = await PDFDocument.create();
    const page = source.addPage([600, 400]);
    const walls = source.context.register(source.context.obj({ Type: "OCG", Name: PDFString.of("A-WALL") }));
    const tags = source.context.register(source.context.obj({ Type: "OCG", Name: PDFString.of("SE Tags") }));
    page.node.Resources()!.set(PDFName.of("Properties"), source.context.obj({ MC0: walls, MC1: tags }));
    const content = "/OC /MC0 BDC 0 0 0 RG 10 10 m 500 10 l S EMC\n/OC /MC1 BDC 0 0 0 RG 10 200 m 500 200 l S EMC";
    page.node.set(PDFName.of("Contents"), source.context.register(source.context.flateStream(content)));
    source.catalog.set(PDFName.of("OCProperties"), source.context.obj({ OCGs: [walls, tags], D: { Order: [walls, tags], OFF: [tags] } }));
    return source.save();
  }

  it("reads the hidden layer names, honoring a base state of off", async () => {
    const { hiddenLayerNames } = await import("../src/document/print-underlay-pdf.ts");
    const doc = await PDFDocument.load(await layered());
    expect([...hiddenLayerNames(doc)]).toEqual(["SE Tags"]);
    const props = doc.catalog.lookup(PDFName.of("OCProperties"), PDFDict);
    const view = props.lookup(PDFName.of("D"), PDFDict);
    view.set(PDFName.of("BaseState"), PDFName.of("OFF"));
    view.set(PDFName.of("ON"), doc.context.obj([props.lookup(PDFName.of("OCGs"), PDFArray).get(0)]));
    view.delete(PDFName.of("OFF"));
    expect([...hiddenLayerNames(doc)]).toEqual(["SE Tags"]);
  });

  it("turns the copied hidden group off on the issued set, out of the reader's list", async () => {
    const bytes = await renderIssuePdf(withPdfUnderlay(await layered(), 1, 1, { w: 600, h: 400 }));
    const doc = await PDFDocument.load(bytes);
    const props = doc.catalog.lookup(PDFName.of("OCProperties"), PDFDict);
    const view = props.lookup(PDFName.of("D"), PDFDict);
    const nameOf = (ref: unknown): string => (doc.context.lookup(ref as PDFRef, PDFDict).lookup(PDFName.of("Name")) as unknown as { decodeText(): string }).decodeText();
    const off = view.lookup(PDFName.of("OFF"), PDFArray).asArray().map(nameOf);
    expect(off).toEqual(["SE Tags"]);
    const groups = props.lookup(PDFName.of("OCGs"), PDFArray).asArray().map(nameOf);
    expect(groups).toContain("SE Tags");
    const order = view.lookupMaybe(PDFName.of("Order"), PDFArray)?.asArray().map(nameOf) ?? [];
    expect(order).not.toContain("SE Tags");
    expect(order).not.toContain("A-WALL");
  });
});
