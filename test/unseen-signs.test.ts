import { describe, expect, it } from "vitest";
import { parseDelimited } from "../src/document/delimited.ts";
import { pdfEscape } from "../src/document/pdf-write.ts";
import { onlyWhatShows } from "../src/document/unseen-signs.ts";
import { readXlsxSheet, writeXlsxSheet } from "../src/document/xlsx.ts";

/** Words pasted from Word or read from Excel carry signs nobody sees (KAL-1016, from Survey's KAL-1053). */
describe("signs nobody sees", () => {
  it("leave the words, and Word's own breaks become new lines", () => {
    expect(onlyWhatShows("\u200eCa\u00adme\u200bra\ufeff \u202aone\u202c\u2028two\vthree\r\nfour")).toBe("Camera one\ntwo\nthree\nfour");
    expect(onlyWhatShows("Plain\r\nwords – 12\u00a0V")).toBe("Plain\r\nwords – 12\u00a0V");
  });

  it("stay where Hebrew or Arabic needs them, and inside an emoji", () => {
    expect(onlyWhatShows("\u200fשלום\u200e C-1\u200b")).toBe("\u200fשלום\u200e C-1");
    // Thai has no spaces: the sign says where a line may break (as Survey's pastedText.js).
    expect(onlyWhatShows("กล้อง\u200bประตู")).toBe("กล้อง\u200bประตู");
    expect(onlyWhatShows("a\u0007b\u009bc\td")).toBe("abc\td");
    expect(onlyWhatShows("👩\u200d🔧\u200b")).toBe("👩\u200d🔧");
  });

  it("don't split or join a pasted table's rows", () => {
    expect(parseDelimited("C-1\u200b-01\tLobby\u2028East\r\nC-1-02\tHall\r\n")).toEqual([["C-1-01", "Lobby East"], ["C-1-02", "Hall"]]);
  });

  it("print nothing when an older job holds one", () => {
    expect(pdfEscape("Ca\u00admera")).toBe("Camera");
  });

  it("are gone from a Tag read out of Excel", async () => {
    const bytes = writeXlsxSheet({ sheetName: "Devices", rows: [["Tag", "Location"], ["C-1\u200b-01", "\u200eLobby"]] });
    expect(await readXlsxSheet(bytes)).toEqual([["Tag", "Location"], ["C-1-01", "Lobby"]]);
  });
});
