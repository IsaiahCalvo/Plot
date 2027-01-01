// Bughunt 36: bughunt 35's left items 1 to 3, then a fresh workflow (docs/ui/build-v4/BUGHUNT-36.md).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { allSheets } from "../src/document/sheet.ts";
import { estimatesOver } from "../src/document/max-run.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { bomSchedule, boxesText } from "../src/document/set-schedules/bom.ts";
import { backboneFeet } from "../src/document/set-schedules/route-estimate.ts";
import type { SetScheduleHost } from "../src/document/set-schedules/table.ts";
import { closetsOf } from "../src/document/links/types.ts";
import { roundCableFeet, SLACK_FT } from "../src/document/pathways.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const host = (document: PlotDocument) => document as unknown as SetScheduleHost;

describe("bughunt 35's left list", () => {
  beforeAll(() => {
    sample();
  }, 180000);

  it("lands the west exit's reader on a panel in IDF 1, so no estimate is past its limit", () => {
    const document = sample();
    expect(estimatesOver(host(document))).toEqual([]);
    const reader = cableRunsOf(host(document)).find((row) => row.tag === "CR-D-01-02")!;
    expect(reader.pathway).toBe("Estimate: home run to IDF 1");
    expect(reader.feet).toBeLessThanOrEqual(250);
  });

  it("counts a backbone cable with no typed length at the leg Plot measures, with slack", () => {
    const document = sample();
    const cables = bomSchedule(host(document)).groups.find((group) => group.heading === "Cables")!;
    const a1 = cables.rows.find((row) => row.cells[0] === "A1")!;
    const [idf1, mdf] = ["IDF 1", "MDF"].map((name) => closetsOf(host(document)).find((closet) => closet.name === name)!);
    const leg = roundCableFeet(backboneFeet(host(document), idf1!, mdf!)! + SLACK_FT);
    const runs = cableRunsOf(host(document)).filter((row) => row.code === "A1");
    const feet = runs.reduce((sum, row) => sum + (row.feet ?? 0), 0) + leg;
    expect(a1.cells[6]).toBe(`${runs.length + 1} runs, ${feet.toLocaleString("en-US")} ft${boxesText({ runs: 1, feet, measured: 1 }, "CAT 6")} (1 on backbones)`);
  });

  it("picks the home run when Show me answers a To that names no closet", () => {
    const document = sample();
    const sheet = allSheets(document).find((item) => item.pathways?.some((run) => run.id === "path-wing"))!;
    const typo = applyAction({ document, action: { type: "editPathway", sheetId: sheet.id, pathwayId: "path-wing", patch: { toLabel: "IDF 2" } } as PlotAction });
    const html = renderPrintDialogHtml(printPromptFrom(typo));
    expect(html).toContain(`data-print-sheet="${sheet.id}" data-print-pick="pathway:path-wing">Show me</button>`);
  });
});

// Part 2: a two-building campus, with a closet moved to another floor.
const act = (document: PlotDocument, ...actions: unknown[]): PlotDocument => actions.reduce<PlotDocument>((doc, action) => applyAction({ document: doc, action: action as PlotAction }), document);

/** Main has floors 1 and 2 (B1, B2), the Gym floor 1 (B3); IDF 1 of Main is on floor 2 with its tag on B2. */
function campus(): PlotDocument {
  let doc = act(createProject({ name: "Oak Campus" }), { type: "createSheet", section: "B", buildingFloor: 1 }, { type: "createSheet", section: "B", buildingFloor: 2 }, { type: "createSheet", section: "B", buildingFloor: 1 });
  doc = act(doc, ...[["B1", "Main"], ["B2", "Main"], ["B3", "Gym"]].map(([sheetId, building]) => ({ type: "setSheetBuilding", sheetId, building })));
  return act(
    doc,
    { type: "addCloset", closet: { id: "mdf", name: "MDF", room: "101", buildingFloor: 1, building: "Main" } },
    { type: "addCloset", closet: { id: "idf-main", name: "IDF 1", room: "201", buildingFloor: 2, building: "Main" } },
    { type: "addCloset", closet: { id: "idf-gym", name: "IDF 1", room: "G10", buildingFloor: 1, building: "Gym" } },
    { type: "setMainCloset", closetId: "mdf" },
    { type: "placeClosetSpot", closetId: "mdf", sheetId: "B1" },
    { type: "placeClosetSpot", closetId: "idf-main", sheetId: "B2" },
    { type: "placeClosetSpot", closetId: "idf-gym", sheetId: "B3" },
  );
}
const away = (document: PlotDocument) => setWarnings(document).filter((item) => item.kind === "closetTagAway");

