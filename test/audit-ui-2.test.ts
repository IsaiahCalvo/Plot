import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { legendItems } from "../src/document/front-layout-legend.ts";
import { DETAIL_TITLE_PT, detailItems } from "../src/document/detail-layout.ts";
import { defaultCableTypes } from "../src/document/cable-types.ts";
import { titleBlockScaleLabel } from "../src/document/sheet.ts";
import { layoutSchedule, schedulePageItems } from "../src/document/set-schedules/layout.ts";
import { SCHEDULE_LEFT_IN11, SCHEDULE_TABLE_TOP_IN, SCHEDULE_TITLE_BASELINE_IN, SCHEDULE_TITLE_BASELINE_IN11, SCHEDULE_TITLE_PT, SCHEDULE_TITLE_PT11 } from "../src/document/schedule-title.ts";
import { enclosureScheduleDrawing } from "../src/document/gear-model/enclosure-schedule.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { panelPageDrawing, panelPages } from "../src/document/panel-layout/pages.ts";
import { isSitePlanSheet, keyPlanSheets } from "../src/document/plan-furniture.ts";
import { drawNotesFrame, notesNeedBacking } from "../src/document/print-notes.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { act } from "./wall-fields-job.ts";
import { withClosets, schoolJob as riserJob, riserSheets } from "./riser-helpers.ts";
import { riserItemsForSheet, riserLayout } from "../src/document/riser/riser-sheets.ts";
import { drawingListItems, revisionHeader } from "../src/document/front-layout-list.ts";
import type { Sheet } from "../src/document/sheet.ts";

/** UI and print audit, round 2 (docs/ui/audit-ui/ROUND-2.md): one test per fix. */

const library = builtinTypicalsLibrary();
const lib = (id: string) => library.typicals.find((t) => t.id === id)!;

describe("plan notes over an aerial photo", () => {
  const sheetWith = (kind: "image" | "pdf", notesY: number) =>
    ({
      id: "B2",
      layerStates: [],
      notes: { xIn: 20, yIn: notesY, widthIn: 8, heightIn: 1, layerId: "notes", notes: [{ id: "n1", text: "Home run each cable to its closet." }] },
      viewport: { underlay: { source: { kind }, placement: { xIn: 0, yIn: 1, widthIn: 30, heightIn: 20 } } },
    }) as unknown as Sheet;

  it("print on a white backing when the frame sits over a photo or a plan, and stay clear on clear paper", () => {
    const view = { x: 0.5, y: 0.4 };
    expect(notesNeedBacking(sheetWith("image", 0.66), view, true)).toBe(true);
    // Davion gap 9: a plan run edge to edge under the notes masks too.
    expect(notesNeedBacking(sheetWith("pdf", 0.66), view, true)).toBe(true);
    expect(notesNeedBacking(sheetWith("image", 0.66), view, false)).toBe(false);
    expect(notesNeedBacking(sheetWith("image", 30), view, true)).toBe(false);
  });

  it("paint the white box before the words", () => {
    const ops = (backing: boolean) => {
      const page = new PdfPageBuilder();
      drawNotesFrame(page, sheetWith("image", 0.66), backing);
      return page.build().operators as string;
    };
    const backed = ops(true);
    expect(backed).toMatch(/1 1 1 rg/);
    expect(backed.indexOf("1 1 1 rg")).toBeLessThan(backed.indexOf("BT"));
    expect(ops(false)).not.toMatch(/1 1 1 rg/);
  });
});

describe("the key plan", () => {
  it("leaves a site plan out: it is not half of the first floor", () => {
    let doc = act(newProjectDocument({ name: "Key" }), { type: "createSheet", section: "B", name: "Site Plan", buildingFloor: 1 });
    const [floor, site] = doc.sections.find((s) => s.letter === "B")!.sheets;
    expect(isSitePlanSheet(site!)).toBe(true);
    expect(isSitePlanSheet(floor!)).toBe(false);
    expect(keyPlanSheets(doc, floor!)).toEqual([]);
    expect(keyPlanSheets(doc, site!)).toEqual([]);
    // Two real halves of floor 1 still pair, and the site plan stays off their key plan.
    doc = act(doc, { type: "createSheet", section: "B", name: "First Floor East", buildingFloor: 1 });
    const sheets = doc.sections.find((s) => s.letter === "B")!.sheets;
    expect(keyPlanSheets(doc, sheets[0]!).map((s) => s.id)).toEqual([sheets[0]!.id, sheets[2]!.id]);
  });
});

