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

/** Excel's own note of what stands between the cells, on a line of its own. */
const TOLD = /^"?sep=([,;\t|])"?\n/i;

/**
 * The words of a CSV or TSV file. Excel on Windows saves "CSV (Comma delimited)" in the Windows code page and
 * "Unicode Text" as UTF-16, so a file that is not UTF-8 is read as those: "Café" stays "Café". A picture or a PDF
 * picked by mistake is refused; read as text, it filled a table with noise.
 */
export function tableText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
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

/** What can stand between the cells of a file, the likeliest first. */
const MARKS = [",", "\t", ";", "|"];

/**
 * What stands between the cells of a file: the mark that parts the most lines into the same number of cells. The first
 * line alone can't tell: it may be a title. A ";" or "|" in the words of a few lines is no mark.
 */
function markOf(text: string): string {
  let best = { mark: ",", share: 0, width: 0 };
  for (const mark of MARKS) {
    const lines = Papa.parse<string[]>(text, { delimiter: mark, newline: "\n", preview: 100 }).data.filter((row) => row.some((cell) => cell.trim() !== ""));
    const widths = new Map<number, number>();
    for (const { length } of lines) if (length > 1) widths.set(length, (widths.get(length) ?? 0) + 1);
    const [width, count] = [...widths].reduce((most, next) => (next[1] > most[1] ? next : most), [0, 0]);
    const share = count / Math.max(1, lines.length);
    if ((mark === ";" || mark === "|") && share <= 0.5) continue;
    if (share > best.share || (share === best.share && width > best.width)) best = { mark, share, width };
  }
  return best.mark;
}

/** `="0012"`: how a list keeps Excel from dropping the zeros. Excel shows 0012. */
const shownCell = (cell: string): string => /^="((?:[^"]|"")*)"$/.exec(cell)?.[1]?.replaceAll('""', '"') ?? cell;

/**
 * Rows split as Excel splits them when a quote is out of place, where Papa runs the rest of the file into one cell.
 * Words after a closing quote stay in the cell ("Main" lobby is Main lobby). A quote that never closes is a character,
 * and `open` is the row it stands in.
 */
function looseRows(text: string, mark: string): { rows: string[][]; open?: number } {
  const rows: string[][] = [[]];
  let open: number | undefined;
  for (let at = 0; ;) {
    let cell = "";
    if (text[at] === '"') {
      let shut = at + 1;
      while ((shut = text.indexOf('"', shut)) >= 0 && text[shut + 1] === '"') shut += 2;
      if (shut < 0) open ??= rows.length;
      else {
        cell = text.slice(at + 1, shut).replaceAll('""', '"');
        at = shut + 1;
      }
    }
    let end = at;
    while (end < text.length && text[end] !== mark && text[end] !== "\n") end += 1;
    rows[rows.length - 1]!.push(cell + text.slice(at, end));
    if (end >= text.length) return { rows, ...(open === undefined ? {} : { open }) };
    if (text[end] === "\n") rows.push([]);
    at = end + 1;
  }
}

/** A file's text with one kind of line end and no hidden signs, and what stands between its cells. */
function fileText(text: string): { clean: string; told?: string } {
  const lines = onlyWhatShows(text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"), " ");
  const told = TOLD.exec(lines);
  return told ? { clean: lines.slice(told[0].length), told: told[1]! } : { clean: lines };
}

/**
 * A file's rows for an import, blank cells at the end of a row left out: Excel saves commas for every cell that was
 * ever touched. `check` hears the size as it grows, so a file far too big stops early.
 */
export function fileRows(text: string, check: (rows: number, columns: number) => void): string[][] {
  const { clean, told } = fileText(text);
  if (!clean) return [];
  const delimiter = told ?? markOf(clean);
  const rows: string[][] = [];
  const blank: string[] = [];
  let held = 0;
  const take = (cells: readonly string[]): void => {
    let width = cells.length;
    while (width > 0 && cells[width - 1]!.trim() === "") width -= 1;
    rows.push(width ? cells.slice(0, width).map(shownCell) : blank);
    if (!width) return;
    held = rows.length;
    check(held, width);
  };
  let loose = false;
  Papa.parse<string[]>(clean, {
    delimiter, newline: "\n", fastMode: false,
    step({ data, errors }, parser) {
      loose = errors.some((error) => error.type === "Quotes");
      if (loose) parser.abort();
      else take(data);
    },
  });
  if (loose) {
    const split = looseRows(clean, delimiter);
    if (split.open !== undefined) throw new Error(`Check the quotes on record ${split.open} and try again.`);
    rows.length = 0;
    split.rows.forEach(take);
  }
  rows.length = held;
  return rows;
}

/**
 * Rows of cells. A leading byte-order mark and one trailing line break are
 * dropped (Excel ends every copy with one); a blank line inside stays a blank
 * row. `auto` reads tabs when any line has one, else commas, or the semicolons
 * Excel writes in a CSV where 8,5 is a number (Germany, France, Brazil).
 */
export function parseDelimited(text: string, delimiter: Delimiter = "auto"): string[][] {
  const asks = delimiter === "auto" || delimiter === "csv";
  const { clean, told } = asks ? fileText(text) : { clean: onlyWhatShows(text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"), " "), told: undefined };
  if (clean.length === 0) {
    return [];
  }
  const chosen = told ?? (delimiter === "csv" ? markOf(clean) : delimiter !== "auto" ? delimiter : clean.includes("\t") ? "\t" : partedBySemicolons(clean) ? ";" : ",");
  const result = Papa.parse<string[]>(clean, { delimiter: chosen, newline: "\n", skipEmptyLines: false, quoteChar: '"' });
  const parted = result.errors.some((error) => error.type === "Quotes") ? looseRows(clean, chosen).rows : result.data;
  const rows = parted.map((row) => row.map((cell) => (asks ? shownCell(String(cell ?? "")) : String(cell ?? ""))));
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
