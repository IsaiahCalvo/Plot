import { concatTransformationMatrix, decodePDFRawStream, drawObject, PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFRef, PDFStream, PDFString, popGraphicsState, pushGraphicsState } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, renderIssuePdf } from "../src/document/index.ts";
import { giveFormPictures } from "../src/document/pdf-form-pictures.ts";
import { countPdfMarks, pdfMarksOnly } from "../src/document/pdf-marks.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";

/** KAL-1016: a mark follows the plan layer it is on, and words typed in a form show with or without a picture. */

type Membership = "AnyOn" | "AllOn" | "AnyOff" | "AllOff";

/** One page: a red box on layer A (on), one on layer B (off), and any marks that name a membership of both. */
async function layered(memberships: readonly Membership[] = [], base?: "OFF"): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 300]);
  page.drawLine({ start: { x: 10, y: 10 }, end: { x: 390, y: 10 } });
  const group = (name: string): PDFRef => doc.context.register(doc.context.obj({ Type: "OCG", Name: PDFString.of(name) }));
  const [a, b] = [group("A"), group("B")];
  doc.catalog.set(PDFName.of("OCProperties"), doc.context.obj({ OCGs: [a, b], D: base ? { BaseState: base, ON: [a] } : { OFF: [b] } }));
  const box = (oc: PDFRef): PDFRef => doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Square", Rect: [50, 50, 90, 90], C: [1, 0, 0], F: 4, OC: oc }));
  const many = memberships.map((P) => box(doc.context.register(doc.context.obj({ Type: "OCMD", OCGs: [a, b], P }))));
  page.node.set(PDFName.of("Annots"), doc.context.obj([box(a), box(b), ...many]));
  return doc;
}

/** A form field with typed words and no picture, as a program that sets /NeedAppearances saves it. */
async function typed(value: string): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 300]);
  page.drawLine({ start: { x: 10, y: 10 }, end: { x: 390, y: 10 } });
  const form = doc.getForm();
  const room = form.createTextField("room");
  room.addToPage(page, { x: 50, y: 100, width: 200, height: 24 });
  const tick = form.createCheckBox("tick");
  tick.addToPage(page, { x: 280, y: 100, width: 24, height: 24 });
  tick.check();
  const saved = await PDFDocument.load(await doc.save());
  for (const item of saved.getPage(0).node.Annots()!.asArray()) saved.context.lookup(item, PDFDict).delete(PDFName.of("AP"));
  saved.getForm().getTextField("room").acroField.dict.set(PDFName.of("V"), PDFHexString.fromText(value));
  saved.catalog.lookup(PDFName.of("AcroForm"), PDFDict).set(PDFName.of("NeedAppearances"), saved.context.obj(true));
  return saved;
}

const read = (stream: PDFRawStream): string => new TextDecoder("latin1").decode(decodePDFRawStream(stream).decode());
const everyStream = (doc: PDFDocument): string => doc.context.enumerateIndirectObjects().flatMap(([, item]) => (item instanceof PDFRawStream && !item.dict.has(PDFName.of("Length1")) ? [read(item)] : [])).join("\n");

