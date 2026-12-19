import { describe, expect, it } from "vitest";
import { detailPages, needsFullSheet } from "../src/document/detail-sheets.ts";
import { PATCHING_FILL_IN_NOTE, PATCHING_PRINT_COLUMNS, patchingFillInNote } from "../src/document/patching-print.ts";
import type { PatchingRowView } from "../src/document/patching.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

const library = builtinTypicalsLibrary();
const lib = (id: string) => library.typicals.find((t) => t.id === id)!;
const ids = (pages: readonly { id: string }[][]) => pages.map((page) => page.map((t) => t.id.replace("lib-", "")));

describe("detail Sheets (Nov 9 comparison, S4)", () => {
  it("never leave one detail alone on the last Sheet after a Sheet of three: four print two and two", () => {
    const clocks = ["z3", "z4", "z5", "z6"].map((code) => lib(`lib-clock-${code}`));
    // Three of these fit one Sheet, so the fourth used to print alone on a mostly empty one.
    expect(ids(detailPages(clocks.slice(0, 3), 3))).toEqual([["clock-z3", "clock-z4", "clock-z5"]]);
    expect(ids(detailPages(clocks, 3))).toEqual([["clock-z3", "clock-z4"], ["clock-z5", "clock-z6"]]);
  });

  it("leaves a detail that takes the whole Sheet by its width alone", () => {
    const wide = lib("lib-av-v17");
    expect(needsFullSheet(wide, 3)).toBe(true);
    const pages = ids(detailPages([lib("lib-clock-z3"), lib("lib-clock-z4"), lib("lib-clock-z5"), wide], 3));
    expect(pages).toEqual([["clock-z3", "clock-z4", "clock-z5"], ["av-v17"]]);
  });
});

describe("Patching Schedule fill-in line (Nov 9 comparison, S5)", () => {
  const columns = PATCHING_PRINT_COLUMNS.filter((column) => ["tag", "switch", "ip"].includes(column.key));
  const row = (tag: string, ip: string) => ({ tag, switch: "SW-1", ip }) as unknown as PatchingRowView;

  it("prints when a printed column is blank on every row", () => {
    expect(patchingFillInNote([row("C-1-01", ""), row("C-1-02", " ")], columns)).toBe(PATCHING_FILL_IN_NOTE);
  });

  it("stays off when every printed column has words, when the blank column is off the paper, and on an empty table", () => {
    expect(patchingFillInNote([row("C-1-01", ""), row("C-1-02", "10.0.0.5")], columns)).toBeNull();
    expect(patchingFillInNote([row("C-1-01", "")], columns.filter((column) => column.key !== "ip"))).toBeNull();
    expect(patchingFillInNote([], columns)).toBeNull();
  });
});
