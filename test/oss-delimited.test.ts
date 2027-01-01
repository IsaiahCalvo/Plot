import { describe, expect, it } from "vitest";
import { parseDelimited, toTsv } from "../src/document/delimited.ts";
import { tableFileRows } from "../src/sheet/table-import.ts";
import { splitClipboardBlock } from "../src/sheet/schedule-grid-map.ts";
import { parsePatchingTsv } from "../src/document/patching.ts";
import { parseScheduleTsv } from "../src/document/schedule.ts";

/**
 * The edge cases Papa Parse brought when it replaced the two hand-written
 * splitters: Excel's quoting, which the old line-by-line reader broke.
 */
describe("tab and comma text (Papa Parse)", () => {
  it("keeps a cell Excel quoted for its line break as one cell on one row", () => {
    expect(parseDelimited('C-1-01\t"Lobby\nnorth wall"\tx\nC-1-02\tOffice\ty\n')).toEqual([
      ["C-1-01", "Lobby\nnorth wall", "x"],
      ["C-1-02", "Office", "y"],
    ]);
  });

  it("reads an inch mark in the middle of a cell as a character, not a quote", () => {
    expect(parseDelimited('C-1-01\tMount at 8" AFF\tVLAN 20\n')).toEqual([["C-1-01", 'Mount at 8" AFF', "VLAN 20"]]);
  });

  it("reads doubled quotes inside a quoted cell as one quote", () => {
    expect(parseDelimited('"12"" dome"\tA\n')).toEqual([['12" dome', "A"]]);
  });

  it("drops a byte-order mark and Windows line ends", () => {
    expect(parseDelimited("﻿Tag\tType\r\nC-1-01\tCamera\r\n")).toEqual([
      ["Tag", "Type"],
      ["C-1-01", "Camera"],
    ]);
  });

  it("keeps a blank row in the middle, drops only the trailing line end", () => {
    expect(parseDelimited("a\n\nb\n")).toEqual([["a"], [""], ["b"]]);
  });

  it("reads commas when no line has a tab, with quoted commas kept", () => {
    expect(parseDelimited('Tag,Location\nC-1-01,"Lobby, north"\n')).toEqual([
      ["Tag", "Location"],
      ["C-1-01", "Lobby, north"],
    ]);
  });

  it("never splits the grid's paste on a comma", () => {
    expect(splitClipboardBlock("Lobby, north\tA\r\n")).toEqual([["Lobby, north", "A"]]);
    expect(splitClipboardBlock("")).toEqual([[""]]);
  });

  it("writes what it reads back, cell for cell", () => {
    const rows = [["Tag", "Note"], ["C-1-01", 'two\nlines, 8" and\ta tab'], ["C-1-02", ""]];
    expect(parseDelimited(toTsv(rows))).toEqual(rows);
    expect(toTsv([["a", "b"]], "\r\n")).toBe("a\tb\r\n");
  });

  it("imports a pasted Patching block with a multi-line Description as one row", () => {
    const rows = parsePatchingTsv('Tag\tDescription\tIP\nC-2-01\t"Lobby dome\nceiling"\t10.0.0.5\n');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tag: "C-2-01", description: "Lobby dome\nceiling", ip: "10.0.0.5" });
  });

  it("imports a schedule row whose Location has an inch mark", () => {
    const rows = parseScheduleTsv('Tag\tLocation\nC-2-01\tHall 8" soffit\n');
    expect(rows[0]).toMatchObject({ tag: "C-2-01" });
    expect(JSON.stringify(rows[0])).toContain('Hall 8\\" soffit');
  });

  it("reads the semicolons Excel writes where 8,5 is a number, and leaves a stray one in words", () => {
    expect(parseDelimited("Tag;Height;Note\r\nC-1;8,5;\"a; b\"\r\nC-2;;x\r\n")).toEqual([["Tag", "Height", "Note"], ["C-1", "8,5", "a; b"], ["C-2", "", "x"]]);
    expect(parseDelimited("sep=;\r\nTag;Note\r\nC-1;Hall, north\r\n")).toEqual([["Tag", "Note"], ["C-1", "Hall, north"]]);
    expect(parseDelimited("Tag,Note\nC-1,a; b\n")).toEqual([["Tag", "Note"], ["C-1", "a; b"]]);
    expect(parseDelimited("Note\nMain; gym\n")).toEqual([["Note"], ["Main; gym"]]);
  });

  it("keeps a tab inside a cell of a .csv file", () => {
    expect(parseDelimited('Tag,Note\nC-1,"Hall\tnorth"\n', "csv")).toEqual([["Tag", "Note"], ["C-1", "Hall\tnorth"]]);
    expect(parseDelimited('Tag;Note\nC-1;"Hall\tnorth"\n', "csv")).toEqual([["Tag", "Note"], ["C-1", "Hall\tnorth"]]);
  });

  it("reads a table saved by Excel on Windows in its own letters", async () => {
    const bytes = Uint8Array.from("Tag,Location\nC-1,Caf\u00e9\n", (ch) => ch.charCodeAt(0));
    expect(await tableFileRows("table.csv", bytes)).toEqual([["Tag", "Location"], ["C-1", "Caf\u00e9"]]);
  });
});
