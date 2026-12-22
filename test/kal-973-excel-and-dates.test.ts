import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { readXlsxSheet, writeXlsxBook } from "../src/document/xlsx.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";

const { ok, fails } = useJob();
const rows = [["Tag", "Location"], ["C-1-01", "Lobby"]];

describe("KAL-973 Excel files and revision dates", () => {
  it("prints each tab on its side, one page across, with the header on every page", () => {
    const files = unzipSync(writeXlsxBook([{ sheetName: "Cameras", rows }, { sheetName: "Gym's doors", rows }]));
    const tab = strFromU8(files["xl/worksheets/sheet2.xml"]!);
    expect(tab).toContain('orientation="landscape" fitToWidth="1" fitToHeight="0"');
    expect(tab).toContain('<pageSetUpPr fitToPage="1"/>');
    // A wide table takes more pages across, so its words stay readable.
    const wide = [Array.from({ length: 35 }, (_, i) => `Column heading ${i}`)];
    expect(strFromU8(unzipSync(writeXlsxBook([{ sheetName: "Wide", rows: wide }]))["xl/worksheets/sheet1.xml"]!)).toContain('fitToWidth="4"');
    const book = strFromU8(files["xl/workbook.xml"]!);
    expect(book).toContain('localSheetId="0">\'Cameras\'!$1:$1<');
    expect(book).toMatch(/localSheetId="1">'Gym(''|&apos;&apos;)s doors'!\$1:\$1</);
  });

  it("reads its own file back", async () => {
    expect(await readXlsxSheet(writeXlsxBook([{ sheetName: "Cameras", rows }]))).toEqual(rows);
  });

  it("refuses a revision date that is not on the calendar, and keeps words", async () => {
    expect((await fails("front", "revision", JOB, "--description", "Issued for Submittal", "--date", "13/45/26")).error).toContain("is not a day on the calendar");
    await ok("front", "revision", JOB, "--description", "Issued for Submittal", "--date", "10/02/26");
    expect((await fails("front", "revision", JOB, "--edit", "0", "--date", "02/30/26")).error).toContain("is not a day on the calendar");
    await ok("front", "revision", JOB, "--edit", "0", "--date", "TBD");
  });
});
