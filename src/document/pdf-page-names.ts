/**
 * Names for the pages of an architect's set, for the page picker. A set's
 * pages are "Page 1" to "Page 40" to pdf.js unless the file names them, and
 * the name he looks for is the sheet number: E-101, A1.01. Open PDF Studio's
 * page panel names pages from the file's bookmarks; Plot does that, then
 * falls back to the PDF's own page label, then to the sheet number printed
 * in the title block corner. Pure, so it runs and is tested in node.
 */

/** A bookmark pdf.js hands back (getOutline), with its page found (0-based) when it points at one. */
export type OutlineEntry = { readonly title: string; readonly page: number | null; readonly items: readonly OutlineEntry[] };

export type PageName = {
  /** What the card says: the bookmark, the page label, the sheet number, or "Page N". */
  readonly name: string;
  /** The bookmark group it sits under ("Electrical"), for the filter and the card's second line. */
  readonly group: string;
};

function clean(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * The most exact bookmark for each page: a set that bookmarks "Electrical" and,
 * under it, "E-101 First Floor Power Plan" names page 12 by the second.
 */
export function bookmarkNames(outline: readonly OutlineEntry[]): Map<number, PageName> {
  const out = new Map<number, PageName & { depth: number }>();
  const walk = (items: readonly OutlineEntry[], depth: number, group: string): void => {
    for (const item of items) {
      const title = clean(item.title);
      if (item.page !== null && title) {
        const had = out.get(item.page);
        if (!had || depth > had.depth) out.set(item.page, { name: title, group, depth });
      }
      walk(item.items, depth + 1, title || group);
    }
  };
  walk(outline, 0, "");
  return new Map([...out].map(([page, { name, group }]) => [page, { name, group }]));
}

/** A run of words on a page, from its top left, in the page's own units. */
export type PageWord = { readonly text: string; readonly x: number; readonly y: number; readonly height: number };

/**
 * A sheet number: one to three letters, a dash, dot or space or nothing, then
 * digits with an optional dot part and letter (E-101, A1.01, FA 2, T001, E-101A).
 * Grid bubbles (A, 1, A.1) are too short to pass: a bare letter and one digit
 * needs a dash, or two digits.
 */
const SHEET_NUMBER = /^([A-Z]{1,3})([-. ]?)(\d{1,3})(\.\d{1,2})?([A-Z])?$/;

function isSheetNumber(text: string): boolean {
  const match = SHEET_NUMBER.exec(text);
  if (!match) return false;
  const [, letters, mark, digits, dotPart] = match;
  return letters!.length > 1 || mark === "-" || digits!.length > 1 || Boolean(dotPart);
}

/**
 * The sheet number printed in the title block: architects set it in the
 * bottom right corner, the biggest words there. Null when no word in that
 * corner reads as one.
 */
export function titleBlockSheetNumber(words: readonly PageWord[], width: number, height: number): string | null {
  let best: PageWord | null = null;
  for (const word of words) {
    const text = clean(word.text).toUpperCase();
    // The title block sits along the right edge or the bottom, the number in the corner.
    if (word.x < width * 0.7 || word.y < height * 0.7 || !isSheetNumber(text)) continue;
    if (!best || word.height > best.height || (word.height === best.height && word.x + word.y > best.x + best.y)) best = { ...word, text };
  }
  return best ? best.text : null;
}

/** One page's name, best source first. `label` is the PDF's own page label, if any. */
export function pageName(input: { readonly page: number; readonly bookmark?: PageName; readonly label?: string; readonly sheetNumber?: string | null }): PageName {
  if (input.bookmark) return input.bookmark;
  const label = clean(input.label ?? "");
  if (label && label !== String(input.page + 1)) return { name: label, group: "" };
  if (input.sheetNumber) return { name: input.sheetNumber, group: "" };
  return { name: `Page ${input.page + 1}`, group: "" };
}

/** Does a page match the filter? Words in any order, in its name, group or page number; dashes and dots are optional. */
export function pageMatches(name: PageName, page: number, filter: string): boolean {
  const squash = (value: string): string => value.toLowerCase().replace(/[-. ]/g, "");
  const hay = `${name.name} ${name.group} ${page + 1}`.toLowerCase();
  const terms = clean(filter).toLowerCase().split(" ").filter(Boolean);
  return terms.every((term) => hay.includes(term) || squash(hay).includes(squash(term)));
}
