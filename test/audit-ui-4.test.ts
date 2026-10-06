import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTENT_LEFT_PT, sheetIn, titleBaselineIn, TYPE, WALL } from "../src/document/paper-tokens.ts";
import { layoutSchedule, PAGE_PAD_IN, schedulePageItems } from "../src/document/set-schedules/layout.ts";
import { SCHEDULE_LEFT_IN11, SCHEDULE_TITLE_BASELINE_IN } from "../src/document/schedule-title.ts";
import { enclosureScheduleDrawing } from "../src/document/gear-model/enclosure-schedule.ts";
import { DETAIL_TITLE_PT, detailItems } from "../src/document/detail-layout.ts";
import { wallFieldItems } from "../src/document/wall-fields/layout.ts";
import { legendItems } from "../src/document/front-layout-legend.ts";
import { drawingListItems } from "../src/document/front-layout-list.ts";
import { FRONT_PAD_IN } from "../src/document/front-layout-kit.ts";
import { PANEL_TITLE_BASELINE_IN } from "../src/document/panel-layout/pages.ts";
import { PAGE_DRAWING_SCALE } from "../src/document/paper-tokens.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { fitColumnWidth, GRID_FIT_MAX_PX, GRID_FIT_MIN_PX } from "../src/sheet/grid-fit.ts";
import { blockLabel, tileWords } from "../src/sheet/stencil.ts";
import { newProjectDocument } from "../src/document/new-project.ts";

/** UI and print audit, round 4 (docs/ui/audit-ui/ROUND-4.md): one test per fix. */

/** A title's top, in 11x17 points under the frame's top: its baseline less its size. */
const topPt = (baselineIn: number, sizePt11: number) => baselineIn * 33 - sizePt11;

describe("one title band", () => {
  it("puts every page's first titles' tops 6 pt under the frame, Schneider's title y", () => {
    expect(titleBaselineIn(TYPE.tableGH)).toBeCloseTo(sheetIn(6 + 8.24), 9);
    expect(topPt(SCHEDULE_TITLE_BASELINE_IN, TYPE.tableGH)).toBeCloseTo(6, 6);
    expect(topPt(PANEL_TITLE_BASELINE_IN * PAGE_DRAWING_SCALE, TYPE.drawingTitle)).toBeCloseTo(6, 6);
  });

  it("sets a detail Sheet's first title line on the band, the second a line under it", () => {
    const typicals = builtinTypicalsLibrary().typicals;
    const byCode = (code: string) => typicals.find((t) => `${t.family}${t.number}` === code)!;
    const items = detailItems({ typicals: [byCode("A1"), byCode("A5"), byCode("A9")], cableTypes: [], columns: 3, w: 32.5, h: 22.9 });
    const ys = [...new Set(items.flatMap((item) => (item.kind === "text" && item.sizePt === DETAIL_TITLE_PT ? [item.y] : [])))].sort((a, b) => a - b);
    expect(ys[0]).toBeCloseTo(titleBaselineIn(TYPE.drawingTitle), 9);
    expect(ys[1]! - ys[0]!).toBeCloseTo((DETAIL_TITLE_PT / 72) * 1.3, 9);
  });

  it("sets wall layout titles on the band and leaves the drawing where it was", () => {
    const column = (id: string, title: string) => ({ id, title, column: { drawing: { width: 4, height: 8, prims: [] }, box: { x: 0, y: 0, w: 4, h: 8 }, hash: id } });
    const items = wallFieldItems([column("a", "Wall Layout MDF (120)"), column("b", "Rack Elevation MDF (120)")] as never, 32.5, 22.9);
    const titles = items.flatMap((item) => (item.kind === "text" ? [item] : []));
    expect(titles.map((t) => t.y)).toEqual([titleBaselineIn(WALL.title), titleBaselineIn(WALL.title)]);
    const drawing = items.find((item) => item.kind === "generated")!;
    // 0.35 in pad, one title line at 1.3 x its size, 0.25 in under it: the old drawing top.
    expect(drawing.y).toBeCloseTo(0.35 + ((WALL.title / (11 / 24)) / 72) * 1.3 + 0.25, 9);
  });

  it("sets the Legend headings and the Drawing List caption on the band", () => {
    const legend = legendItems({ cables: [], typicals: [], symbols: [], abbreviations: [], labeling: null } as never, 0, 32, 22);
    const heading = legend.find((item) => item.kind === "text" && item.text === "Symbols");
    expect(heading && heading.kind === "text" && heading.y + FRONT_PAD_IN).toBeCloseTo(titleBaselineIn(TYPE.legendHeading), 9);
    const list = { rows: [{ number: "A01", title: "Cover Page", marks: [true] }], issues: [{ number: "0", date: "10/01/2026", description: "Submittal" }], log: [] };
    const caption = drawingListItems(list as never, 0, 32, 22, 0, 1).find((item) => item.kind === "text" && item.text === "Drawing List");
    expect(caption && caption.kind === "text" && caption.y + FRONT_PAD_IN).toBeCloseTo(titleBaselineIn(TYPE.tableGH), 9);
  });
});