describe("a closet's tag on a plan of another floor or building", () => {
  it("says nothing while each tag is on its closet's own plan", () => {
    expect(away(campus())).toEqual([]);
  });

  it("warns when the closet moves down a floor and its tag stays on the upper plan", () => {
    const moved = act(campus(), { type: "editCloset", closetId: "idf-main", patch: { buildingFloor: 1, room: "105" } });
    expect(away(moved).map(setWarningText)).toEqual([
      "B02 shows the tag for IDF 1 (105), Main, which is on Floor 1, not Floor 2, so the plan prints the closet where it is not. Move the tag onto a Floor 1 plan, set IDF 1's floor to 2, or make it a riser tag where the cables leave the floor (closet card or closet spot --riser).",
    ]);
    // Show me opens B02 and picks the tag.
    const tag = moved.closets!.find((closet) => closet.id === "idf-main")!.spot!.shapeId;
    expect(renderPrintDialogHtml(printPromptFrom(moved))).toContain(`data-print-sheet="B2" data-print-pick="shape:${tag}">Show me</button>`);
    // Moving the tag onto B01 clears it.
    expect(away(act(moved, { type: "placeClosetSpot", closetId: "idf-main", sheetId: "B1" }))).toEqual([]);
  });

  it("warns when the Gym's closet tag goes on a plan of Main", () => {
    const wrong = act(campus(), { type: "placeClosetSpot", closetId: "idf-gym", sheetId: "B1" });
    expect(away(wrong).map(setWarningText)).toEqual([
      "B01 shows the tag for IDF 1 (G10), Gym, which is in Gym, not Main. Cables on B01 measure to that tag, so their lengths leave out the run between buildings. Move the tag onto a plan of Gym.",
    ]);
  });
});

describe("Mt Vernon gap 8: a riser tag on another floor of the closet's building", () => {
  it("reads RISER DOWN TO, raises no warning, keeps the closet's own tag, and refuses the closet's own floor", async () => {
    const { closetSpotsOf } = await import("../src/document/links/types.ts");
    let doc = act(campus(), { type: "placeClosetSpot", closetId: "mdf", sheetId: "B2", at: { xIn: 4, yIn: 4 }, riser: true });
    const mdf = doc.closets!.find((closet) => closet.id === "mdf")!;
    expect(closetSpotsOf(mdf).map((spot) => [spot.sheetId, spot.riser === true])).toEqual([["B1", false], ["B2", true]]);
    const tag = allSheets(doc).find((sheet) => sheet.id === "B2")!.shapes.find((shape) => shape.id === closetSpotsOf(mdf)[1]!.shapeId)!;
    expect(tag.geom.kind === "text" && tag.geom.text).toBe("RISER DOWN TO MDF (101)");
    expect(away(doc)).toEqual([]);
    // A rename follows; moving it again keeps it a riser tag.
    doc = act(doc, { type: "editCloset", closetId: "mdf", patch: { room: "102" } }, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B2", at: { xIn: 5, yIn: 4 } });
    const moved = closetSpotsOf(doc.closets!.find((closet) => closet.id === "mdf")!);
    const again = allSheets(doc).find((sheet) => sheet.id === "B2")!.shapes.find((shape) => shape.id === moved[1]!.shapeId)!;
    expect(moved[1]!.riser).toBe(true);
    expect(again.geom.kind === "text" && again.geom.text).toBe("RISER DOWN TO MDF (102)");
    expect(() => act(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B1", riser: true })).toThrow(/own floor/);
    expect(() => act(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B3", riser: true })).toThrow(/another building/);
  });
});
