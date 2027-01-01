import { PDFArray, PDFDict, PDFName, PDFRef, PDFStream, type PDFDocument, type PDFPage } from "pdf-lib";
import { pageText } from "./pdf-drawn-marks.ts";

/** Every name in a content stream, spelled as pdf-lib keys them ("#20" read). A name inside a string only keeps a picture too many. */
function namesIn(text: string): Set<PDFName> {
  return new Set([...text.matchAll(/\/([^\s()<>[\]{}/%\0]+)/g)].map((match) => PDFName.of(match[1]!)));
}

/** True for a drawing, or a drawn font, with no list of its own: it reads its page's. */
function leansOnPage(entry: unknown, kind: "Form" | "Type3"): boolean {
  const dict = entry instanceof PDFStream ? entry.dict : entry;
  return dict instanceof PDFDict && dict.get(PDFName.of("Subtype")) === PDFName.of(kind) && !dict.has(PDFName.of("Resources"));
}

/**
 * A scanner or a plan program often writes one list of pictures for every page of the set, and a page copied out
 * takes the whole list along: a set of two pages carried the scans of all forty, a page he had taken out of the job
 * among them (KAL-1016; Walkthru's export did the same). The page keeps a list of its own, with only what it draws.
 * Fonts go the same way: Plot's own set gives every Sheet all its fonts, 110 KB a page for the 30 KB a page writes with (KAL-1055).
 */
export function keepOwnParts(doc: PDFDocument, page: PDFPage): void {
  try {
    const resources = page.node.Resources();
    if (!resources) return;
    const listOf = (kind: string) => resources.lookupMaybe(PDFName.of(kind), PDFDict);
    const pictures = listOf("XObject");
    const fonts = listOf("Font");
    if ((pictures?.keys().length ?? 0) < 2 && (fonts?.keys().length ?? 0) < 2) return;
    const text = pageText(doc, page.node.get(PDFName.of("Contents")));
    if (text === null) return;
    const names = namesIn(text);
    // A drawing with no list of its own reads its page's: leave that page as it is.
    if (pictures?.keys().some((name) => names.has(name) && leansOnPage(pictures.lookup(name), "Form"))) return;
    if (fonts?.keys().some((name) => names.has(name) && leansOnPage(fonts.lookup(name), "Type3"))) return;
    const own = doc.context.obj({});
    for (const [key, value] of resources.entries()) own.set(key, value);
    let left = 0;
    for (const [kind, list] of [["XObject", pictures], ["Font", fonts]] as const) {
      if (!list) continue;
      const kept = doc.context.obj({});
      for (const [name, value] of list.entries()) if (names.has(name)) kept.set(name, value); else left += 1;
      own.set(PDFName.of(kind), kept);
    }
    if (left > 0) page.node.set(PDFName.of("Resources"), own);
  } catch {
    // A page pdf-lib can't read whole goes out as it came.
  }
}

/** The page a link opens in its own file, when it names one outright. */
function pageOpened(doc: PDFDocument, annot: PDFDict): PDFRef | undefined {
  const named = annot.get(PDFName.of("Dest")) ?? annot.lookupMaybe(PDFName.of("A"), PDFDict)?.get(PDFName.of("D"));
  const dest = named instanceof PDFRef ? doc.context.lookup(named) : named;
  const first = dest instanceof PDFArray && dest.size() > 0 ? dest.get(0) : undefined;
  return first instanceof PDFRef ? first : undefined;
}

/**
 * A link to another page takes that whole page along when its page is copied out alone, and the pages that one links to:
 * the sheet list of a 123-page job carried all 123 sheets, half of a 34 MB job file (KAL-1055).
 * The link opens nothing there, so `copy` runs without it. The page has its links back after.
 */
export function withoutLinksAway<T>(doc: PDFDocument, page: PDFPage, copy: () => T): T {
  const key = PDFName.of("Annots");
  const had = page.node.get(key);
  let kept: PDFArray | undefined;
  try {
    const annots = page.node.lookupMaybe(key, PDFArray);
    const stays = annots?.asArray().filter((entry) => {
      const annot = entry instanceof PDFRef ? doc.context.lookup(entry) : entry;
      const opens = annot instanceof PDFDict ? pageOpened(doc, annot) : undefined;
      return !opens || opens === page.ref;
    });
    if (annots && stays!.length < annots.size()) kept = doc.context.obj(stays!);
  } catch {
    // Links pdf-lib can't read go out as they came.
  }
  if (!kept || !had) return copy();
  if (kept.size() > 0) page.node.set(key, kept);
  else page.node.delete(key);
  try {
    return copy();
  } finally {
    page.node.set(key, had);
  }
}

/**
 * A CAD drawing's layers live in its pages, but which of them its maker switched off is said once for the whole file, and
 * `copyPages` leaves that behind: every hidden layer showed in a page copied out (KAL-1055, as Survey's pdfOwnPictures.js).
 * Call `noteLayers` on the file before its pages are copied, and `keepLayers` on the file they went to after.
 */
const LAYER_NOTE = PDFName.of("KalVoeLayer");
const LAYER_OFF = PDFName.of("Off");

export function noteLayers(doc: PDFDocument): void {
  try {
    const list = doc.catalog.lookupMaybe(PDFName.of("OCProperties"), PDFDict);
    const groups = list?.lookupMaybe(PDFName.of("OCGs"), PDFArray);
    if (!list || !groups) return;
    const view = list.lookupMaybe(PDFName.of("D"), PDFDict);
    const named = (key: string) => new Set((view?.lookupMaybe(PDFName.of(key), PDFArray)?.asArray() ?? []).map(String));
    const [on, off] = [named("ON"), named("OFF")];
    const startOff = view?.get(PDFName.of("BaseState")) === PDFName.of("OFF");
    for (const ref of groups.asArray()) {
      const group = doc.context.lookup(ref);
      const hidden = startOff ? !on.has(String(ref)) : off.has(String(ref));
      if (group instanceof PDFDict) group.set(LAYER_NOTE, hidden ? LAYER_OFF : PDFName.of("On"));
    }
  } catch {
    // Its layers go out as they came.
  }
}

export function keepLayers(doc: PDFDocument): void {
  try {
    const noted = doc.context.enumerateIndirectObjects().flatMap(([ref, object]) => (object instanceof PDFDict && object.has(LAYER_NOTE) ? [[ref, object] as const] : []));
    if (noted.length === 0) return;
    const dictIn = (owner: PDFDict, key: string): PDFDict => {
      if (!owner.lookupMaybe(PDFName.of(key), PDFDict)) owner.set(PDFName.of(key), doc.context.obj({}));
      return owner.lookup(PDFName.of(key), PDFDict);
    };
    const listIn = (owner: PDFDict, key: string): PDFArray => {
      if (!owner.lookupMaybe(PDFName.of(key), PDFArray)) owner.set(PDFName.of(key), doc.context.obj([]));
      return owner.lookup(PDFName.of(key), PDFArray);
    };
    const list = dictIn(doc.catalog, "OCProperties");
    const groups = listIn(list, "OCGs");
    const view = dictIn(list, "D");
    const [order, on, off] = [listIn(view, "Order"), listIn(view, "ON"), listIn(view, "OFF")];
    const known = new Set(groups.asArray().map(String));
    for (const [ref, group] of noted) {
      const hidden = group.get(LAYER_NOTE) === LAYER_OFF;
      group.delete(LAYER_NOTE);
      if (known.has(String(ref))) continue;
      groups.push(ref);
      order.push(ref);
      (hidden ? off : on).push(ref);
    }
  } catch {
    // Its layers go out as they came.
  }
}
