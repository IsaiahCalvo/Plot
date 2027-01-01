import { PDFArray, PDFName, PDFNumber, type PDFDocument, type PDFPage } from "pdf-lib";

type Edges = { readonly left: number; readonly bottom: number; readonly right: number; readonly top: number };

const upright = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }): Edges => ({
  left: Math.min(x, x + width),
  bottom: Math.min(y, y + height),
  right: Math.max(x, x + width),
  top: Math.max(y, y + height),
});

/**
 * Some programs leave a page's size out, or write one with no room in it. Every viewer, and the desk, then takes a
 * letter page, and pdf-lib stops: the plan showed on the desk and printed as an empty box (KAL-1016). This writes
 * what the desk goes by into the opened file, and drops a turn that is no quarter turn, as the desk does.
 */
export function mendPages(doc: PDFDocument): void {
  for (const page of doc.getPages()) {
    const usable = (name: string): boolean => {
      const box = doc.context.lookup(page.node.getInheritableAttribute(PDFName.of(name)));
      const at = box instanceof PDFArray ? box.asArray().map((one) => doc.context.lookup(one)) : [];
      if (at.length !== 4) return false;
      const [x1, y1, x2, y2] = at.map((one) => (one instanceof PDFNumber ? one.asNumber() : NaN));
      return Math.abs(x2! - x1!) > 0 && Math.abs(y2! - y1!) > 0;
    };
    if (!usable("MediaBox")) page.node.set(PDFName.of("MediaBox"), doc.context.obj([0, 0, 612, 792]));
    if (page.node.getInheritableAttribute(PDFName.of("CropBox")) && !usable("CropBox")) page.node.set(PDFName.of("CropBox"), page.node.MediaBox());
    const turn = doc.context.lookup(page.node.getInheritableAttribute(PDFName.of("Rotate")));
    if (turn && !(turn instanceof PDFNumber && turn.asNumber() % 90 === 0)) page.node.set(PDFName.of("Rotate"), PDFNumber.of(0));
  }
}

/**
 * The part of a page that shows, as pdf.js shows it on the desk, before any turn: the crop box inside the page.
 * pdf-lib gives the boxes as the file has them: a crop box may be larger than the page, and a file may give a
 * box's corners in either order (a width below 0). The same rule as Survey's `_shared/suite/pdfShownBox.js`.
 */
export function shownPageBox(page: PDFPage): Edges & { readonly width: number; readonly height: number } {
  const media = upright(page.getMediaBox());
  const crop = upright(page.getCropBox());
  const cut = {
    left: Math.max(media.left, crop.left),
    bottom: Math.max(media.bottom, crop.bottom),
    right: Math.min(media.right, crop.right),
    top: Math.min(media.top, crop.top),
  };
  const box = cut.right > cut.left && cut.top > cut.bottom ? cut : media;
  return { ...box, width: box.right - box.left, height: box.top - box.bottom };
}
