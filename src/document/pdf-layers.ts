import { PDFArray, PDFDict, PDFHexString, PDFName, PDFNumber, PDFRef, PDFString, type PDFDocument, type PDFPage } from "pdf-lib";

/**
 * The issued PDF's reader structure (cadcraft review item 3; the idea is
 * cadcraft's `crates/io/src/pdf.rs` `assemble`, written fresh for pdf-lib):
 *
 * - PDF layers: one optional content group per Plot Layer the set draws on,
 *   named like the Layer, all on, so a GC or installer can switch Devices or
 *   Pathways off in Bluebeam or Acrobat. A Layer hidden on a Sheet, or set not
 *   to print, draws nothing and so has no PDF layer: the paper is unchanged.
 * - Page labels: each page reads as its sheet number (A01, B01) in a viewer's
 *   page box and thumbnails.
 * - Bookmarks: one per page, "B01 First Floor Plan".
 *
 * Nothing here changes what prints. docs/research/pdf-layers.md says how to check it.
 */

/** The page resource name `PdfPageBuilder.inLayer` marks a Layer's drawing with: `/PL0`, `/PL1`. */
export function layerResourceName(index: number): string {
  return `PL${index}`;
}

export type IssueLayerName = { readonly id: string; readonly name: string };

/** What a reader sees for one Sheet's page: its label (the sheet number) and its bookmark. */
export type IssuePageMeta = { readonly label: string; readonly title: string };

/** One run of page labels: from page `start` (0-based) on, the prefix, then a number when `numbered`. */
export type PageLabelRange = { readonly start: number; readonly prefix: string; readonly numbered?: boolean };

/**
 * A PDF text string: plain letters as a literal "(B01)", which every reader
 * decodes (PyMuPDF showed a hex label raw), and anything past ASCII as
 * UTF-16 hex, which the format requires for it.
 */
function text(value: string): PDFString | PDFHexString {
  if (/^[\x20-\x7E]*$/.test(value)) return PDFString.of(value.replace(/[\\()]/g, (ch) => `\\${ch}`));
  return PDFHexString.fromText(value);
}

/** A text string read back, literal or hex. */
function readText(value: PDFString | PDFHexString | undefined): string {
  return value?.decodeText() ?? "";
}

/**
 * One optional content group per Layer the pages mark, shared by every page,
 * in the job's Layer order; each page's `/Properties` names them as its
 * content does (`/OC /PL0 BDC`). Layers the job does not name keep their id.
 */
export function writeOptionalContent(doc: PDFDocument, pages: readonly { readonly page: PDFPage; readonly layers?: readonly string[] }[], names: readonly IssueLayerName[]): void {
  const context = doc.context;
  const used = new Set(pages.flatMap((item) => item.layers ?? []));
  if (used.size === 0) return;
  const known = names.filter((layer) => used.has(layer.id)).map((layer) => layer.id);
  const order = [...new Set([...known, ...used])];
  const groups = new Map<string, PDFRef>();
  for (const id of order) {
    const name = names.find((layer) => layer.id === id)?.name.trim() || id;
    groups.set(id, context.register(context.obj({ Type: "OCG", Name: text(name) })));
  }
  for (const { page, layers } of pages) {
    if (!layers || layers.length === 0) continue;
    const props = context.obj({});
    layers.forEach((id, index) => props.set(PDFName.of(layerResourceName(index)), groups.get(id)!));
    const resources = page.node.Resources() ?? context.obj({});
    resources.set(PDFName.of("Properties"), props);
    page.node.set(PDFName.of("Resources"), resources);
  }
  const all = order.map((id) => groups.get(id)!);
  // Every layer starts on, as it printed; a reader turns one off for a look.
  doc.catalog.set(
    PDFName.of("OCProperties"),
    context.obj({ OCGs: all, D: { Name: text("Plot Layers"), Order: all, OFF: [] } }),
  );
}

