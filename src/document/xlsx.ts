import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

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

export function writeXlsxSheet(input: { sheetName: string; rows: readonly (readonly string[])[] }): Uint8Array {
  const name = input.sheetName.replace(/[\\/*?:[\]]/g, " ").slice(0, 31) || "Schedule";
  const sheetRows = input.rows
    .map((row, rowIndex) => {
      const cells = row.map((value, colIndex) => cellXml(value, rowIndex, colIndex)).join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");

  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${xmlEscape(name)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    "xl/styles.xml": strToU8(STYLES_XML),
    "xl/worksheets/sheet1.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${FROZEN_HEADER}${colsXml(input.rows)}<sheetData>${sheetRows}</sheetData>
</worksheet>`),
  };
  return zipSync(files);
}

function decodeXml(value: string): string {
  return value
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
}

function sharedStringsOf(xml: string): string[] {
  const values: string[] = [];
  const si = xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g);
  for (const match of si) {
    const body = match[1] ?? "";
    const parts = [...body.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((item) => decodeXml(item[1] ?? ""));
    values.push(parts.join(""));
  }
  return values;
}

function colIndex(ref: string): number {
  const letters = /^([A-Z]+)/i.exec(ref)?.[1]?.toUpperCase() ?? "A";
  let n = 0;
  for (const char of letters) {
    n = n * 26 + (char.charCodeAt(0) - 64);
  }
  return n - 1;
}

function cellText(xml: string, shared: readonly string[]): string {
  if (/\bt="inlineStr"/.test(xml)) {
    const parts = [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((item) => decodeXml(item[1] ?? ""));
    return parts.join("");
  }
  if (/\bt="s"/.test(xml)) {
    const index = Number(/<v>([\s\S]*?)<\/v>/.exec(xml)?.[1] ?? "");
    return shared[index] ?? "";
  }
  const value = /<v>([\s\S]*?)<\/v>/.exec(xml)?.[1];
  return value === undefined ? "" : decodeXml(value);
}

export function readXlsxSheet(bytes: Uint8Array): string[][] {
  const files = unzipSync(bytes);
  const names = Object.keys(files);
  const sharedName = names.find((name) => name.replace(/\\/g, "/").endsWith("xl/sharedStrings.xml"));
  const sheetName = names.find((name) => /xl\/worksheets\/sheet\d+\.xml$/i.test(name.replace(/\\/g, "/")));
  if (!sheetName) {
    return [];
  }
  const shared = sharedName ? sharedStringsOf(strFromU8(files[sharedName] ?? new Uint8Array())) : [];
  const sheet = strFromU8(files[sheetName] ?? new Uint8Array());
  const rows: string[][] = [];
  // Excel and openpyxl write a blank styled cell, or an empty row, as a
  // self-closing tag (`<c r="B2" s="1"/>`). Reading those as open tags ran
  // the blank into the next cell and shifted the whole row one column left.
  for (const rowMatch of sheet.matchAll(/<row\b(?:[^>]*?\/>|[^>]*>([\s\S]*?)<\/row>)/g)) {
    const cells: string[] = [];
    for (const cellMatch of (rowMatch[1] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cellMatch[1] ?? "";
      const ref = /r="([A-Z]+\d+)"/i.exec(attrs)?.[1] ?? "";
      const index = colIndex(ref);
      while (cells.length < index) {
        cells.push("");
      }
      cells[index] = cellText(`<c ${attrs}>${cellMatch[2] ?? ""}</c>`, shared);
    }
    rows.push(cells);
  }
  return rows;
}
