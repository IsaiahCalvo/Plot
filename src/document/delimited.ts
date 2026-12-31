import Papa from "papaparse";
import { onlyWhatShows } from "./unseen-signs.ts";

/**
 * Tab- and comma-separated text, read and written by Papa Parse (MIT): Excel's
 * clipboard, a pasted schedule, a `.csv` or `.tsv` file. Papa owns the quoting
 * rules, so a cell Excel wraps in quotes because it holds a line break or a
 * tab stays one cell, a `""` inside quotes is one `"`, and an inch mark in
 * the middle of a cell (`Mount at 8" AFF`) is just a character.
 */

/** `csv`: a file with that ending. A tab in it stands inside a cell. */
export type Delimiter = "\t" | "," | "auto" | "csv";

const BYTE_ORDER_MARK = 0xfeff;

/** Excel's own note of what stands between the cells, on a line of its own. */
export const TOLD = /^"?sep=([,;\t])"?\r?\n/i;

/**
 * The words of a CSV or TSV file. Excel on Windows saves "CSV (Comma delimited)" in the Windows code page and
 * "Unicode Text" as UTF-16, so a file that is not UTF-8 is read as those: "Café" stays "Café". A picture or a PDF
 * picked by mistake is refused; read as text, it filled a table with noise.
 */
export function tableText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes.includes(0) || String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-") throw new Error("That file is not a table Plot can read. Save it from Excel as .xlsx or .csv and try again.");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Every line has the same count of semicolons outside quotes, and the first line has no comma: words with a stray ";" don't. */
function partedBySemicolons(text: string): boolean {
  const lines = text.replace(/"[^"]*"/g, "").split("\n").filter((line) => line.trim() !== "");
  const count = (line: string): number => line.split(";").length - 1;
  return lines.length > 1 && count(lines[0]!) > 0 && !lines[0]!.includes(",") && lines.every((line) => count(line) === count(lines[0]!));
}

/**
 * Rows of cells. A leading byte-order mark and one trailing line break are
 * dropped (Excel ends every copy with one); a blank line inside stays a blank
 * row. `auto` reads tabs when any line has one, else commas, or the semicolons
 * Excel writes in a CSV where 8,5 is a number (Germany, France, Brazil).
 */
export function parseDelimited(text: string, delimiter: Delimiter = "auto"): string[][] {
  const bare = text.charCodeAt(0) === BYTE_ORDER_MARK ? text.slice(1) : text;
  const lines = onlyWhatShows(bare.replace(/\r\n?/g, "\n"), " ");
  const asks = delimiter === "auto" || delimiter === "csv";
  const told = asks ? TOLD.exec(lines) : null;
  const clean = told ? lines.slice(told[0].length) : lines;
  if (clean.length === 0) {
    return [];
  }
  const chosen = asks ? (told?.[1] ?? (delimiter === "auto" && clean.includes("\t") ? "\t" : partedBySemicolons(clean) ? ";" : ",")) : delimiter;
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
