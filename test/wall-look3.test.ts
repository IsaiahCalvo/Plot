import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { fitName, wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { currentRows, SAME_PART_ROW, table } from "../src/document/wall-fields/draw-tables.ts";
import { EXISTING_WALL_COLUMNS, wallPageGroups } from "../src/document/wall-fields/sheets.ts";
import { act, schoolJob } from "./wall-fields-job.ts";

/** Look pass 3 (2026-11-09), wall and panel layouts: what a customer sheet must not print, and walls that share a Sheet. */

const entry = (id: string, boxes = 1) => ({ id, gear: { wall: Array.from({ length: boxes }, () => ({})) } });
const ids = (pages: { id: string }[][]) => pages.map((page) => page.map((e) => e.id).join(" + "));
const texts = (doc: PlotDocument) => wallFieldSet(doc).columns.flatMap((c) => c.column.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : [])));

describe("existing walls share a Sheet", () => {
  it("puts three existing walls on one Sheet and starts the next with the fourth", () => {
    expect(EXISTING_WALL_COLUMNS).toBe(3);
    expect(ids(wallPageGroups([entry("a:existing", 9), entry("b:existing", 9), entry("c:existing", 9), entry("d:existing", 9)]))).toEqual(["a:existing + b:existing + c:existing", "d:existing"]);
  });

  it("keeps a drawn wall and an existing wall on their own Sheets", () => {
    expect(ids(wallPageGroups([entry("a:wall", 9), entry("b:existing"), entry("c:existing"), entry("d:wall", 9)]))).toEqual(["a:wall", "b:existing + c:existing", "d:wall"]);
  });
});

describe("an existing wall with nothing to list", () => {
  it("prints no page: a sheet with only the words is a blank customer sheet (Specialty Steel G01)", () => {
    let doc = applyAction({ document: createProject({ name: "Bare closet" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    doc = applyAction({ document: doc, action: { type: "addCloset", closet: { buildingFloor: 1 } } } as never);
    const closet = closetsOf(doc).find((one) => !one.implicit)!;
    expect(wallFieldSet(doc).columns.map((column) => column.title)).toEqual(["Wall Layout MDF"]);
    doc = act(doc, { type: "setClosetSetting", closetKey: closet.key, wall: "existing" });
    expect(wallFieldSet(doc).columns).toEqual([]);
    expect(doc.sections.find((section) => section.letter === "G")?.sheets ?? []).toEqual([]);
  });

  it("still lists the equipment when the closet has some", () => {
    const doc = act(schoolJob({ floor2Cameras: 3 }), { type: "setClosetSetting", closetKey: "IDF 2-05", wall: "existing" });
    expect(texts(doc)).toContain("Equipment to fit");
  });
});

describe("the Current table", () => {
  const box = (tag: string, partNumber: string, more: object) => ({ id: tag, tag, partNumber, label: partNumber, kind: "controller", ...more });
  const gearOf = (wall: object[]) => ({ wall, rack: undefined, closet: {} }) as never;

  it("gives many boxes of one part with the same draw one row, and keeps a few on a row each", () => {
    const many = Array.from({ length: SAME_PART_ROW }, (_, n) => box(`ACP-1-0${n + 1}`, "AC12", { power: "PoE" }));
    expect(currentRows(gearOf(many)).rows).toEqual([[`ACP-1-01 thru ACP-1-04, AC12 (${SAME_PART_ROW})`, "PoE"]]);
    expect(currentRows(gearOf(many.slice(0, 3))).rows).toHaveLength(3);
  });

  it("adds the currents of a grouped row", () => {
    const many = Array.from({ length: 5 }, (_, n) => box(`LPS-1-0${n + 1}`, "AL600", { amps: 3.5 }));
    expect(currentRows(gearOf(many))).toEqual({ rows: [["LPS-1-01 thru LPS-1-05, AL600 (5)", "17.50 A"]], total: 17.5 });
  });

  it("prints no total when no row carries a current: 0.00 A read as a measured zero", () => {
    const doc = act(schoolJob({ floor2Cameras: 3 }), { type: "setClosetSetting", closetKey: "IDF 2-05", wall: "existing" });
    const all = texts(doc);
    expect(all.some((word) => /^Total/.test(word))).toBe(true);
    expect(all).not.toContain("0.00 A");
  });
});

describe("look pass 5: walls", () => {
  it("an existing wall joins a Sheet of light one-column closets (Englewood G03)", () => {
    expect(ids(wallPageGroups([entry("a:existing"), entry("b:enclosure", 2), entry("c:existing")]))).toEqual(["a:existing + b:enclosure + c:existing"]);
  });
});

describe("look pass 8: the tables under an existing wall", () => {
  it("prints no empty place between commas for a part with no number yet (Hazlet G01, Calvary G02)", () => {
    const size = { w: 20, h: 24, d: 6 };
    expect(fitName({ tag: "ACP-1-02", partNumber: "", size } as never)).toBe(`ACP-1-02, 24"x20"x6" (HxWxD)`);
    expect(fitName({ tag: "ACP-1-02", partNumber: "AC42", size, byOthers: true } as never)).toBe(`ACP-1-02, AC42, 24"x20"x6" (HxWxD) (by others)`);
  });

  it("widens the second column for long words, so they stay in their cell (Manchester G02)", () => {
    const rules = (rows: [string, string][]) => [...new Set(table("Current", ["Equipment", "Max. Amps"], rows, null, 0, 0, 4).prims.flatMap((p) => (p.t === "line" && p.x1 === p.x2 ? [p.x1] : [])))].sort((a, b) => a - b);
    const short = rules([["ACP-1-01", "3.50 A"]]);
    const long = rules([["ACP-1-01", "120 VAC (not published)"]]);
    expect(long[1]!).toBeLessThan(short[1]!);
    const words = table("Current", ["Equipment", "Max. Amps"], [["ACP-1-01", "120 VAC (not published)"]], null, 0, 0, 4).prims.find((p) => p.t === "text" && p.s.startsWith("120 VAC"))!;
    expect(words.t === "text" && words.anchor).toBe("end");
  });
});
