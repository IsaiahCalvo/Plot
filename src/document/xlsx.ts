import { safeUnzip } from "./safe-unzip.ts";
import { strToU8, zipSync } from "fflate";
import type { CellObject, WorkBook, WorkSheet } from "xlsx";
import { parseDelimited, tableText } from "./delimited.ts";
import { onlyWhatShows } from "./unseen-signs.ts";
import { headingKey } from "./tables/old-headings.ts";

function xmlEscape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function colName(index: number): string {
  let n = index + 1;
  let name = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

function cellRef(row: number, col: number): string {
  return `${colName(col)}${row + 1}`;
}

/**
 * A cell Excel reads as a number: plain digits, no leading zero, at most 15
 * digits (Excel's precision). Ports, VLANs and counts go in as numbers so
 * Excel shows no green "number stored as text" corner; "01" or an IP stays text.
 */
export function isPlainNumber(value: string): boolean {
  return /^-?(0|[1-9]\d{0,14})(\.\d{1,6})?$/.test(value) && !/\.\d*0$/.test(value);
}

/**
 * "85 ft" or "1,250 ft": a length Excel can add up, shown with its unit. "±85 ft", worked out on a plan marked not to
 * scale, is a number too, its ± in the cell's format, so SUM still counts it (#666).
 */
const FEET = /^(±)?(\d{1,3}(?:,\d{3})+|\d{1,12})(\.\d{1,2})? ft$/;

/**
 * Cell styles, by index in STYLES_XML's cellXfs: plain, bold, feet, bold feet,
 * feet with one decimal, bold feet with one decimal, text, bold text, then the
 * same four feet styles with ±.
 */
function styleOf(bold: boolean, kind: "plain" | "feet" | "feet1" | "text" | "approx" | "approx1"): number {
  const base = kind === "feet" ? 2 : kind === "feet1" ? 4 : kind === "text" ? 6 : kind === "approx" ? 8 : kind === "approx1" ? 10 : 0;
  return base + (bold ? 1 : 0);
}

/**
 * A figure printed with a thousands comma or with its decimals to the last 0 ("36,640.51", "3.00", "1,560"): a number
 * Excel adds up, kept looking as printed by a number format (#668). Up to 3 decimals; a leading zero ("01") stays text.
 */
const SHOWN_NUMBER = /^(-?)(\d{1,3}(?:,\d{3})+|0|[1-9]\d{0,14})(?:\.(\d{1,3}))?$/;

/** The shown-number formats, in STYLES_XML's order: with a comma 0 to 3 decimals, then without one 1 to 3. */
const SHOWN_FORMATS: readonly { comma: boolean; decimals: number }[] = [0, 1, 2, 3].map((decimals) => ({ comma: true, decimals })).concat([1, 2, 3].map((decimals) => ({ comma: false, decimals })));
const SHOWN_FMT_BASE = 168;
const SHOWN_XF_BASE = 12;
/** Wrapped words after the shown numbers: plain, bold, text, bold text. */
const WRAP_XF_BASE = SHOWN_XF_BASE + SHOWN_FORMATS.length * 2;
/** The widest a column gets, in Excel's character units. Longer words wrap, or the next cell hid the rest (KAL-973). */
const WIDEST = 60;

function shownNumber(value: string): { number: number; format: number } | null {
  if (isPlainNumber(value)) return null;
  const match = SHOWN_NUMBER.exec(value);
  if (!match) return null;
  const comma = match[2]!.includes(",");
  const decimals = match[3]?.length ?? 0;
  const format = SHOWN_FORMATS.findIndex((one) => one.comma === comma && one.decimals === decimals);
  return format < 0 ? null : { number: Number(`${match[1]}${match[2]!.replaceAll(",", "")}${match[3] ? `.${match[3]}` : ""}`), format };
}

function cellXml(value: string, rowIndex: number, colIndex: number, bold: boolean, text: boolean): string {
  const ref = cellRef(rowIndex, colIndex);
  const feet = rowIndex > 0 && !text ? FEET.exec(value) : null;
  if (feet) {
    const number = `${feet[2]!.replaceAll(",", "")}${feet[3] ?? ""}`;
    const s = styleOf(bold, feet[1] ? (feet[3] ? "approx1" : "approx") : feet[3] ? "feet1" : "feet");
    return `<c r="${ref}" s="${s}"><v>${Number(number)}</v></c>`;
  }
  const asText = text && rowIndex > 0;
  const heavy = rowIndex === 0 || bold;
  const s = value.length > WIDEST || value.includes("\n") ? WRAP_XF_BASE + (asText ? 2 : 0) + (heavy ? 1 : 0) : styleOf(heavy, asText ? "text" : "plain");
  const style = s ? ` s="${s}"` : "";
  if (rowIndex > 0 && !text && isPlainNumber(value)) {
    return `<c r="${ref}"${style}><v>${value}</v></c>`;
  }
  const shown = rowIndex > 0 && !text ? shownNumber(value) : null;
  if (shown) return `<c r="${ref}" s="${SHOWN_XF_BASE + shown.format * 2 + (bold ? 1 : 0)}"><v>${shown.number}</v></c>`;
  return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
}

/** Column widths fitted to the longest cell, in Excel's character units. */
function colWidths(rows: readonly (readonly string[])[]): number[] {
  const count = Math.max(0, ...rows.map((row) => row.length));
  return Array.from({ length: count }, (_, col) => {
    const longest = Math.max(0, ...rows.map((row) => (row[col] ?? "").length));
    return Math.min(WIDEST, Math.max(8, longest + 3));
  });
}

function colsXml(widths: readonly number[]): string {
  if (widths.length === 0) return "";
  return `<cols>${widths.map((width, col) => `<col min="${col + 1}" max="${col + 1}" width="${width}" customWidth="1"/>`).join("")}</cols>`;
}

/** Every cell stands at the top of its row, level with the first line of a wrapped one. */
const XF = (numFmt: number, font: number, wrap = false) => `<xf numFmtId="${numFmt}" fontId="${font}" fillId="0" borderId="0" xfId="0"${font ? ` applyFont="1"` : ""}${numFmt ? ` applyNumberFormat="1"` : ""} applyAlignment="1"><alignment vertical="top"${wrap ? ` wrapText="1"` : ""}/></xf>`;

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="${4 + SHOWN_FORMATS.length}"><numFmt numFmtId="164" formatCode="#,##0&quot; ft&quot;"/><numFmt numFmtId="165" formatCode="#,##0.0&quot; ft&quot;"/><numFmt numFmtId="166" formatCode="&quot;±&quot;#,##0&quot; ft&quot;"/><numFmt numFmtId="167" formatCode="&quot;±&quot;#,##0.0&quot; ft&quot;"/>${SHOWN_FORMATS.map((one, i) => `<numFmt numFmtId="${SHOWN_FMT_BASE + i}" formatCode="${one.comma ? "#,##0" : "0"}${one.decimals ? `.${"0".repeat(one.decimals)}` : ""}"/>`).join("")}</numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${WRAP_XF_BASE + 4}">${XF(0, 0)}${XF(0, 1)}${XF(164, 0)}${XF(164, 1)}${XF(165, 0)}${XF(165, 1)}${XF(49, 0)}${XF(49, 1)}${XF(166, 0)}${XF(166, 1)}${XF(167, 0)}${XF(167, 1)}${SHOWN_FORMATS.map((_one, i) => `${XF(SHOWN_FMT_BASE + i, 0)}${XF(SHOWN_FMT_BASE + i, 1)}`).join("")}${XF(0, 0, true)}${XF(0, 1, true)}${XF(49, 0, true)}${XF(49, 1, true)}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const FIT_ACROSS = `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>`;
/** What one page on its side holds, in Excel's character units: about 135 at full size, and 11 point words stay readable down to 60%. */
const PAGE_CHARS = 225;

/** Prints on its side, shrunk to fit across: one page, or as many as keep a wide table's words readable. */
function pageSetupXml(widths: readonly number[]): string {
  const across = Math.max(1, Math.ceil(widths.reduce((sum, width) => sum + width, 0) / PAGE_CHARS));
  return `<pageMargins left="0.5" right="0.5" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="${across}" fitToHeight="0"/>`;
}

/** A frozen header row, the way a schedule reads in Excel. */
const FROZEN_HEADER = `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/></sheetView></sheetViews>`;

export type XlsxTab = {
  readonly sheetName: string;
  readonly rows: readonly (readonly string[])[];
  /** Rows after the header printed bold: group headings and the total, as the Sheet prints them. */
  readonly boldRows?: readonly number[];
  /** Columns kept as text, so a part number of digits keeps its leading zeros and never turns to 2.41E+10. */
  readonly textColumns?: readonly number[];
  /** Merged blocks, by row (0 is the header) and column. */
  readonly merges?: readonly XlsxMerge[];
};

export type XlsxMerge = { readonly row: number; readonly col: number; readonly rows: number; readonly cols: number };

function mergesXml(merges: readonly XlsxMerge[] | undefined): string {
  if (!merges || merges.length === 0) return "";
  const refs = merges.map((merge) => `<mergeCell ref="${cellRef(merge.row, merge.col)}:${cellRef(merge.row + merge.rows - 1, merge.col + merge.cols - 1)}"/>`);
  return `<mergeCells count="${refs.length}">${refs.join("")}</mergeCells>`;
}

export function writeXlsxSheet(input: XlsxTab): Uint8Array {
  return writeXlsxBook([input]);
}

/** A tab name Excel accepts: no \\ / * ? : [ ], at most 31 characters, unique in the book. */
function tabNames(tabs: readonly XlsxTab[]): string[] {
  const used = new Set<string>();
  return tabs.map((tab) => {
    const base = tab.sheetName.replace(/[\\/*?:[\]]/g, " ").slice(0, 31).trim() || "Schedule";
    let name = base;
    for (let n = 2; used.has(name.toLowerCase()); n += 1) name = `${base.slice(0, 27)} (${n})`;
    used.add(name.toLowerCase());
    return name;
  });
}

function sheetXml(tab: XlsxTab): string {
  const { rows } = tab;
  const widths = colWidths(rows);
  const bold = new Set(tab.boldRows ?? []);
  const text = new Set(tab.textColumns ?? []);
  const sheetRows = rows
    .map((row, rowIndex) => {
      const cells = row.map((value, colIndex) => cellXml(value, rowIndex, colIndex, bold.has(rowIndex), text.has(colIndex))).join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");
  // A text column of digits is meant as text: Excel shows no green "number stored as text" corner.
  const last = Math.max(2, rows.length);
  const ranges = [...text].sort((a, b) => a - b).map((col) => `${colName(col)}2:${colName(col)}${last}`);
  const ignored = ranges.length > 0 ? `<ignoredErrors><ignoredError sqref="${ranges.join(" ")}" numberStoredAsText="1"/></ignoredErrors>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${FIT_ACROSS}${FROZEN_HEADER}${colsXml(widths)}<sheetData>${sheetRows}</sheetData>${mergesXml(tab.merges)}${pageSetupXml(widths)}${ignored}
</worksheet>`;
}

/** One workbook, one tab per schedule, each with its bold frozen header row. */
export function writeXlsxBook(tabs: readonly XlsxTab[]): Uint8Array {
  const list = tabs.length > 0 ? tabs : [{ sheetName: "Schedule", rows: [] }];
  const names = tabNames(list);
  const overrides = list
    .map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
    .join("\n");
  const sheets = names.map((name, index) => `<sheet name="${xmlEscape(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join("");
  // The header row prints again on every page.
  const titles = names.map((name, index) => `<definedName name="_xlnm.Print_Titles" localSheetId="${index}">'${xmlEscape(name.replace(/'/g, "''"))}'!$1:$1</definedName>`).join("");
  const rels = list
    .map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`)
    .join("\n");
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${overrides}
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheets}</sheets>
<definedNames>${titles}</definedNames>
</workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${rels}
<Relationship Id="rId${list.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    "xl/styles.xml": strToU8(STYLES_XML),
  };
  list.forEach((tab, index) => {
    files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(sheetXml(tab));
  });
  return zipSync(files);
}

/*
 * Reading is SheetJS CE (Apache-2.0). Writing stays the small writer above:
 * CE cannot write the bold, frozen header row Excel users expect, and the
 * writer is a fixed template with nothing to parse. Reading is where the edge
 * cases live, since the file comes from whatever Excel, Google Sheets or
 * LibreOffice he saved it with: shared and rich-text strings, rows and cells
 * left out of the XML, `&#10;` line breaks, formula results, numbers Excel
 * formats (a port "007", a date), the workbook's own sheet order, hidden
 * sheets, and old `.xls` and `.ods` files.
 */

type SheetJs = typeof import("xlsx");

const HEADER_SEARCH_ROWS = 10;

/**
 * The Tag column's headings, as `TAG_HEADINGS` in schedule.ts: Plot's own, and the printed Camera Schedule's
 * "Block Name", which its Excel export writes (an old "Device Name" reads as it). A sheet with a title over a
 * "Block Name" header was not found (#783).
 */
const TAG_HEADER_WORDS = ["tag", "block name"];

function isTagHeader(row: readonly string[]): boolean {
  return row.some((cell) => TAG_HEADER_WORDS.includes(headingKey(cell)));
}

/** What Excel shows in a cell, the way he would copy it out. */
function cellText(cell: CellObject | undefined): string {
  if (!cell || cell.t === "z") {
    return "";
  }
  if (cell.t === "s") {
    return onlyWhatShows(String(cell.v ?? ""));
  }
  if (cell.t === "b") {
    return cell.v ? "TRUE" : "FALSE";
  }
  if (cell.t === "n" && typeof cell.v === "number" && (!cell.z || cell.z === "General")) {
    // General shows the number itself; 15 digits is Excel's precision, so a
    // stored 0.30000000000000004 reads 0.3 and a 12-digit serial stays whole.
    return String(Number(cell.v.toPrecision(15)));
  }
  return cell.w ?? String(cell.v ?? "");
}

type WorkbookRangeCheck = (rows: number, columns: number) => void;

/**
 * A sheet's rows as text, from its first used row. Read from the cells that hold something, not from the range the
 * file names: a sheet formatted down to its last row names 17 billion cells, and reading each one never ended (KAL-1016).
 */
function rowsOf(utils: SheetJs["utils"], sheet: WorkSheet, checkRange?: WorkbookRangeCheck): string[][] {
  const ref = sheet["!ref"];
  if (!ref) {
    return [];
  }
  const top = utils.decode_range(ref).s.r;
  const held: { r: number; c: number; text: string }[] = [];
  let last = top - 1;
  let widest = 0;
  for (const key of Object.keys(sheet)) {
    if (key.startsWith("!")) continue;
    const text = cellText(sheet[key] as CellObject | undefined);
    if (text === "") continue;
    const { r, c } = utils.decode_cell(key);
    if (r < top) continue;
    held.push({ r, c, text });
    last = Math.max(last, r);
    widest = Math.max(widest, c + 1);
  }
  checkRange?.(last - top + 1, widest);
  const rows: string[][] = Array.from({ length: last - top + 1 }, () => []);
  for (const { r, c, text } of held) {
    const cells = rows[r - top]!;
    while (cells.length < c) cells.push("");
    cells[c] = text;
  }
  return rows;
}

/** Columns a merged block is not copied down in: a Tag names one row, and a count or a price would be added up twice. */
const ONE_PER_ROW = /^(tag|block name|device (id|tag|name)|item|id|no\.?|#)$|qty|quantit|count|cost|price|total/;

/**
 * A block merged down a column (one Location over three cameras) says its words for every row it covers, as it reads
 * in Excel. The file keeps them on the first row only, and the rows below read as blank: a blank clears the cell.
 */
function mergedDown(rows: string[][], merges: readonly XlsxMerge[]): string[][] {
  const down = merges.filter((merge) => merge.rows > 1 && merge.row > 0 && !ONE_PER_ROW.test(headingKey(rows[0]?.[merge.col] ?? "")) && rows[merge.row]?.[merge.col]);
  if (down.length === 0) return rows;
  const out = rows.map((row) => [...row]);
  for (const merge of down) {
    for (let r = merge.row + 1; r < Math.min(out.length, merge.row + merge.rows); r += 1) {
      const cells = out[r]!;
      // A row with nothing of its own stays blank: it is no row of the table.
      if (cells.length === 0) continue;
      while (cells.length < merge.col) cells.push("");
      cells[merge.col] ||= rows[merge.row]![merge.col]!;
    }
  }
  return out;
}

/** A sheet from its header row, with its merged blocks counted from there. */
function tableOf(utils: SheetJs["utils"], sheet: WorkSheet | undefined, all: string[][]): { rows: string[][]; merges: XlsxMerge[]; above: number } {
  const rows = fromHeader(all);
  const top = (sheet?.["!ref"] ? utils.decode_range(sheet["!ref"]).s.r : 0) + (all.length - rows.length);
  const merges = (sheet?.["!merges"] ?? []).map((range) => ({ row: range.s.r - top, col: range.s.c, rows: range.e.r - range.s.r + 1, cols: range.e.c - range.s.c + 1 })).filter((merge) => merge.row >= 0);
  return { rows, merges, above: top };
}

/** A zip (`.xlsx`, `.ods`) or an old binary `.xls`; anything else is read as text. */
function isWorkbookBytes(bytes: Uint8Array): boolean {
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const ole = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
  return zip || ole;
}

/** The row that names a Tag, near the top; -1 with none. */
export const headerRowAt = (rows: readonly (readonly string[])[]): number => rows.slice(0, HEADER_SEARCH_ROWS).findIndex(isTagHeader);

export function fromHeader(rows: string[][]): string[][] {
  const at = headerRowAt(rows);
  return at > 0 ? rows.slice(at) : rows;
}

/**
 * The rows of the schedule in a workbook: the first visible sheet with a Tag
 * header (a cover or notes sheet in front is passed over), else the first
 * visible sheet. Rows start at the header row, so a title line above the
 * table is skipped. A `.csv` or `.tsv` file is read as text by Papa, so a
 * port "01" stays "01".
 */
export async function readXlsxSheet(bytes: Uint8Array, checkRange?: WorkbookRangeCheck): Promise<string[][]> {
  if (!isWorkbookBytes(bytes)) {
    if (checkRange) throw new Error("Plot could not read this workbook. Save it as XLSX, CSV or TSV and try again.");
    return fromHeader(parseDelimited(tableText(bytes)));
  }
  // Loaded on the first import only: SheetJS is ~400 kB, and most sessions never read a workbook.
  return readXlsxSheetWith(await import("xlsx"), bytes, checkRange);
}

/** readXlsxSheet with SheetJS already loaded: the server reads the job's Excel before it writes over it. */
export function readXlsxSheetWith(sheetjs: SheetJs, bytes: Uint8Array, checkRange?: WorkbookRangeCheck): string[][] {
  if (!isWorkbookBytes(bytes)) {
    return fromHeader(parseDelimited(tableText(bytes)));
  }
  let book: WorkBook;
  try {
    book = sheetjs.read(bytes, { type: "array", cellNF: true, cellText: true, cellDates: false, dense: false });
  } catch {
    throw new Error("That file is not a workbook Plot can read. Save it from Excel as .xlsx and try again.");
  }
  const hidden = new Set((book.Workbook?.Sheets ?? []).filter((sheet) => sheet.Hidden).map((sheet) => sheet.name));
  const visible = book.SheetNames.filter((name) => !hidden.has(name));
  const tables = visible.map((name) => rowsOf(sheetjs.utils, book.Sheets[name]!, checkRange));
  const withTag = tables.findIndex((rows) => rows.slice(0, HEADER_SEARCH_ROWS).some(isTagHeader));
  const at = withTag >= 0 ? withTag : 0;
  const all = tables[at] ?? [];
  const { rows, merges, above } = tableOf(sheetjs.utils, book.Sheets[visible[at] ?? ""], all);
  const filled = mergedDown(rows, merges);
  fileMerges.set(filled, { merges, rows, above });
  return filled;
}

export type XlsxSheetRows = { readonly name: string; readonly rows: string[][] };

/** Every visible sheet of a workbook that holds something, each from its header row, and which one readXlsxSheet takes. */
export async function readXlsxSheets(bytes: Uint8Array, checkRange?: WorkbookRangeCheck): Promise<{ sheets: XlsxSheetRows[]; pick: number }> {
  if (!isWorkbookBytes(bytes)) throw new Error("Plot could not read this workbook. Save it as XLSX, CSV or TSV and try again.");
  const sheetjs = await import("xlsx");
  let book: WorkBook;
  try {
    book = sheetjs.read(bytes, { type: "array", cellNF: true, cellText: true, cellDates: false, dense: false });
  } catch {
    throw new Error("That file is not a workbook Plot can read. Save it from Excel as .xlsx and try again.");
  }
  const hidden = new Set((book.Workbook?.Sheets ?? []).filter((sheet) => sheet.Hidden).map((sheet) => sheet.name));
  const sheets = book.SheetNames.filter((name) => !hidden.has(name))
    .map((name) => ({ name, rows: rowsOf(sheetjs.utils, book.Sheets[name]!, checkRange) }))
    .filter(({ rows }) => rows.some((row) => row.some((cell) => cell.trim())));
  const withTag = sheets.findIndex(({ rows }) => rows.slice(0, HEADER_SEARCH_ROWS).some(isTagHeader));
  const filled = (name: string, all: string[][]): string[][] => {
    const { rows, merges, above } = tableOf(sheetjs.utils, book.Sheets[name], all);
    const down = mergedDown(rows, merges);
    fileMerges.set(down, { merges, rows, above });
    return down;
  };
  return { sheets: sheets.map(({ name, rows }) => ({ name, rows: filled(name, rows) })), pick: Math.max(0, withTag) };
}

/** The merged blocks of the rows a workbook read gave, by row (0 is the header) and column; none for a CSV. */
const fileMerges = new WeakMap<readonly (readonly string[])[], { readonly merges: readonly XlsxMerge[]; readonly rows: readonly (readonly string[])[]; readonly above: number }>();

export function xlsxMergesOf(rows: readonly (readonly string[])[]): readonly XlsxMerge[] {
  return fileMerges.get(rows)?.merges ?? [];
}

/** How many of the sheet's own rows stand over these: a message about row 7 means the row Excel numbers 7. */
export const rowsAbove = (rows: readonly (readonly string[])[]): number => fileMerges.get(rows)?.above ?? 0;

/** The rows as the file holds them, blank under a merged block: a table that keeps merged cells of its own reads these. */
export function xlsxRowsUnfilled(rows: readonly (readonly string[])[]): readonly (readonly string[])[] {
  return fileMerges.get(rows)?.rows ?? rows;
}

/** Read each visible tab in an Excel sync workbook with bounded cell ranges. */
export async function readXlsxTabs(bytes: Uint8Array): Promise<XlsxTab[]> {
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error("Choose an Excel .xlsx workbook.");
  safeUnzip(bytes, () => false);
  const sheetjs = await import("xlsx");
  const book = sheetjs.read(bytes, { type: "array", cellNF: true, cellText: true });
  const hidden = new Set((book.Workbook?.Sheets ?? []).filter((sheet) => sheet.Hidden).map((sheet) => sheet.name));
  let cells = 0;
  return book.SheetNames.filter((name) => !hidden.has(name)).map((sheetName) => {
    const sheet = book.Sheets[sheetName]!;
    const { rows, merges } = tableOf(sheetjs.utils, sheet, rowsOf(sheetjs.utils, sheet, (count, columns) => {
      cells += count * columns;
      if (cells > 1_000_000) throw new Error("This workbook has too many cells to sync.");
    }));
    return { sheetName, rows: mergedDown(rows, merges) };
  });
}
