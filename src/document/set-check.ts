import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFRef, PDFString, decodePDFRawStream } from "pdf-lib";
import { STRIP_HEIGHT_IN, STRIP_RIGHT_IN } from "../sheet/title-block-layout.ts";
import type { PlotDocument } from "./model.ts";
import { pageTexts, readSheetLinks } from "./pdf-links.ts";
import { ARCH_D_WIDTH_IN, PT_PER_IN } from "./pdf-write.ts";
import { halfSizeTransform } from "./print-paper.ts";
import { allSheets, SET_WIDE_TITLE_FIELDS } from "./sheet.ts";

/**
 * The checks of an issued set a machine can run, from the "better than SE-011" list
 * (docs/reference/beat-schneider.md): links, bookmarks, text height, stray template
 * words, and title block lines that agree on every Sheet. The rest (north arrow,
 * cones, counts) are read by eye or by the Issue warnings.
 */

/** The smallest text a drawing field may hold on 11x17: 1/8 in on Arch D (LANL CSM200 212.1D). */
export const MIN_TEXT_PT = 4.5;

/** Words a template leaves behind. SE-011 prints "Title goes here" and leaves "Systems Description" as typed. */
const TEMPLATE_WORDS = /\b(title goes here|lorem ipsum|placeholder|your (?:company|project|text) (?:name )?here|click to add|untitled)\b/i;

export type SmallText = { readonly page: string; readonly text: string; readonly pt: number };

export type SetCheck = {
  readonly pages: number;
  /** Check 1: places that open another Sheet. */
  readonly links: number;
  /** Check 2: pages with no bookmark of their own. */
  readonly pagesWithoutBookmark: readonly number[];
  /** Check 8: drawing field text under 4.5 pt on 11x17, smallest first. */
  readonly smallText: readonly SmallText[];
  /** Check 9: template words left in the text. */
  readonly templateWords: readonly { readonly page: string; readonly text: string }[];
  /** Check 9: set-wide title block lines that read more than one way. */
  readonly titleLines: readonly { readonly field: string; readonly values: readonly string[] }[];
};

function latin1(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return out;
}

function contentOf(doc: PDFDocument, pageNode: PDFDict): string {
  const contents = pageNode.get(PDFName.of("Contents"));
  const resolved = contents instanceof PDFRef ? doc.context.lookup(contents) : contents;
  const parts = resolved instanceof PDFArray ? resolved.asArray().map((item) => (item instanceof PDFRef ? doc.context.lookup(item) : item)) : [resolved];
  return parts
    .map((stream) => {
      if (!(stream instanceof PDFRawStream)) return "";
      return latin1(stream.dict.get(PDFName.of("Filter")) !== undefined ? decodePDFRawStream(stream).decode() : stream.getContents());
    })
    .join("\n");
}

/** Each page's bookmark title, in page order; "" for a page with none. */
function bookmarkTitles(doc: PDFDocument): string[] {
  const pages = doc.getPages();
  const titles = pages.map(() => "");
  const root = doc.catalog.lookupMaybe(PDFName.of("Outlines"), PDFDict);
  let ref = root?.get(PDFName.of("First"));
  for (let guard = 0; ref instanceof PDFRef && guard < 10000; guard += 1) {
    const entry = doc.context.lookupMaybe(ref, PDFDict);
    if (!entry) break;
    const dest = entry.lookupMaybe(PDFName.of("Dest"), PDFArray);
    const target = dest?.get(0);
    const index = target instanceof PDFRef ? pages.findIndex((page) => page.ref === target) : -1;
    const title = entry.get(PDFName.of("Title"));
    if (index >= 0 && !titles[index]) titles[index] = title instanceof PDFString || title instanceof PDFHexString ? title.decodeText() : "?";
    ref = entry.get(PDFName.of("Next"));
  }
  return titles;
}

/** The scale and shift the paper step put on the page (print-paper.ts): none on the layout's own Arch D. */
function paperStep(operators: string): { scale: number; tx: number } {
  const match = /^\s*q\s+([\d.]+)\s+0\s+0\s+[\d.]+\s+(-?[\d.]+)\s+-?[\d.]+\s+cm/.exec(operators);
  return match ? { scale: Number(match[1]), tx: Number(match[2]) } : { scale: 1, tx: 0 };
}

export async function checkIssuedSet(bytes: Uint8Array, document?: PlotDocument): Promise<SetCheck> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const pages = doc.getPages();
  const titles = bookmarkTitles(doc);
  const half = halfSizeTransform().scale;
  const smallText: SmallText[] = [];
  const templateWords: { page: string; text: string }[] = [];
  pages.forEach((page, index) => {
    const operators = contentOf(doc, page.node);
    const step = paperStep(operators);
    // Left of the title block strip is the drawing field; the strip's notice and address are as small on SE-011.
    const fieldRight = (ARCH_D_WIDTH_IN - STRIP_RIGHT_IN - STRIP_HEIGHT_IN) * PT_PER_IN * step.scale + step.tx;
    const name = titles[index] || `page ${index + 1}`;
    for (const run of pageTexts(operators)) {
      if (TEMPLATE_WORDS.test(run.text)) templateWords.push({ page: name, text: run.text.trim() });
      if (run.x >= fieldRight) continue;
      const pt = (run.sizePt / step.scale) * half;
      if (pt < MIN_TEXT_PT - 0.01) smallText.push({ page: name, text: run.text.trim(), pt: Number(pt.toFixed(2)) });
    }
  });
  smallText.sort((a, b) => a.pt - b.pt);
  const titleLines: { field: string; values: string[] }[] = [];
  if (document) {
    for (const field of [...SET_WIDE_TITLE_FIELDS, "projectName"] as const) {
      const sheets = allSheets(document).filter((sheet) => !((field === "site" || field === "address") && sheet.ownSite));
      const values = [...new Set(sheets.map((sheet) => sheet.titleBlock[field].trim()))];
      if (values.length > 1) titleLines.push({ field, values });
    }
  }
  return {
    pages: pages.length,
    links: readSheetLinks(doc).reduce((sum, list) => sum + list.length, 0),
    pagesWithoutBookmark: titles.flatMap((title, index) => (title ? [] : [index + 1])),
    smallText,
    templateWords,
    titleLines,
  };
}