describe("the same picture on two plan layers", () => {
  it("prints once on the layer that shows, and stays on its own layer where it is hidden", async () => {
    const doc = await layered();
    const groups = doc.catalog.lookup(PDFName.of("OCProperties"), PDFDict).lookup(PDFName.of("OCGs"), PDFArray).asArray();
    const page = doc.getPage(0);
    for (const [i, OC] of groups.entries()) {
      const picture = PDFRawStream.of(doc.context.obj({ Type: "XObject", Subtype: "Image", Width: 1, Height: 1, BitsPerComponent: 8, ColorSpace: "DeviceRGB", OC }), new Uint8Array([0, 0, 255]));
      page.node.setXObject(PDFName.of(`Pic${i}`), doc.context.register(picture));
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(50, 0, 0, 50, 100 + i * 100, 100), drawObject(`Pic${i}`), popGraphicsState());
    }
    const document = applyAction({ document: createProject({ name: "Layers" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const placed = applyAction({ document, action: { type: "placeUnderlay", sheetId: "B1", fileName: "Layers.pdf", mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(await doc.save()), page: 1, pageCount: 1, sourceWidth: 400, sourceHeight: 300 } });
    const set = await PDFDocument.load(await renderIssuePdf(placed));
    const layerOf = (item: unknown): string[] => (item instanceof PDFRawStream && item.dict.get(PDFName.of("Width"))?.toString() === "1" ? [set.context.lookup(item.dict.get(PDFName.of("OC")), PDFDict).lookup(PDFName.of("Name"), PDFString).asString()] : []);
    expect(set.context.enumerateIndirectObjects().flatMap(([, item]) => layerOf(item)).sort()).toEqual(["A", "B"]);
  });
});

describe("a mark on a plan layer", () => {
  it("shows only when its layer is on, as every viewer has it", async () => {
    expect(countPdfMarks(await layered(), 0)).toBe(1);
    expect(countPdfMarks(await layered([], "OFF"), 0)).toBe(1);
  });

  it.each([["AnyOn", 2], ["AllOn", 1], ["AnyOff", 2], ["AllOff", 1]] as const)("follows a rule over several layers: %s", async (rule, count) => {
    expect(countPdfMarks(await layered([rule]), 0)).toBe(count);
  });

  it("leaves the page when its layer is switched off in Plot", async () => {
    const bytes = await (await layered()).save();
    expect(await pdfMarksOnly(bytes, 1)).not.toBeNull();
    expect(await pdfMarksOnly(bytes, 1, ["A"])).toBeNull();
  });
});

describe("words typed in a PDF's form", () => {
  it("get a picture when the file has none", async () => {
    const doc = await typed("ROOM 202");
    expect(countPdfMarks(doc, 0)).toBe(0);
    await giveFormPictures(doc, 0);
    expect(countPdfMarks(doc, 0)).toBe(2);
    const desk = await PDFDocument.load((await pdfMarksOnly(await (await typed("ROOM 202")).save({ updateFieldAppearances: false }), 1))!);
    const hex = [..."ROOM 202"].map((ch) => ch.charCodeAt(0).toString(16).toUpperCase()).join("");
    expect(everyStream(desk)).toContain(hex);
  });

  it("print in the issued set, and a letter Helvetica lacks stops nothing", async () => {
    const issue = async (value: string): Promise<PDFDocument> => {
      const bytes = await (await typed(value)).save({ updateFieldAppearances: false });
      const document = applyAction({ document: createProject({ name: "Form" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
      const placed = applyAction({ document, action: { type: "placeUnderlay", sheetId: "B1", fileName: "Form.pdf", mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(bytes), page: 1, pageCount: 1, sourceWidth: 400, sourceHeight: 300 } });
      return PDFDocument.load(await renderIssuePdf(placed));
    };
    const good = everyStream(await issue("ROOM 202"));
    expect(good).toContain("/M1 Do");
    const bad = everyStream(await issue("会議室"));
    // The words can't be drawn; the ticked box beside them still is.
    expect(bad).toContain("/M0 Do");
    expect(bad).not.toContain("/M1 Do");
  });

  it("draws round buttons too, and a line of 1 pt where only its color is given", async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 300]);
    const group = doc.getForm().createRadioGroup("mount");
    group.addOptionToPage("Wall", page, { x: 50, y: 50, width: 20, height: 20 });
    group.addOptionToPage("Ceiling", page, { x: 90, y: 50, width: 20, height: 20 });
    group.select("Ceiling");
    const widgets = page.node.Annots()!.asArray().map((item) => doc.context.lookup(item, PDFDict));
    for (const widget of widgets) for (const key of ["AP", "BS"]) widget.delete(PDFName.of(key));
    await giveFormPictures(doc, 0);
    const picked = widgets.map((widget) => widget.lookup(PDFName.of("AS"), PDFName).decodeText());
    expect(picked[0]).toBe("Off");
    expect(picked[1]).not.toBe("Off");
    widgets.forEach((widget, index) => {
      const normal = widget.lookup(PDFName.of("AP"), PDFDict).lookup(PDFName.of("N"), PDFDict);
      expect(normal.lookup(PDFName.of(picked[index]!))).toBeInstanceOf(PDFStream);
      expect(widget.lookup(PDFName.of("BS"), PDFDict).get(PDFName.of("W"))?.toString()).toBe("1");
    });
  });

  it("leaves a file with no form alone", async () => {
    const doc = await layered();
    await giveFormPictures(doc, 0);
    expect(doc.catalog.lookupMaybe(PDFName.of("AcroForm"), PDFDict)).toBeUndefined();
    expect(doc.getPage(0).node.lookup(PDFName.of("Annots"), PDFArray).size()).toBe(2);
  });
});
