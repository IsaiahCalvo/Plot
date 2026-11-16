import { PDFDict, PDFDocument, PDFName, PDFStream } from "pdf-lib";
import { readPdfDrawing, readPdfText, type PlanImage } from "./plan-text.ts";

/**
 * A page of photos placed as a floor plan (KAL-671, Del Campo blind test): a photo tour's page went on B01 and
 * the reply said ok. A plain rule tells the two apart, checked on the blind-test plans and Schneider's sets:
 *
 * - a scan or an aerial is one big picture (a quarter of the page or more), so a page with one never warns;
 * - a photo page holds four or more pictures of 1% of the page or more, which cover a tenth of it or more but
 *   leave gaps between the cards (a scan cut into strips covers the whole page, so under 80%);
 * - and it has almost no line work: under 300 line pieces, where the smallest drawn plan tried had 1,355.
 */

export const PHOTO_RULE = { bigPicture: 0.25, smallPicture: 0.01, minPhotos: 4, minCover: 0.1, maxCover: 0.8, maxLinePieces: 300 };

export type PageDrawing = { widthPt: number; heightPt: number; images: readonly PlanImage[]; linePieces: number };

/** How many photos the page holds when it reads as a page of photos, or null when it may be a plan. */
export function photoPageOf(page: PageDrawing): number | null {
  const area = page.widthPt * page.heightPt;
  if (!(area > 0) || page.linePieces >= PHOTO_RULE.maxLinePieces) return null;
  const share = page.images.map((image) => (image.w * image.h) / area);
  if (share.some((one) => one >= PHOTO_RULE.bigPicture)) return null;
  const photos = share.filter((one) => one >= PHOTO_RULE.smallPicture);
  const cover = photos.reduce((sum, one) => sum + one, 0);
  return photos.length >= PHOTO_RULE.minPhotos && cover >= PHOTO_RULE.minCover && cover < PHOTO_RULE.maxCover ? photos.length : null;
}

/** Pictures the page names, in its own resources and its forms', two deep: cheap, so a drawn plan with none skips the full read. */
function picturesNamed(resources: PDFDict | undefined, depth = 0): number {
  const xobjects = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  if (!xobjects) return 0;
  let count = 0;
  for (const [, ref] of xobjects.entries()) {
    const stream = xobjects.context.lookup(ref);
    if (!(stream instanceof PDFStream)) continue;
    const kind = stream.dict.lookupMaybe(PDFName.of("Subtype"), PDFName)?.asString();
    if (kind === "/Image") count += 1;
    else if (kind === "/Form" && depth < 2) count += picturesNamed(stream.dict.lookupMaybe(PDFName.of("Resources"), PDFDict), depth + 1);
  }
  return count;
}

/** The photo count when this PDF page (1-based) reads as a page of photos, else null. Never throws. */
export async function photoPage(bytes: Uint8Array, pageNumber: number): Promise<number | null> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
    const page = doc.getPage(pageNumber - 1);
    // One picture can be drawn many times, so any picture at all sends the page to the full read.
    if (picturesNamed(page.node.Resources()) === 0) return null;
    const drawing = await readPdfDrawing(bytes, pageNumber);
    const linePieces = drawing.strokes.reduce((sum, stroke) => sum + Math.max(1, stroke.points.length - 1), 0) + drawing.fills.length;
    // pdf.js's page size, the space its picture boxes are in: a page with a /UserUnit is larger than its MediaBox says.
    const [size] = await readPdfText(bytes, [pageNumber]);
    return size ? photoPageOf({ widthPt: size.widthPt, heightPt: size.heightPt, images: drawing.images, linePieces }) : null;
  } catch {
    return null;
  }
}
