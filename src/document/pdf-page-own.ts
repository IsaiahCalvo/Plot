import { PDFDict, PDFName, PDFStream, type PDFDocument, type PDFPage } from "pdf-lib";
import { pageText } from "./pdf-drawn-marks.ts";

/** Every name in a content stream, spelled as pdf-lib keys them ("#20" read). A name inside a string only keeps a picture too many. */
function namesIn(text: string): Set<PDFName> {
  return new Set([...text.matchAll(/\/([^\s()<>[\]{}/%\0]+)/g)].map((match) => PDFName.of(match[1]!)));
}

/**
 * A scanner or a plan program often writes one list of pictures for every page of the set, and a page copied out
 * takes the whole list along: a set of two pages carried the scans of all forty, a page he had taken out of the job
 * among them (KAL-1016; Walkthru's export did the same). The page keeps a list of its own, with only what it draws.
 */
export function keepOwnPictures(doc: PDFDocument, page: PDFPage): void {
  try {
    const resources = page.node.Resources();
    const pictures = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict);
    if (!resources || !pictures || pictures.keys().length < 2) return;
    const text = pageText(doc, page.node.get(PDFName.of("Contents")));
    if (text === null) return;
    const names = namesIn(text);
    const drawn = pictures.entries().filter(([name]) => names.has(name));
    if (drawn.length === pictures.keys().length) return;
    // A drawing with no list of its own reads its page's: leave that page as it is.
    const leansOnPage = drawn.some(([name]) => {
      const stream = pictures.lookup(name);
      return stream instanceof PDFStream && stream.dict.get(PDFName.of("Subtype")) === PDFName.of("Form") && !stream.dict.has(PDFName.of("Resources"));
    });
    if (leansOnPage) return;
    const own = doc.context.obj({});
    for (const [key, value] of resources.entries()) own.set(key, value);
    const kept = doc.context.obj({});
    for (const [name, value] of drawn) kept.set(name, value);
    own.set(PDFName.of("XObject"), kept);
    page.node.set(PDFName.of("Resources"), own);
  } catch {
    // A page pdf-lib can't read whole goes out as it came.
  }
}