/** `/PageLabels`: the number tree of label ranges, in page order. */
export function writePageLabels(doc: PDFDocument, ranges: readonly PageLabelRange[]): void {
  const context = doc.context;
  const nums = context.obj([]) as PDFArray;
  for (const range of [...ranges].sort((a, b) => a.start - b.start)) {
    const dict = context.obj({}) as PDFDict;
    if (range.prefix) dict.set(PDFName.of("P"), text(range.prefix));
    if (range.numbered) dict.set(PDFName.of("S"), PDFName.of("D"));
    nums.push(PDFNumber.of(range.start));
    nums.push(dict);
  }
  doc.catalog.set(PDFName.of("PageLabels"), context.obj({ Nums: nums }));
}

/** The label ranges already in the file, so pages added later can follow them. */
export function readPageLabels(doc: PDFDocument): PageLabelRange[] {
  const tree = doc.catalog.lookupMaybe(PDFName.of("PageLabels"), PDFDict);
  const nums = tree?.lookupMaybe(PDFName.of("Nums"), PDFArray);
  if (!nums) return [];
  const out: PageLabelRange[] = [];
  for (let i = 0; i + 1 < nums.size(); i += 2) {
    const start = nums.lookup(i, PDFNumber).asNumber();
    const dict = nums.lookup(i + 1, PDFDict);
    const prefix = readText(dict.lookupMaybe(PDFName.of("P"), PDFString, PDFHexString));
    out.push({ start, prefix, ...(dict.get(PDFName.of("S")) ? { numbered: true } : {}) });
  }
  return out;
}

/**
 * Adds bookmarks at the end of the outline, each opening its page whole.
 * The outline is made when the file has none.
 */
export function appendBookmarks(doc: PDFDocument, items: readonly { readonly title: string; readonly pageIndex: number }[]): void {
  const pages = doc.getPages();
  const context = doc.context;
  const wanted = items.filter((item) => pages[item.pageIndex]);
  if (wanted.length === 0) return;
  let rootRef = doc.catalog.get(PDFName.of("Outlines"));
  if (!(rootRef instanceof PDFRef)) {
    rootRef = context.register(context.obj({ Type: "Outlines", Count: 0 }));
    doc.catalog.set(PDFName.of("Outlines"), rootRef);
  }
  const root = context.lookup(rootRef, PDFDict);
  let last = root.get(PDFName.of("Last"));
  let count = root.lookupMaybe(PDFName.of("Count"), PDFNumber)?.asNumber() ?? 0;
  for (const item of wanted) {
    const ref = context.nextRef();
    const entry = context.obj({ Title: text(item.title), Parent: rootRef, Dest: [pages[item.pageIndex]!.ref, PDFName.of("Fit")] }) as PDFDict;
    if (last instanceof PDFRef) {
      entry.set(PDFName.of("Prev"), last);
      context.lookup(last, PDFDict).set(PDFName.of("Next"), ref);
    } else {
      root.set(PDFName.of("First"), ref);
    }
    context.assign(ref, entry);
    last = ref;
    count += 1;
  }
  root.set(PDFName.of("Last"), last!);
  root.set(PDFName.of("Count"), PDFNumber.of(count));
}

/**
 * The set's labels and bookmarks, one per Sheet page: the label is the sheet
 * number, the bookmark "B01 First Floor Plan". A page with no label gets its
 * page number, so no two pages read the same.
 */
export function writeSheetNavigation(doc: PDFDocument, pages: readonly IssuePageMeta[]): void {
  if (pages.length === 0) return;
  writePageLabels(doc, pages.map((page, index) => ({ start: index, prefix: page.label.trim() || String(index + 1) })));
  appendBookmarks(doc, pages.map((page, index) => ({ title: page.title, pageIndex: index })));
}

/** "B01 First Floor Plan": the sheet number and its title, or whichever one there is. */
export function sheetBookmarkTitle(label: string, title: string): string {
  return [label.trim(), title.trim()].filter(Boolean).join(" ");
}
