/**
 * Any write to an adopted style sheet makes the browser restyle the whole
 * page, even when the text is the same (gap S35: a Sheet switch let go of
 * empty picks and restyled 3,500 nodes). Writes only when the text changes.
 */
const written = new WeakMap<CSSStyleSheet, string>();

export function writeSheetCss(sheet: CSSStyleSheet, css: string): void {
  if ((written.get(sheet) ?? "") === css) return;
  written.set(sheet, css);
  sheet.replaceSync(css);
}
