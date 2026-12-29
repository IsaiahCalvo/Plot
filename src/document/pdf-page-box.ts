import type { PDFPage } from "pdf-lib";

type Edges = { readonly left: number; readonly bottom: number; readonly right: number; readonly top: number };

const upright = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }): Edges => ({
  left: Math.min(x, x + width),
  bottom: Math.min(y, y + height),
  right: Math.max(x, x + width),
  top: Math.max(y, y + height),
});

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
