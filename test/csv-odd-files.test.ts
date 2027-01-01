// CSV and TSV files made in odd ways, read as Excel reads them (KAL-1016).
import { utils, write } from "xlsx";
import { expect, it } from "vitest";
import { inspectTabular, readTabularRows, readTabularSheets } from "../src/document/csv-import.ts";
import { parseDelimited } from "../src/document/delimited.ts";
import { tableFileRows } from "../src/sheet/table-import.ts";

const LIST = "Tag,Type,Location\nC-1,Camera,Lobby\nC-2,Camera,Hall\n";
const ROWS = [["Tag", "Type", "Location"], ["C-1", "Camera", "Lobby"], ["C-2", "Camera", "Hall"]];
const utf8 = (text: string) => new TextEncoder().encode(text);
const read = async (file: string | Uint8Array) => {
  const { headers, records } = inspectTabular(await readTabularRows("list.csv", typeof file === "string" ? utf8(file) : file));
  return [headers, ...records.map(({ cells }) => cells)];
};
const wide = (text: string, big: boolean) => new Uint8Array([...(big ? [0xfe, 0xff] : [0xff, 0xfe]), ...[...text].flatMap((letter) => {
  const code = letter.charCodeAt(0);
  return big ? [code >> 8, code & 255] : [code & 255, code >> 8];
})]);

it.each([
  ["a title over the headings", `Camera list,,\n,,\n${LIST}`],
  ["a title with no commas", `Camera list\n\n${LIST}`],
  ["a title over semicolons", `Camera list\n\n${LIST.replaceAll(",", ";")}`],
  ["a title over tabs", `Camera list\n${LIST.replaceAll(",", "\t")}`],
  ["upright bars", LIST.replaceAll(",", "|")],
  ["a bar named on the first line", `sep=|\r\n${LIST.replaceAll(",", "|")}`],
  ["old Mac line ends", LIST.replaceAll("\n", "\r")],
  ["two kinds of line end", "Tag,Type,Location\r\nC-1,Camera,Lobby\nC-2,Camera,Hall\r\n"],
  ["two-byte letters, low byte first", wide(LIST.replaceAll(",", "\t"), false)],
  ["two-byte letters, high byte first", wide(LIST.replaceAll(",", "\t"), true)],
  ["commas for 60,000 blank rows and 300 blank columns", `${LIST.split("\n").join(`${",".repeat(300)}\n`)}${",,\n".repeat(60_000)}`],
])("reads %s", async (_, file) => {
  expect(await read(file)).toEqual(ROWS);
});

it("reads quotes out of place as Excel does, and never runs the rows after into one cell", async () => {
  const odd = 'Tag,Type,Location\nC-1,Camera,"Main" lobby\nC-2,Camera,"8"" AFF" high\n';
  const rows = [ROWS[0], ["C-1", "Camera", "Main lobby"], ["C-2", "Camera", '8" AFF high']];
  expect(await read(odd)).toEqual(rows);
  expect(parseDelimited(odd, "csv")).toEqual(rows);
  expect(parseDelimited('C-1\t"Main\nC-2\tHall\n', "\t")).toEqual([["C-1", '"Main'], ["C-2", "Hall"]]);
  await expect(read('Tag,Location\nC-1,Hall\nC-2,"Main\nC-3,Gym\n')).rejects.toThrow("Check the quotes on record 3 and try again.");
});

it("shows a number kept as words the way Excel shows it", async () => {
  expect(await read('Tag,Location\n="0012","=""007"""\n')).toEqual([["Tag", "Location"], ["0012", "007"]]);
  // What a person pastes into the grid stays what they pasted.
  expect(parseDelimited('="0012"\tx\n', "\t")).toEqual([['="0012"', "x"]]);
});

it("splits on the mark that fits the lines, not on one in the words", async () => {
  expect(await read("Tag;Size, mm;Location, room, wing\nC-1;8,5;Lobby\n")).toEqual([["Tag", "Size, mm", "Location, room, wing"], ["C-1", "8,5", "Lobby"]]);
  expect(await read("Tag\nMain; gym\n")).toEqual([["Tag"], ["Main; gym"]]);
  expect(await read("Tag,Notes\nC-1,a;b;c\nC-2,d;e;f\n")).toEqual([["Tag", "Notes"], ["C-1", "a;b;c"], ["C-2", "d;e;f"]]);
});

it("skips a title in a table's own CSV too", async () => {
  expect(await tableFileRows("cameras.csv", utf8(`Camera list\n${LIST}`))).toEqual(ROWS);
});

it("names a row by the number Excel gives it, under a title", async () => {
  const rows = [["Camera list"], [], ...ROWS];
  expect(inspectTabular(await readTabularRows("a.csv", utf8(`Camera list\n\n${LIST}`))).records.map(({ row }) => row)).toEqual([4, 5]);
  const book = utils.book_new();
  utils.book_append_sheet(book, utils.aoa_to_sheet(rows), "Cameras");
  const bytes = new Uint8Array(write(book, { type: "array", bookType: "xlsx" }));
  expect((await readTabularSheets("a.xlsx", bytes)).sheets[0]!.data.records.map(({ row }) => row)).toEqual([4, 5]);
  expect(inspectTabular(await readTabularRows("a.xlsx", bytes)).records.map(({ row }) => row)).toEqual([4, 5]);
});
