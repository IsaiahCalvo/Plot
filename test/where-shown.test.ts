import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
// One ACP, as these tests were written for (bughunt 36 hung a second in IDF 1).
import { onePanel } from "./sample-one-panel.ts";
import { deviceIdOfRef, outlineSelectors, refOfDevice, rowWords, whereShown, whereShownAll } from "../src/document/where-shown.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { deviceTypical } from "../src/document/view-cone-resolve.ts";
import { renderRiserSheetSvg } from "../src/sheet/riser-sheet-view.ts";
import { renderDetailSheetSvg } from "../src/sheet/detail-sheet-view.ts";
import { renderSetScheduleSheetSvg } from "../src/sheet/set-schedule-sheet-view.ts";
import { panelSheetColumn } from "../src/document/panel-sheets.ts";
import { typicalSheetOf } from "../src/document/detail-sheets.ts";

/** Slice 3 of docs/ui/ux-architecture/BUILD-PLAN.md: Show on… links and one selection. */

let school: PlotDocument | null = null;
// A short schedule of another Section would ride G01 with the short G schedules: these tests look at each on its own Sheet (I01, K01, N01).
const sample = (): PlotDocument =>
  (school ??= (["access", "av", "camera"] as const).reduce(
    (document, kind) => applyAction({ document, action: { type: "setScheduleAlone", kind, alone: true } }),
    onePanel(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"))),
  ));
const sheet = (doc: PlotDocument, id: string): Sheet => doc.sections.flatMap((section) => section.sheets).find((one) => one.id === id)!;
const named = (doc: PlotDocument, name: string) => doc.devices.find((device) => device.name === name)!;
/** The elements of an SVG string whose attribute is a word list holding this word. */
const wordIn = (svg: string, attr: string, word: string): string[] => [...svg.matchAll(new RegExp(`<[^>]*${attr}="([^"]*)"[^>]*>`, "g"))].filter((match) => match[1]!.split(" ").includes(word)).map((match) => match[0]);
/** Render any page Plot draws, as the desk does. */
const render = (doc: PlotDocument, id: string): string => [renderRiserSheetSvg, renderDetailSheetSvg, renderSetScheduleSheetSvg].map((one) => one({ document: doc, sheet: sheet(doc, id) })).join("");

// Building the Sample School takes a few seconds; once, before the first test.
beforeAll(() => {
  sample();
}, 60000);

describe("whereShown", () => {
  it("lists every page and table that shows CR-1-01, in the set's order", () => {
    const doc = sample();
    const cr = named(doc, "CR-1-01");
    const places = whereShown(doc, refOfDevice(cr.id));
    expect(places.map((place) => [place.kind, place.number])).toEqual([
      ["plan", "B01"],
      ["riser", "C01"],
      ["wall", "G02"],
      ["schedule", "G04"],
      ["panel", "H01"],
      ["schedule", "I01"],
      ["detail", "L01"],
      ["table", ""],
    ]);
    const by = (number: string) => places.find((place) => place.number === number)!;
    expect(by("C01").words).toBe("MDF (120), Card Readers");
    expect(by("G02").words).toBe("ACP-1-01 and LPS-1-01");
    expect(by("H01").words).toBe("Board C, Reader 2");
    expect(by("I01")).toMatchObject({ title: "Access Control Point Schedule", words: "row 6", table: "access" });
    expect(by("G04")).toMatchObject({ title: "Cable Schedule", table: "cable" });
    // The main entry is a plain A1 door since 2026-11-03 (card reader, door contact, lock, no REX).
    expect(by("L01").words).toMatch(/^A1, /);
    expect(places.at(-1)).toMatchObject({ kind: "table", title: "Door Schedule", table: "door", sheetId: null });
  });

  it("knows a panel by its boards, a camera by its schedule and detail", () => {
    const doc = sample();
    const acp = whereShown(doc, refOfDevice(named(doc, "ACP-1-01").id));
    expect(acp.find((place) => place.kind === "panel")?.words).toBe("ACP-1-01, boards A, B, C");
    expect(acp.find((place) => place.kind === "wall")?.words).toContain("ACP-1-01");
    const camera = whereShown(doc, refOfDevice(named(doc, "C-1-05").id)).map((place) => `${place.kind} ${place.number}`);
    expect(camera).toEqual(expect.arrayContaining(["plan B01", "riser C01", "wall G02", "schedule N01", "detail O02"]));
    // The bill of materials counts by type, so it is never a place.
    expect(camera).not.toContain("schedule G05");
  });

  it("answers nothing for a Ref it does not know", () => {
    const doc = sample();
    expect(whereShown(doc, "device:nope")).toEqual([]);
    expect(whereShown(doc, "closet:closet-mdf")).toEqual([]);
    expect(deviceIdOfRef("device:abc")).toBe("abc");
    expect(deviceIdOfRef("typical:abc")).toBeNull();
  });

  it("merges several picks into one link per page", () => {
    const doc = sample();
    const ids = ["CR-1-01", "CR-1-02"].map((name) => refOfDevice(named(doc, name).id));
    const places = whereShownAll(doc, ids);
    const riser = places.filter((place) => place.kind === "riser");
    expect(riser).toHaveLength(1);
    expect(riser[0]).toMatchObject({ words: "2 of them" });
    expect(riser[0]!.deviceIds).toHaveLength(2);
    expect(places.find((place) => place.kind === "plan")?.words).toBe("");
  });

  it("says rows the way a person reads them", () => {
    expect(rowWords([6])).toBe("row 6");
    expect(rowWords([27, 24, 25, 26])).toBe("rows 24 to 27");
    expect(rowWords([3, 9])).toBe("rows 3 and 9");
    expect(rowWords([1, 4, 9])).toBe("3 rows");
  });
});

describe("one selection: each page outlines the pick and picks the same Device", () => {
  it("every page the card links to draws a spot the outline finds", () => {
    const doc = sample();
    const cr = named(doc, "CR-1-01");
    const selectors = outlineSelectors(doc, [cr.id]);
    for (const place of whereShown(doc, refOfDevice(cr.id)).filter((one) => one.sheetId && one.kind !== "plan")) {
      const svg = render(doc, place.sheetId!);
      // A selector is [attr~="value"] or [attr="value"]; the page must hold one match.
      const found = selectors.some((selector) => {
        const [, attr, op, value] = /^\[([\w-]+)(~?)="(.*)"\]$/.exec(selector)!;
        return op ? wordIn(svg, attr!, value!).length > 0 : svg.includes(`${attr}="${value}"`);
      });
      expect(found, `${place.number} outlines CR-1-01`).toBe(true);
    }
  });

  it("the riser group, the G02 box, the H01 row and the I01 row each pick CR-1-01's own Devices", () => {
    const doc = sample();
    const cr = named(doc, "CR-1-01");
    const acp = named(doc, "ACP-1-01");
    // Riser: the group a click picks holds CR-1-01, and C01 draws it.
    const group = buildRiserModel(doc).groups.find((one) => one.deviceIds.includes(cr.id))!;
    expect(render(doc, "C1")).toContain(`data-riser-group="${group.key}"`);
    // G02: the ACP box picks ACP-1-01 and shows CR-1-01 landing on it; the lock power box shows it too.
    const g02 = render(doc, "G2");
    const boxes = wordIn(g02, "data-shows", cr.id).filter((el) => el.includes("data-wall-box"));
    expect(boxes.map((el) => /data-wall-box="([^"]*)"/.exec(el)![1])).toEqual(["closet-mdf/acp:ACP-1-01", "closet-mdf/acp:LPS-1-01"]);
    expect(boxes[0]).toContain(`data-pick-device="${acp.id}"`);
    // H01: board C and CR-1-01's Termination row; the row opens and picks CR-1-01.
    const h02 = wordIn(render(doc, "H1"), "data-shows", cr.id);
    expect(h02.map((el) => /data-hit-kind="(\w+)"/.exec(el)![1])).toEqual(["board", "door"]);
    expect(h02[1]).toContain(`data-open-device="${cr.id}"`);
    // I01: its row picks CR-1-01.
    const i01 = wordIn(render(doc, "I1"), "data-shows", cr.id);
    expect(i01).toHaveLength(1);
    expect(i01[0]).toContain(`data-open-row="${cr.id}"`);
    // L01: the A2 column, by its Typical.
    expect(selectorsOf(doc, cr.id)).toContain(`[data-open-typical="${deviceTypical(doc, cr)!.id}"]`);
  });

  it("the hits never reach the paper: the panel drawing prints the same", () => {
    const doc = sample();
    const column = panelSheetColumn(doc, sheet(doc, "H1"), (id) => typicalSheetOf(doc, id))!;
    expect(JSON.stringify(column.drawing.prims)).not.toContain(`"shows":`);
    expect(column.drawing.hits?.some((hit) => hit.shows?.length)).toBe(true);
  });
});

const selectorsOf = (doc: PlotDocument, id: string): string[] => outlineSelectors(doc, [id]);
