import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
// One ACP, as these tests were written for (bughunt 36 hung a second in IDF 1).
import { onePanel } from "./sample-one-panel.ts";
import { coverFieldOf, isGeneratedPage, legendBlockOf, pageRecipe, pageSources, scheduleRowHits } from "../src/document/page-sources.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { legendRows } from "../src/document/front-data.ts";
import { renderRiserSheetSvg } from "../src/sheet/riser-sheet-view.ts";
import { renderDetailSheetSvg } from "../src/sheet/detail-sheet-view.ts";
import { renderSetScheduleSheetSvg } from "../src/sheet/set-schedule-sheet-view.ts";
import { renderFrontSheetSvg } from "../src/sheet/front-sheet-view.ts";
import { panelSheetColumn } from "../src/document/panel-sheets.ts";
import { typicalSheetOf } from "../src/document/detail-sheets.ts";

/** Slice 2 of docs/ui/ux-architecture/BUILD-PLAN.md: the "Made by Plot" card and one double-click rule. */

let school: PlotDocument | null = null;
// A short schedule of another Section would ride G01 with the short G schedules: these tests look at each on its own Sheet (I01, K01, N01).
const sample = (): PlotDocument =>
  (school ??= (["access", "av", "camera"] as const).reduce(
    (document, kind) => applyAction({ document, action: { type: "setScheduleAlone", kind, alone: true } }),
    onePanel(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"))),
  ));

// The Sample School takes seconds to build on a busy machine: build it once,
// up front, on the sample budget bughunt-11 uses, so no single test pays for it.
beforeAll(() => {
  sample();
}, 60_000);
const sheets = (doc: PlotDocument): Sheet[] => doc.sections.flatMap((section) => section.sheets);
const sheet = (doc: PlotDocument, id: string): Sheet => sheets(doc).find((one) => one.id === id)!;
const named = (doc: PlotDocument, name: string) => doc.devices.find((device) => device.name === name)!;
/** Every `attr="value"` in an SVG string. */
const values = (svg: string, attr: string): string[] => [...svg.matchAll(new RegExp(`${attr}="([^"]*)"`, "g"))].map((match) => match[1]!);

describe("the Made by Plot card", () => {
  it("shows on every Sheet of the Sample School, A01 to the last", () => {
    const doc = sample();
    const all = sheets(doc);
    expect(all.length).toBeGreaterThan(15);
    for (const one of all) {
      const page = pageSources(doc, one);
      expect(page.heading, one.id).toBe(one.kind === "plan" ? "Your Sheet" : "Made by Plot");
      expect(page.lead.length, one.id).toBeGreaterThan(10);
    }
  }, 60_000);

  it("knows which Sheets Plot draws: every one but the floor plans", () => {
    const doc = sample();
    const generated = sheets(doc).filter((one) => isGeneratedPage(doc, one)).map((one) => one.id);
    const his = sheets(doc).filter((one) => !isGeneratedPage(doc, one)).map((one) => one.id);
    expect(his).toEqual(["B1", "B2"]);
    expect(generated).toEqual(expect.arrayContaining(["A1", "A2", "A3", "C1", "G1", "G2", "H1", "I1", "L1", "N1", "O1", "T1"]));
  });

  it("a page Plot kept as a plain Sheet (slice 1) is his: Your Sheet, Duplicate back", () => {
    const doc = sample();
    const kept = { ...sheet(doc, "G3"), id: "G9", kind: "plan" as const, sheetTable: null };
    const withKept = { ...doc, sections: doc.sections.map((section) => (section.letter === "G" ? { ...section, sheets: [...section.sheets, kept] } : section)) };
    expect(isGeneratedPage(withKept, kept)).toBe(false);
    expect(pageSources(withKept, kept)).toMatchObject({ heading: "Your Sheet", generated: false, hint: "" });
  });

  it("names each page's recipe", () => {
    const doc = sample();
    const recipe = (id: string) => pageRecipe(doc, sheet(doc, id));
    expect([recipe("A1"), recipe("A2"), recipe("A3"), recipe("C1")]).toEqual(["cover", "legend", "drawingList", "riser"]);
    expect([recipe("G1"), recipe("G2"), recipe("G4"), recipe("H1"), recipe("L1"), recipe("B1")]).toEqual(["enclosureSchedule", "wallLayout", "schedule", "panelType", "details", "plan"]);
  });

  it("links each source to where it is changed", () => {
    const doc = sample();
    const riser = pageSources(doc, sheet(doc, "C1"));
    expect(riser.from.find((link) => link.label === "Closets")?.go).toEqual({ kind: "pane", pane: "closets" });
    const wall = pageSources(doc, sheet(doc, "G2"));
    expect(wall.from[0]?.go).toEqual({ kind: "closet", key: "closet-mdf" });
    const panel = pageSources(doc, sheet(doc, "H1"));
    expect(panel.from[0]?.go).toEqual({ kind: "device", id: named(doc, "ACP-1-01").id });
    const details = pageSources(doc, sheet(doc, "L1"));
    // Two door details to L01: a third would print their words under 5.04 pt (UI audit 21).
    expect(details.from).toHaveLength(2);
    expect(details.from.every((link) => /^A\d+$/.test(link.label))).toBe(true);
    expect(details.from.every((link) => link.go?.kind === "typical")).toBe(true);
    const access = pageSources(doc, sheet(doc, "I1"));
    expect(access.from.find((link) => link.go)?.go).toEqual({ kind: "schedule", schedule: "access" });
  });
});

describe("one double-click rule: every generated page draws its hits", () => {
  it("C01: each closet box opens its closet card", () => {
    const doc = sample();
    const svg = renderRiserSheetSvg({ document: doc, sheet: sheet(doc, "C1") });
    expect(values(svg, "data-open-closet")).toEqual(expect.arrayContaining(["closet-mdf", "closet-idf1"]));
  });

  it("H01: board A opens the panel's Device and each door row opens that door", () => {
    const doc = sample();
    const svg = renderDetailSheetSvg({ document: doc, sheet: sheet(doc, "H1") });
    const acp = named(doc, "ACP-1-01").id;
    expect(svg).toMatch(new RegExp(`data-open-device="${acp}" data-hit-kind="board"[^>]*><title>Board A on ACP-1-01`));
    const doors = values(svg.replaceAll(/data-hit-kind="board"/g, ""), "data-open-device").filter((id) => id !== acp);
    expect(doors).toContain(named(doc, "CR-1-02").id);
  });

  it("H01: the hits sit beside the drawing, never in what prints", () => {
    const doc = sample();
    const column = panelSheetColumn(doc, sheet(doc, "H1"), (id) => typicalSheetOf(doc, id))!;
    expect(column.drawing.hits?.length).toBeGreaterThan(1);
    expect(column.drawing.prims.some((prim) => "ref" in prim)).toBe(false);
  });

  it("L01: one hit per detail column, in the order the card lists them", () => {
    const doc = sample();
    const svg = renderDetailSheetSvg({ document: doc, sheet: sheet(doc, "L1") });
    const ids = values(svg, "data-open-typical");
    expect(ids).toHaveLength(2);
    expect(ids).toEqual(pageSources(doc, sheet(doc, "L1")).from.map((link) => (link.go?.kind === "typical" ? link.go.id : "")));
  });

  it("I01: each printed row opens the grid at that row, in print order", () => {
    const doc = sample();
    const page = sheet(doc, "I1");
    const hits = scheduleRowHits(doc, page);
    const rows = setScheduleOf(doc, "access").groups.flatMap((group) => group.rows);
    expect(hits.map((hit) => hit.deviceId)).toEqual(rows.map((row) => row.deviceIds[0]));
    expect(hits[1]!.y).toBeGreaterThan(hits[0]!.y);
    expect(hits[1]!.y).toBeCloseTo(hits[0]!.y + hits[0]!.h, 6);
    const svg = renderSetScheduleSheetSvg({ document: doc, sheet: page });
    // The whole table lies under its rows: its title and heads open the grid too.
    expect(values(svg, "data-open-row")[0]).toBe("#table");
    expect(values(svg, "data-open-row")[2]).toBe(named(doc, "CR-1-03").id);
    expect(values(svg, "data-row-schedule")[0]).toBe("access");
  });

  it("A01 and A02: cover lines open their fields, Legend names their rows", () => {
    const doc = sample();
    const cover = sheet(doc, "A1");
    expect(coverFieldOf(doc, cover, "Submittal Number: SUB-001")).toBe("front-submittalNumber");
    expect(coverFieldOf(doc, cover, cover.titleBlock.site)).toBe("tb:site");
    // The firm's lines, the date and the revision open where they are typed, on the title block.
    expect(coverFieldOf(doc, cover, "44 Commerce Way")).toBe("tb:companyAddress");
    expect(coverFieldOf(doc, cover, cover.titleBlock.companyPhone)).toBe("tb:companyPhone");
    expect(coverFieldOf(doc, cover, "Revision 0")).toBe("tb:revision-0-number");
    expect(coverFieldOf(doc, cover, "10/01/2026")).toBe("tb:revision-0-date");
    expect(coverFieldOf(doc, cover, "Words no field holds")).toBeNull();
    expect(values(renderFrontSheetSvg({ document: doc, sheet: cover }), "data-open-field")).toEqual(expect.arrayContaining(["tb:projectName", "front-submittalNumber", "front-jobNumber"]));
    const legend = renderFrontSheetSvg({ document: doc, sheet: sheet(doc, "A2") });
    const blocks = values(legend, "data-open-legend");
    expect(new Set(blocks).size).toBe(blocks.length);
    const first = legendRows(doc).find((row) => !row.hidden)!;
    expect(legendBlockOf(doc, first.name, new Set())).toBe(blocks[0]);
  });

  it("A02 and A03: every table answers, and a row opens its own thing", () => {
    const doc = sample();
    const legend = renderFrontSheetSvg({ document: doc, sheet: sheet(doc, "A2") });
    const fields = values(legend, "data-open-field");
    expect(fields).toEqual(expect.arrayContaining(["front-legend", "front-abbr", "front-cable", "front-abbr:ACP", `front-cable:${doc.cableTypes.find((type) => type.code === "E1")!.id}`]));
    expect(values(legend, "data-open-left")).toEqual(["typicals"]);
    // One hit per Typical row, over the one per detail the Legend already had none of.
    expect(values(legend, "data-open-typical")).toHaveLength(8);
    const list = renderFrontSheetSvg({ document: doc, sheet: sheet(doc, "A3") });
    const pages = values(list, "data-open-page");
    expect(pages.slice(0, 4)).toEqual(["A1", "A2", "A3", "B1"]);
    expect(new Set(pages).size).toBe(pages.length);
    expect(values(list, "data-open-left")).toEqual(["sheets"]);
    expect(values(list, "data-open-field")).toEqual(["tb:revision-0-description", "front-rfi"]);
  });

  it("every hit is a plain box: no stroke widens it over its neighbour", () => {
    const doc = sample();
    for (const id of ["C1", "G2", "H1", "I1", "L1", "A1"]) {
      const one = sheet(doc, id);
      const svg = [renderRiserSheetSvg, renderDetailSheetSvg, renderSetScheduleSheetSvg, renderFrontSheetSvg].map((render) => render({ document: doc, sheet: one })).join("");
      const hits = svg.match(/<rect class="(ds|rs)-hit"[^>]*>/g) ?? [];
      expect(hits.length, id).toBeGreaterThan(0);
      for (const hit of hits) expect(hit, id).toContain('stroke-width="0"');
    }
  });
});
