import { strFromU8, strToU8, zipSync } from "fflate";
import type { CellObject, WorkBook, WorkSheet } from "xlsx";
import { parseDelimited } from "./delimited.ts";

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

function cellXml(value: string, rowIndex: number, colIndex: number): string {
  const ref = cellRef(rowIndex, colIndex);
  // Style 1 is the bold header.
  const style = rowIndex === 0 ? ` s="1"` : "";
  if (rowIndex > 0 && isPlainNumber(value)) {
    return `<c r="${ref}"${style}><v>${value}</v></c>`;
  }
  return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
}

/** Column widths fitted to the longest cell, in Excel's character units. */
function colsXml(rows: readonly (readonly string[])[]): string {
  const count = Math.max(0, ...rows.map((row) => row.length));
  if (count === 0) {
    return "";
  }
  const cols = Array.from({ length: count }, (_, col) => {
    const longest = Math.max(0, ...rows.map((row) => (row[col] ?? "").length));
    const width = Math.min(60, Math.max(8, longest + 3));
    return `<col min="${col + 1}" max="${col + 1}" width="${width}" customWidth="1"/>`;
  });
  return `<cols>${cols.join("")}</cols>`;
}

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** A frozen header row, the way a schedule reads in Excel. */
const FROZEN_HEADER = `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/></sheetView></sheetViews>`;

export type XlsxTab = { readonly sheetName: string; readonly rows: readonly (readonly string[])[] };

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

function sheetXml(rows: readonly (readonly string[])[]): string {
  const sheetRows = rows
    .map((row, rowIndex) => {
      const cells = row.map((value, colIndex) => cellXml(value, rowIndex, colIndex)).join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${FROZEN_HEADER}${colsXml(rows)}<sheetData>${sheetRows}</sheetData>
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
</workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${rels}
<Relationship Id="rId${list.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    "xl/styles.xml": strToU8(STYLES_XML),
  };
  list.forEach((tab, index) => {
    files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(sheetXml(tab.rows));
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

function isTagHeader(row: readonly string[]): boolean {
  return row.some((cell) => cell.trim().toLowerCase() === "tag");
}

/** What Excel shows in a cell, the way he would copy it out. */
function cellText(cell: CellObject | undefined): string {
  if (!cell || cell.t === "z") {
    return "";
  }
  if (cell.t === "s") {
    return String(cell.v ?? "");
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

function rowsOf(utils: SheetJs["utils"], sheet: WorkSheet): string[][] {
  const ref = sheet["!ref"];
  if (!ref) {
    return [];
  }
  const range = utils.decode_range(ref);
  const rows: string[][] = [];
  for (let r = range.s.r; r <= range.e.r; r += 1) {
    const cells: string[] = [];
    for (let c = 0; c <= range.e.c; c += 1) {
      cells.push(cellText(sheet[utils.encode_cell({ r, c })] as CellObject | undefined));
    }
    while (cells.length > 0 && cells[cells.length - 1] === "") {
      cells.pop();
    }
    rows.push(cells);
  }
  return rows;
}

/** A zip (`.xlsx`, `.ods`) or an old binary `.xls`; anything else is read as text. */
function isWorkbookBytes(bytes: Uint8Array): boolean {
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const ole = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
  return zip || ole;
}

function fromHeader(rows: string[][]): string[][] {
  const at = rows.slice(0, HEADER_SEARCH_ROWS).findIndex(isTagHeader);
  return at > 0 ? rows.slice(at) : rows;
}

/**
 * The rows of the schedule in a workbook: the first visible sheet with a Tag
 * header (a cover or notes sheet in front is passed over), else the first
 * visible sheet. Rows start at the header row, so a title line above the
 * table is skipped. A `.csv` or `.tsv` file is read as text by Papa, so a
 * port "01" stays "01".
 */
export async function readXlsxSheet(bytes: Uint8Array): Promise<string[][]> {
  if (!isWorkbookBytes(bytes)) {
    return fromHeader(parseDelimited(strFromU8(bytes)));
  }
  // Loaded on the first import only: SheetJS is ~400 kB, and most sessions never read a workbook.
  return readXlsxSheetWith(await import("xlsx"), bytes);
}

/** readXlsxSheet with SheetJS already loaded: the server reads the job's Excel before it writes over it. */
export function readXlsxSheetWith(sheetjs: SheetJs, bytes: Uint8Array): string[][] {
  if (!isWorkbookBytes(bytes)) {
    return fromHeader(parseDelimited(strFromU8(bytes)));
  }
  let book: WorkBook;
  try {
    book = sheetjs.read(bytes, { type: "array", cellNF: true, cellText: true, cellDates: false, dense: false });
  } catch {
    throw new Error("That file is not a workbook Plot can read. Save it from Excel as .xlsx and try again.");
  }
  const hidden = new Set((book.Workbook?.Sheets ?? []).filter((sheet) => sheet.Hidden).map((sheet) => sheet.name));
  const visible = book.SheetNames.filter((name) => !hidden.has(name));
  const tables = visible.map((name) => rowsOf(sheetjs.utils, book.Sheets[name]!));
  const withTag = tables.find((rows) => rows.slice(0, HEADER_SEARCH_ROWS).some(isTagHeader));
  return fromHeader(withTag ?? tables[0] ?? []);
}

