import { PDFDocument, PDFName, PDFNumber, PDFString, type PDFRef } from "pdf-lib";

/**
 * A small floor plan PDF with a customer's marks on it, as the Lopatcong MS map came (KAL-671): pen dots
 * (Ink annotations whose picture is a line that ends where it starts, with a round cap), a legend of a dot
 * beside a text box, a red box with a comment, plus a link and a hidden mark that a viewer does not draw.
 * The page itself has walls and room names only.
 */

export const MARKS_PAGE = { width: 600, height: 400 };
export const BLUE = [0, 0.302, 0.902] as const;
export const RED = [0.902, 0.106, 0.106] as const;

function picture(doc: PDFDocument, box: number[], ops: string): PDFRef {
  return doc.context.register(doc.context.flateStream(ops, { Type: "XObject", Subtype: "Form", BBox: box }));
}

/** A pen dot: page-space appearance, as Bluebeam writes them (BBox is the /Rect). */
function dot(doc: PDFDocument, x: number, y: number, color: readonly number[], size = 10): PDFRef {
  const r = size / 2 + 2;
  const rect = [x - r, y - r, x + r, y + r];
  const ap = picture(doc, rect, `${color.join(" ")} RG ${size} w 1 J 1 j ${x} ${y} m ${x} ${y} l S`);
  return doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Ink", Rect: rect, F: 4, C: [...color], InkList: [[x, y, x, y]], BS: { W: size }, AP: { N: ap } }));
}

export async function markedPlanPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const page = doc.addPage([MARKS_PAGE.width, MARKS_PAGE.height]);
  // The plan: two rooms and their names.
  page.drawRectangle({ x: 200, y: 100, width: 150, height: 200, borderWidth: 1 });
  page.drawRectangle({ x: 350, y: 100, width: 150, height: 200, borderWidth: 1 });
  page.drawText("OFFICE 101", { x: 230, y: 200, size: 10 });
  page.drawText("OFFICE 102", { x: 380, y: 200, size: 10 });
  const annots = [
    // The legend: a blue dot, then its words in a text box.
    dot(doc, 40, 360, BLUE, 16),
    doc.context.register(doc.context.obj({
      Type: "Annot", Subtype: "FreeText", Rect: [56, 352, 160, 368], F: 4, Contents: PDFString.of("Key Fob Reader"), DA: PDFString.of("0 0.47 0.83 rg /Helv 12 Tf"),
      AP: { N: picture(doc, [56, 352, 160, 368], "BT 0 0.47 0.83 rg /Helv 12 Tf 58 356 Td (Key Fob Reader) Tj ET") },
    })),
    // Two readers on the plan: one is two pen strokes over one another, as a shaky hand leaves it.
    dot(doc, 260, 250, BLUE),
    dot(doc, 261, 251, BLUE),
    dot(doc, 420, 150, BLUE),
    // A red box with a comment and an author.
    doc.context.register(doc.context.obj({
      Type: "Annot", Subtype: "Square", Rect: [300, 120, 340, 160], F: 4, C: [...RED], Contents: PDFString.of("Verify door swing"), T: PDFString.of("J. Smith"),
      AP: { N: picture(doc, [300, 120, 340, 160], `${RED.join(" ")} RG 2 w 301 121 38 38 re S`) },
    })),
    // Not drawn by a viewer: a link, and a mark flagged hidden.
    doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [0, 0, 50, 50], F: 4 })),
    doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Square", Rect: [500, 20, 520, 40], F: PDFNumber.of(2), C: [...RED], AP: { N: picture(doc, [500, 20, 520, 40], "0 0 0 RG 501 21 18 18 re S") } })),
  ];
  page.node.set(PDFName.of("Annots"), doc.context.obj(annots));
  return doc.save({ useObjectStreams: false });
}
