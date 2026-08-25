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

export function writeXlsxSheet(input: { sheetName: string; rows: readonly (readonly string[])[] }): Uint8Array {
  const name = input.sheetName.replace(/[\\/*?:[\]]/g, " ").slice(0, 31) || "Schedule";
  const sheetRows = input.rows
    .map((row, rowIndex) => {
      const cells = row
        .map((value, colIndex) => {
          return `<c r="${cellRef(rowIndex, colIndex)}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
        })
        .join("");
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
</Relationships>`),
    "xl/worksheets/sheet1.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetData>${sheetRows}</sheetData>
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
  for (const rowMatch of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const cellMatch of (rowMatch[1] ?? "").matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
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
