import { describe, expect, it } from "vitest";
import { parseScheduleXlsx } from "../src/document/schedule.ts";
import { readXlsxSheet, writeXlsxSheet } from "../src/document/xlsx.ts";

/** Issue 783: a Camera sheet with a title over a "Block Name" header said "Plot can't find a Tag column". */
function gcSheet(tagHeading: string): Uint8Array {
  return writeXlsxSheet({
    sheetName: "Cameras",
    rows: [["North Wing camera schedule"], ["Issued for bid, Dec 2026"], [tagHeading, "Location", "Foreman"], ["C-1-01", "Lobby", "Sam"], ["C-1-02", "Hall", ""]],
  });
}

describe("reading a schedule under a title (783)", () => {
  it("finds a Block Name header on the third row", async () => {
    const rows = await readXlsxSheet(gcSheet("Block Name"));
    expect(rows[0]).toEqual(["Block Name", "Location", "Foreman"]);
    const parsed = await parseScheduleXlsx(gcSheet("Block Name"));
    expect(parsed.map((row) => row.tag)).toEqual(["C-1-01", "C-1-02"]);
  });

  it("reads an old Device Name header the same way", async () => {
    expect((await readXlsxSheet(gcSheet("Device Name")))[0]?.[0]).toBe("Device Name");
    expect((await parseScheduleXlsx(gcSheet("Device Name"))).map((row) => row.tag)).toEqual(["C-1-01", "C-1-02"]);
  });

  it("still finds a plain Tag header", async () => {
    expect((await parseScheduleXlsx(gcSheet("Tag"))).map((row) => row.tag)).toEqual(["C-1-01", "C-1-02"]);
  });
});