describe("one left edge for every schedule page", () => {
  it("starts the set schedules, the front Sheets, G01 and H01 13.2 pt in from the frame", () => {
    expect(CONTENT_LEFT_PT).toBe(13.2);
    expect(PAGE_PAD_IN).toBeCloseTo(0.4, 9);
    expect(FRONT_PAD_IN).toBeCloseTo(0.4, 9);
    expect(SCHEDULE_LEFT_IN11 * PAGE_DRAWING_SCALE).toBeCloseTo(0.4, 9);
    const g01 = enclosureScheduleDrawing([], 33, 21).prims.find((p) => p.t === "text" && p.s === "Enclosure Schedule");
    expect(g01 && g01.t === "text" && g01.x).toBeCloseTo(SCHEDULE_LEFT_IN11, 9);
    const table = { title: "Cable Schedule", columns: [{ header: "Cable Tag", weight: 1 }], groups: [{ heading: "", rows: [{ deviceIds: [], cells: ["C-01-01"] }] }] };
    const title = schedulePageItems(layoutSchedule(table as never, { w: 33, h: 21 }), 0).find((item) => item.kind === "text" && item.text === "Cable Schedule");
    expect(title && title.kind === "text" && title.x).toBeCloseTo(PAGE_PAD_IN, 9);
  });
});

describe("the grid fits its columns when a table opens", () => {
  const measure = (text: string) => text.length * 6;
  it("takes the longest value or the header, with room for the padding", () => {
    expect(fitColumnWidth(measure, "Part Number", ["Altronix AL600ULXE", "AL400"], false)).toBe(18 * 6 + 17);
    expect(fitColumnWidth(measure, "Typical Wiring Detail", ["H03"], false)).toBe(21 * 6 + 33);
  });
  it("leaves a pick cell's arrow room and keeps every column between its floor and cap", () => {
    expect(fitColumnWidth(measure, "Type", ["Card reader (CR)"], true)).toBe(16 * 6 + 35);
    expect(fitColumnWidth(measure, "#", ["1"], false)).toBe(GRID_FIT_MIN_PX);
    expect(fitColumnWidth(measure, "Notes", ["x".repeat(200)], false)).toBe(GRID_FIT_MAX_PX);
  });
});

describe("picks name a Block once and end in an ellipsis", () => {
  it("drops the code in brackets when the words are the code", () => {
    const doc = newProjectDocument({ name: "Picks" });
    const named = doc.stencil.blocks.find((block) => tileWords(doc, block).name === block.name);
    const coded = doc.stencil.blocks.find((block) => tileWords(doc, block).name !== block.name)!;
    expect(named).toBeDefined();
    expect(blockLabel(doc, named!)).toBe(named!.name);
    expect(blockLabel(doc, coded)).toBe(`${tileWords(doc, coded).name} (${coded.name})`);
  });
  it("ends a long pick in an ellipsis before its arrow", () => {
    const css = readFileSync("src/styles/panels.css", "utf8");
    const rule = css.slice(css.indexOf(".pp-select select,\n.p-select {"), css.indexOf("}", css.indexOf(".pp-select select,\n.p-select {")));
    expect(rule).toContain("text-overflow: ellipsis");
    expect(rule).toContain("white-space: nowrap");
  });
  it("cuts a long Legend row's name, never its count", () => {
    const css = readFileSync("src/styles/panels.css", "utf8");
    const name = css.slice(css.indexOf(".fp-row > span:first-child {"), css.indexOf("}", css.indexOf(".fp-row > span:first-child {")));
    expect(name).toContain("text-overflow: ellipsis");
    expect(name).toContain("min-width: 0");
    const count = css.slice(css.indexOf(".fp-row[data-front-legend] .fp-count {"), css.indexOf("}", css.indexOf(".fp-row[data-front-legend] .fp-count {")));
    expect(count).toContain("flex: none");
    // An abbreviation's meaning, in the same slot, still ends in an ellipsis.
    const meaning = css.slice(css.indexOf(".fp-row .fp-count {"), css.indexOf("}", css.indexOf(".fp-row .fp-count {")));
    expect(meaning).toContain("text-overflow: ellipsis");
  });
});
