import { describe, expect, it } from "vitest";
import { strToU8 } from "fflate";
import { utils, write } from "xlsx";
import { readXlsxSheet, writeXlsxSheet } from "../src/document/xlsx.ts";
import { parsePatchingXlsx } from "../src/document/patching.ts";
import { istr, workbookZip } from "./xlsx-fixture.ts";

/**
 * The files the old regex reader got wrong, now read by SheetJS CE. Each
 * case is a shape Excel, Google Sheets or LibreOffice really writes.
 */
describe("reading a schedule workbook (SheetJS CE)", () => {
  it("keeps a row's place when Excel leaves a blank row out of the XML", async () => {
    const xml = `<sheetData><row r="1">${istr("A1", "Tag")}${istr("B1", "IP")}</row><row r="3">${istr("A3", "C-1-02")}${istr("B3", "10.0.0.6")}</row></sheetData>`;
    const rows = await readXlsxSheet(workbookZip({ sheets: [{ name: "S", xml }] }));
    expect(rows).toEqual([["Tag", "IP"], [], ["C-1-02", "10.0.0.6"]]);
  });

  it("reads a line break Excel stores as &#10; and a rich-text shared string", async () => {
    const shared = `<si><t>Tag</t></si><si><t>Description</t></si><si><r><t>Lobby </t></r><r><rPr><b/></rPr><t>dome</t></r></si><si><t>two&#10;lines</t></si>`;
    const xml = `<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="s"><v>3</v></c></row></sheetData>`;
    const rows = await readXlsxSheet(workbookZip({ sheets: [{ name: "S", xml }], sharedStrings: shared }));
    expect(rows[1]).toEqual(["Lobby dome", "two\nlines"]);
  });

  it("reads a formula's cached result, and a General number as Excel shows it", async () => {
    const xml = `<sheetData><row r="1">${istr("A1", "Tag")}${istr("B1", "VLAN")}${istr("C1", "Port")}</row><row r="2">${istr("A2", "C-1-01")}<c r="B2"><f>10+10</f><v>20</v></c><c r="C2"><v>0.30000000000000004</v></c></row><row r="3">${istr("A3", "C-1-02")}<c r="B3" t="str"><f>"V"&amp;"30"</f><v>V30</v></c></row></sheetData>`;
    const rows = await readXlsxSheet(workbookZip({ sheets: [{ name: "S", xml }] }));
    expect(rows[1]).toEqual(["C-1-01", "20", "0.3"]);
    expect(rows[2]).toEqual(["C-1-02", "V30"]);
  });

  it("reads the sheet with the Tag header, passing over a cover sheet and a hidden one", async () => {
    const cover = `<sheetData><row r="1">${istr("A1", "Riverside Clinic")}</row></sheetData>`;
    const hidden = `<sheetData><row r="1">${istr("A1", "Tag")}</row><row r="2">${istr("A2", "OLD-1")}</row></sheetData>`;
    const table = `<sheetData><row r="1">${istr("A1", "Camera Schedule")}</row><row r="2">${istr("A2", "Tag")}${istr("B2", "IP")}</row><row r="3">${istr("A3", "C-1-01")}${istr("B3", "10.0.0.5")}</row></sheetData>`;
    const bytes = workbookZip({
      sheets: [
        { name: "Cover", xml: cover },
        { name: "Old", xml: hidden, hidden: true },
        { name: "Patching", xml: table },
      ],
    });
    expect(await readXlsxSheet(bytes)).toEqual([["Tag", "IP"], ["C-1-01", "10.0.0.5"]]);
  });

  it("reads what Plot's own writer wrote, numbers and all", async () => {
    const table = [["Tag", "VLAN", "IP", "Port", "Note"], ["C-1-01", "20", "10.20.1.5", "01", 'A & B <8">']];
    expect(await readXlsxSheet(writeXlsxSheet({ sheetName: "Patching", rows: table }))).toEqual(table);
  });

  it("writes lengths as feet Excel can add up, part numbers as text, and bold group and total rows, and reads them back as written", async () => {
    const rows = [["Tag", "Part Number", "Length"], ["Floor 1", "", ""], ["C1", "24130091000", "85 ft"], ["C2", "0725936", "1,250 ft"], ["C3", "", "9.5 ft"], ["Total", "", ""]];
    const bytes = writeXlsxSheet({ sheetName: "Cable Schedule", rows, boldRows: [1, 5], textColumns: [1] });
    // Blank cells at a row's end read as nothing, as with any workbook.
    expect(await readXlsxSheet(bytes)).toEqual(rows.map((row) => row.slice(0, row.findLastIndex((cell) => cell !== "") + 1)));
    const { read } = await import("xlsx");
    const sheet = read(bytes, { type: "array", cellStyles: true }).Sheets["Cable Schedule"]!;
    expect(sheet.C3).toMatchObject({ t: "n", v: 85, w: "85 ft" });
    expect(sheet.C4).toMatchObject({ t: "n", v: 1250 });
    expect(sheet.C5).toMatchObject({ t: "n", v: 9.5, w: "9.5 ft" });
    expect(sheet.B3).toMatchObject({ t: "s", v: "24130091000" });
  });

  it("reads a workbook another tool wrote, and an old .xls", async () => {
    const sheet = utils.aoa_to_sheet([["Tag", "Switch Port"], ["C-1-01", 7]]);
    const book = utils.book_new();
    utils.book_append_sheet(book, sheet, "Sheet1");
    for (const bookType of ["xlsx", "xls", "ods"] as const) {
      const bytes = new Uint8Array(write(book, { type: "array", bookType }) as ArrayBuffer);
      expect(await readXlsxSheet(bytes)).toEqual([["Tag", "Switch Port"], ["C-1-01", "7"]]);
    }
  });

  it("reads a .csv saved from Excel as text, keeping a leading zero", async () => {
    const rows = await readXlsxSheet(strToU8("﻿Tag,Port,Location\r\nC-1-01,007,\"Lobby, north\"\r\n"));
    expect(rows).toEqual([["Tag", "Port", "Location"], ["C-1-01", "007", "Lobby, north"]]);
  });

  it("says in words when the file is not a workbook", async () => {
    await expect(readXlsxSheet(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0, 0]))).rejects.toThrow(/not a workbook Plot can read/);
  });

  it("imports a Patching workbook end to end", async () => {
    const xml = `<sheetData><row r="1">${istr("A1", "Tag")}${istr("B1", "IP")}</row><row r="2">${istr("A2", "c-2-01")}${istr("B2", "10.0.0.9")}</row></sheetData>`;
    const rows = await parsePatchingXlsx(workbookZip({ sheets: [{ name: "S", xml }] }));
    expect(rows[0]).toMatchObject({ ip: "10.0.0.9" });
  });
});
