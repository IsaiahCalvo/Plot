import Papa from "papaparse";

/**
 * Tab- and comma-separated text, read and written by Papa Parse (MIT): Excel's
 * clipboard, a pasted schedule, a `.csv` or `.tsv` file. Papa owns the quoting
 * rules, so a cell Excel wraps in quotes because it holds a line break or a
 * tab stays one cell, a `""` inside quotes is one `"`, and an inch mark in
 * the middle of a cell (`Mount at 8" AFF`) is just a character.
 */

export type Delimiter = "\t" | "," | "auto";

const BYTE_ORDER_MARK = 0xfeff;

/**
 * Rows of cells. A leading byte-order mark and one trailing line break are
 * dropped (Excel ends every copy with one); a blank line inside stays a blank
 * row. `auto` reads tabs when any line has one, else commas.
 */
export function parseDelimited(text: string, delimiter: Delimiter = "auto"): string[][] {
  const bare = text.charCodeAt(0) === BYTE_ORDER_MARK ? text.slice(1) : text;
  const clean = bare.replace(/\r\n?/g, "\n");
  if (clean.length === 0) {
    return [];
  }
  const chosen = delimiter === "auto" ? (clean.includes("\t") ? "\t" : ",") : delimiter;
  const result = Papa.parse<string[]>(clean, { delimiter: chosen, newline: "\n", skipEmptyLines: false, quoteChar: '"' });
  const rows = result.data.map((row) => row.map((cell) => String(cell ?? "")));
  const last = rows[rows.length - 1];
  if (rows.length > 0 && last !== undefined && last.length === 1 && last[0] === "") {
    rows.pop();
  }
  return rows;
}

/** Excel's clipboard shape: tabs between cells, `\n` after every row, quotes only where needed. */
export function toTsv(rows: readonly (readonly string[])[], newline: "\n" | "\r\n" = "\n"): string {
  if (rows.length === 0) {
    return "";
  }
  const body = Papa.unparse(
    rows.map((row) => [...row]),
    { delimiter: "\t", newline, quotes: false, escapeFormulae: false, header: false },
  );
  return `${body}${newline}`;
}