describe("schedule titles", () => {
  it("print at one size and one baseline on every schedule Sheet", () => {
    const table = { title: "Camera Schedule", columns: Array.from({ length: 20 }, (_, i) => ({ header: `H${i}`, weight: 1 })), groups: [] };
    const layout = layoutSchedule(table as never, { w: 33, h: 21 });
    const title = schedulePageItems(layout, 0).find((item) => item.kind === "text" && item.text === "Camera Schedule");
    expect(title && title.kind === "text" && [title.sizePt, title.y]).toEqual([SCHEDULE_TITLE_PT, SCHEDULE_TITLE_BASELINE_IN]);
    expect(layout.top).toBe(SCHEDULE_TABLE_TOP_IN);
    const g01 = enclosureScheduleDrawing([], 33, 21).prims.find((p) => p.t === "text" && p.s === "Enclosure Schedule");
    // G01 is laid out in 11x17 inches and points and placed scaled up (2026-10-04).
    expect(g01 && g01.t === "text" && [g01.size, g01.y]).toEqual([SCHEDULE_TITLE_PT11, SCHEDULE_TITLE_BASELINE_IN11]);
  });
});

describe("Section H titles", () => {
  const job = () => {
    let doc = act(newProjectDocument({ name: "Doors" }), { type: "copyLibraryTypical", typical: lib("lib-door-a1"), cableTypes: library.cableTypes, id: "t-a1" });
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    for (const [blockId, x] of [["block-cr", 4], ["block-cr", 6], ["block-acp", 8]] as const) doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn: x, yIn: 4 });
    doc = act(doc, { type: "setDeviceTypical", deviceIds: doc.devices.filter((d) => d.blockId === "block-cr").map((d) => d.id), value: { kind: "ref", typicalId: "t-a1" } });
    return panelJob(doc as never);
  };

  it("H01 prints no centered page title; its tables carry theirs at the schedule size, top left", () => {
    const panels = job();
    const page = panelPages(panels, () => "L01", 21.4).find((p) => p.kind === "schedule")!;
    const words = panelPageDrawing(panels, page, 32.6, 21.4, () => "L01").prims.flatMap((p) => (p.t === "text" ? [p] : []));
    expect(words.some((p) => p.anchor === "middle" && p.size === 9.96)).toBe(false);
    const first = words.find((p) => p.s === "Access Control System Board Schedule")!;
    // The one left edge every schedule page shares (UI audit 4): 13.2 pt in, not 18.
    expect([first.size, first.x, first.y]).toEqual([SCHEDULE_TITLE_PT11, SCHEDULE_LEFT_IN11, SCHEDULE_TITLE_BASELINE_IN11]);
  });

  it("H02 centers its drawing title over the panel views, not the whole Sheet", () => {
    const panels = job();
    const page = panelPages(panels, () => "L01", 21.4).find((p) => p.kind === "type")!;
    // A panel page is laid out in 11x17 inches: 14.8 x 10.4 in of drawing area.
    const title = panelPageDrawing(panels, page, 14.8, 10.4, () => "L01").prims.find((p) => p.t === "text" && p.size === 9.96 && p.s.startsWith("Panel Type"));
    expect(title && title.t === "text" && title.x).toBeLessThan(14.8 / 2 - 0.5);
  });
});

describe("the riser", () => {
  const job = () =>
    withClosets(riserJob(1, { cameras: 6, doors: 5 }), [
      { id: "mdf", name: "MDF", floor: 1, room: "120" },
      { id: "idf", name: "IDF 1", floor: 1, room: "110" },
    ]);

  it("stacks floors from the top and runs one floor line the full width, with one name", () => {
    const doc = job();
    const items = riserItemsForSheet(doc as never, riserSheets(doc)[0]!);
    const floorLines = items.flatMap((item) => (item.kind === "line" && Math.abs(item.y1 - item.y2) < 1e-9 && item.x2 - item.x1 > 20 ? [item] : []));
    expect(floorLines).toHaveLength(1);
    expect(floorLines[0]!.x1).toBeLessThan(1);
    expect(items.filter((item) => item.kind === "text" && item.text === "1st Floor")).toHaveLength(1);
    // The band starts at the frame's top and runs to the Sheet's foot, as every SE-011 riser Sheet's floors do (Nov 9: a floor line in the upper half left the rest blank).
    expect(floorLines[0]!.y1).toBeGreaterThan(20);
  });

  it("gives the right-side words at least the room the left side gets", () => {
    const page = riserLayout(job() as never).pages.find((p) => p.kind === "building")!;
    if (page.kind !== "building") throw new Error("no building page");
    const withRight = page.columns.filter((_, i) => page.bands.some((band) => (band.cols[i]?.right.length ?? 0) > 0));
    expect(withRight.length).toBeGreaterThan(0);
    for (const geom of withRight) expect(geom.end - geom.labelLeft).toBeGreaterThanOrEqual(geom.labelRight - geom.x0);
  });
});

