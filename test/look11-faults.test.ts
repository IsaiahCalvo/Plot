import { describe, expect, it } from "vitest";
import { detailColumns, detailSheetScale, FLOOR_BODY_SCALE, SCHNEIDER_BODY_SCALE } from "../src/document/detail-layout.ts";
import { makeDetailSheet } from "../src/document/detail-sheets.ts";
import { reconcilePages } from "../src/document/recipes/reconcile.ts";
import { viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { BUILTIN_AV } from "../src/document/typicals-builtin-av.ts";
import { BUILTIN_INTRUSION } from "../src/document/typicals-builtin-intrusion.ts";
import { TEXT, textWidth } from "../src/document/typical-gen/geometry.ts";
import { printedPt, printedWeights, WALL_MAX_SCALE } from "../src/document/wall-fields/layout.ts";
import { withByOthers } from "../src/document/typical-gen/annotate.ts";

/**
 * Code faults from look pass 11 (print read of the 28 rebuilt jobs, 2026-11-10):
 * Davion S05's two door contact details at 4.55 pt down two thin strips, and
 * Watchung Hills' Drawing numbers skipping G03, G05, G07 once its bare closets
 * shared Sheets. St Leos' keys said "(by others) (by others)".
 */

const PT = 5.04 / SCHNEIDER_BODY_SCALE;

describe("a stacked row of details just over the 4.5 pt floor", () => {
  const pair = [6, 9].map((number) => BUILTIN_INTRUSION.find((typical) => typical.number === number)!);
  const view = viewportBoxInches(makeDetailSheet("L1", "", ""));

  it("cuts the tall double-door contact detail in two, so the Sheet prints over 4.8 pt across its width", () => {
    const columns = detailColumns({ typicals: pair, columns: 2, w: view.w, h: view.h });
    expect(columns.stacked).toBeUndefined();
    expect(columns.scale! * PT).toBeGreaterThan(4.8);
    expect(detailSheetScale(pair, 2, view.w, view.h)).toBeGreaterThan(FLOOR_BODY_SCALE * 1.05);
    // The tall detail's column is the wider one: its views stand beside its wiring.
    const widths = columns.edges.map(([x0, x1]) => x1 - x0);
    expect(widths[1]!).toBeGreaterThan(widths[0]! * 1.2);
  });
});

describe("a wall page whose closet now prints on its neighbour's Sheet", () => {
  const page = (id: string, key: string, typed: string): Sheet => {
    const sheet = makeDetailSheet(id, typed, "Job");
    return { ...sheet, generated: { recipe: "wallLayout", key, title: "Wall Layouts and Rack Elevations" } };
  };
  const section = { letter: "G", sheets: [page("G1", "wall:a", "Wall Layout, IDF 1"), page("G2", "wall:b", "Wall Layout, IDF 2"), page("G3", "wall:c", "Wall Layout, IDF 3")] };
  const wants = [
    { recipe: "wallLayout", key: "wall:a", title: "Wall Layouts and Rack Elevations 1 of 2" },
    { recipe: "wallLayout", key: "wall:c", title: "Wall Layouts and Rack Elevations 2 of 2" },
  ];
  const make = (want: { recipe: string; key: string; title: string }, id: string, existing: Sheet | undefined): Sheet => ({ ...existing!, id, generated: want });
  const owns = (sheet: Sheet): boolean => sheet.kind === "detail";

  it("leaves no blank draft for its typed title, and the numbers run on", () => {
    const sheets = reconcilePages(section, { wants, owns, make, ridesElsewhere: (sheet) => sheet.generated?.key === "wall:b" })!;
    expect(sheets.map((sheet) => `${sheet.id} ${sheet.generated?.key ?? "plain"}`)).toEqual(["G1 wall:a", "G2 wall:c"]);
  });

  it("still keeps the draft at its number when the closet itself is gone", () => {
    const sheets = reconcilePages(section, { wants, owns, make, ridesElsewhere: () => false })!;
    expect(sheets.map((sheet) => `${sheet.id} ${sheet.generated?.key ?? "plain"} ${sheet.inSet === false ? "draft" : "set"}`)).toEqual(["G1 wall:a set", "G2 plain draft", "G3 wall:c set"]);
  });
});

describe("a part named with \"(by others)\" and marked By others", () => {
  it("says it once in a detail's key", () => {
    expect(withByOthers("Junction Box (by others)", true)).toBe("Junction Box (by others)");
    expect(withByOthers("Junction Box (By Others) ", true)).toBe("Junction Box (By Others) ");
    expect(withByOthers("Junction Box", true)).toBe("Junction Box (by others)");
    expect(withByOthers("Junction Box", false)).toBe("Junction Box");
  });
});

describe("the paging library's detail titles", () => {
  it("names each detail apart: the two Bogen outdoor cabinets shared one title (Saddle River V8 and V9)", () => {
    const titles = BUILTIN_AV.map((typical) => typical.subtitle);
    expect(titles.filter((title) => title === "Outdoor Cabinet Speaker")).toEqual([]);
    expect(titles).toContain("Outdoor Cabinet Speaker, 6.5 in (Bogen A6T)");
    expect(titles).toContain("Outdoor Cabinet Speaker, 5.25 in (Bogen A2T)");
  });
});

describe("rack bar words brought up to the 4.5 pt floor", () => {
  const label = "PP-1, Patch Panel, 24P, CAT6 (by others)";
  const column = (size: number) => ({
    drawing: { prims: [
      { t: "text", x: 2, y: 1, s: label, size, anchor: "middle", tag: "itemLabel:pp" },
      { t: "text", x: 0, y: 1, s: "10", size: TEXT.body * 0.8, tag: "ru" },
    ] },
    box: { x: 0, y: 0, w: 4, h: 4 },
    hash: "h",
  }) as never;
  // A crowded Sheet: body words print 4.9 pt, so words shrunk to 0.8 of body would print 3.9 pt.
  const scale = WALL_MAX_SCALE * (4.9 / printedPt(TEXT.body, WALL_MAX_SCALE));

  it("says the tag alone where the grown words would run under the key bubble", () => {
    const shrunk = TEXT.body * 0.8;
    const out = printedWeights(column(shrunk), scale) as unknown as { drawing: { prims: { s: string; size: number }[] } };
    const bar = out.drawing.prims[0]!;
    expect(bar.s).toBe("PP-1 (by others)");
    expect(printedPt(bar.size, scale)).toBeCloseTo(4.5, 2);
    expect(textWidth(bar.s, bar.size)).toBeLessThanOrEqual(textWidth(label, shrunk) * 1.02);
  });

  it("leaves words that already print at the floor or over as they are", () => {
    const out = printedWeights(column(TEXT.body), scale) as unknown as { drawing: { prims: { s: string }[] } };
    expect(out.drawing.prims[0]!.s).toBe(label);
  });
});
