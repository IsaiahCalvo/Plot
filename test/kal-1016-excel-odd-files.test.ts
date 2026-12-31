import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { parseScheduleXlsx } from "../src/document/schedule.ts";
import { readXlsxSheet, readXlsxTabs, xlsxMergesOf, xlsxRowsUnfilled } from "../src/document/xlsx.ts";

/** KAL-1016: workbooks as people leave them: formatted down to the last row, or one Location merged over several cameras. */

type Sheet = { rows: readonly (readonly string[])[]; dimension?: string; merges?: readonly string[]; more?: string };

function book({ rows, dimension, merges = [], more = "" }: Sheet): Uint8Array {
  const cell = (text: string, r: number, c: number): string => (text ? `<c r="${String.fromCharCode(65 + c)}${r + 1}" t="inlineStr"><is><t>${text}</t></is></c>` : "");
  const data = rows.map((row, r) => `<row r="${r + 1}">${row.map((text, c) => cell(text, r, c)).join("")}</row>`).join("");
  const ns = `xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"`;
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const files = {
    "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    "_rels/.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<workbook ${ns} xmlns:r="${rel}"><sheets><sheet name="Camera Schedule" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": `<worksheet ${ns}>${dimension ? `<dimension ref="${dimension}"/>` : ""}<sheetData>${data}${more}</sheetData>${merges.length ? `<mergeCells>${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join("")}</mergeCells>` : ""}</worksheet>`,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));
}

const ROWS = [
  ["Block Name", "Location", "Description", "Qty"],
  ["C-1-01", "Lobby", "Front", "2"],
  ["C-1-02", "", "Back", ""],
  ["C-1-03", "Gym", "Side", "1"],
];

describe("a workbook formatted down to its last row", () => {
  const far = book({ rows: ROWS, dimension: "A1:XFD1048576", more: `<row r="1048576"><c r="XFD1048576" s="0"/></row>` });

  it("opens at once with the rows it holds", async () => {
    expect((await parseScheduleXlsx(far)).map((row) => row.tag)).toEqual(["C-1-01", "C-1-02", "C-1-03"]);
    expect(await readXlsxSheet(far, (rows, columns) => expect([rows, columns]).toEqual([4, 4]))).toEqual(ROWS.map((row) => (row.at(-1) ? row : row.slice(0, 3))));
    expect((await readXlsxTabs(far))[0]!.rows).toHaveLength(4);
  }, 5000);
});

describe("one Location merged over several cameras", () => {
  it("is each camera's Location, in an import and in the live workbook", async () => {
    const bytes = book({ rows: ROWS, merges: ["B2:B3"] });
    expect((await parseScheduleXlsx(bytes)).map((row) => row.location)).toEqual(["Lobby", "Lobby", "Gym"]);
    expect((await readXlsxTabs(bytes))[0]!.rows.map((row) => row[1])).toEqual(["Location", "Lobby", "Lobby", "Gym"]);
  });

  it("counts from the header under a title", async () => {
    const bytes = book({ rows: [["Camera Schedule"], ["", "", "", ""], ...ROWS], merges: ["A1:D1", "B4:B5"] });
    expect((await parseScheduleXlsx(bytes)).map((row) => row.location)).toEqual(["Lobby", "Lobby", "Gym"]);
  });

  it("never copies a Tag or a count, or fills a row with nothing of its own", async () => {
    const rows = await readXlsxSheet(book({ rows: [...ROWS, ["C-1-04", "Hall", "East", "3"], ["", "", "", ""], ["", "", "West", ""]], merges: ["D2:D3", "A5:A7", "B5:B7"] }));
    expect(rows[2]).toEqual(["C-1-02", "", "Back"]);
    expect(rows[5]).toEqual([]);
    expect(rows[6]).toEqual(["", "Hall", "West"]);
  });

  it("stays as the file has it for a table that keeps merged cells of its own", async () => {
    const rows = await readXlsxSheet(book({ rows: ROWS, merges: ["B2:B3"] }));
    expect(xlsxMergesOf(rows)).toEqual([{ row: 1, col: 1, rows: 2, cols: 1 }]);
    expect(xlsxRowsUnfilled(rows)[2]).toEqual(["C-1-02", "", "Back"]);
  });
});