describe("the Drawing List's revision columns", () => {
  const list = (numbers: string[]) => ({
    issues: numbers.map((number) => ({ number, date: "10/01/26", description: "Submittal", basis: "", by: "EDC" })),
    rows: [{ number: "A01", title: "Cover Page", marks: numbers.map(() => true) }],
  });
  const headers = (numbers: string[]) =>
    drawingListItems(list(numbers) as never, 0, 32, 22).flatMap((item) => (item.kind === "text" && item.bold && /^\d+$/.test(item.text) ? [item.text] : []));

  it("print 0 to 4 always, the ones not issued blank, as SE-011 A04", () => {
    expect(headers([])).toEqual(["0", "1", "2", "3", "4"]);
    expect(headers(["0"])).toEqual(["0", "1", "2", "3", "4"]);
    expect(headers(["0", "1", "2", "3", "4", "5"])).toEqual(["0", "1", "2", "3", "4", "5"]);
    expect(revisionHeader(list(["A"]) as never, 1)).toBe("");
  });
});

describe("the Legend's Part No. column", () => {
  it("prints a part with its plenum note in two lines, not word by word", () => {
    const cable = defaultCableTypes().find((type) => type.code === "L")!;
    const items = legendItems({ cables: [cable], typicals: [], symbols: [], abbreviations: [], labeling: null } as never, 0, 32, 22);
    const words = items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toContain("CAROL 4ERS1S");
    expect(words).toContain("(plenum: 4EPL1S)");
  });
});

describe("Drawing Scale on a system diagram", () => {
  it("prints None off Section B, and NTS only on an unscaled floor plan", () => {
    const doc = act(newProjectDocument({ name: "Diagram" }), { type: "createSheet", section: "C", name: "System Diagram" });
    const sheets = doc.sections.flatMap((s) => s.sheets);
    expect(titleBlockScaleLabel(sheets.find((s) => s.name === "System Diagram")!)).toBe("None");
    expect(titleBlockScaleLabel(sheets.find((s) => /^B\d+$/.test(s.id))!)).toBe("NTS");
  });
});

describe("detail titles on one Sheet", () => {
  it("all break after the colon once one does", () => {
    const byCode = (code: string) => library.typicals.find((t) => `${t.family}${t.number}` === code)!;
    const items = detailItems({ typicals: [byCode("A1"), byCode("A5"), byCode("A9")], cableTypes: [], columns: 3, w: 32.5, h: 22.9 });
    const titles = items.flatMap((item) => (item.kind === "text" && item.sizePt === DETAIL_TITLE_PT ? [item.text] : []));
    expect(titles.filter((title) => /^Door Type A\d+ Layout and Wiring:$/.test(title))).toHaveLength(3);
  });
});

describe("the desk", () => {
  const css = (file: string) => readFileSync(file, "utf8");

  it("cuts every Typical's name at one edge (round 3: the facts moved under the name)", () => {
    const typicals = css("src/styles/typicals.css");
    expect(typicals).toMatch(/\.ty-list \{[^}]*grid-template-columns: auto minmax\(0, 1fr\);/);
    expect(typicals).toMatch(/\.ty-list \.ty-row \{[^}]*grid-template-columns: subgrid/);
  });

  it("shows no Floor field on a page Plot draws, where a floor means nothing", () => {
    // The page's rows moved to page-rail.ts with the right-rail redesign.
    expect(css("src/shell/page-rail.ts")).toContain('const floor = isGeneratedPage(document, sheet) ? "" : row("Floor",');
  });

  it("draws 16 px glyphs in the panels' 28 px icon buttons, not 14", () => {
    for (const file of ["src/sheet/sheets-panel.ts", "src/sheet/closets-pane.ts", "src/sheet/typical-editor.ts", "src/sheet/terminal-editor-left.ts", "src/shell/selection-panel.ts"]) {
      const lines = css(file).split("\n").filter((line) => /is-icon/.test(line));
      expect(lines.some((line) => /icon\("[a-z-]+", 14\)/.test(line)), file).toBe(false);
    }
  });
});
