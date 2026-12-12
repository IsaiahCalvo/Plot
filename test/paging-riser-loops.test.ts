import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { closetBoxSize } from "../src/document/riser/riser-bands.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { withClosets } from "./riser-helpers.ts";

/** Nov 9 ClickUp audit: paging risers drew home-run bundles (Saddle River, Kent, Specialty Steel) and amps outside narrow closets (Watchung). */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const set = (doc: PlotDocument, tag: string, field: string, value: string): PlotDocument =>
  act(doc, { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: field as never, value } as PlotAction);

/** One floor, the MDF with AMP-1-01 feeding zone 1 (three speakers) and zone 2 (two horns' worth of speakers). */
function school(): PlotDocument {
  let doc = newProjectDocument({ name: "Loop School" });
  doc = withClosets(doc, [{ id: "mdf", name: "MDF", floor: 1 }]);
  const plan = doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.kind === "plan" && s.buildingFloor === 1)!.id;
  doc = act(doc, { type: "dropDevice", sheetId: plan, blockId: "block-amp", xIn: 20, yIn: 2 });
  for (let n = 0; n < 5; n += 1) doc = act(doc, { type: "dropDevice", sheetId: plan, blockId: "block-spk", xIn: 2 + n, yIn: 14 });
  doc = set(doc, "AMP-1-01", "zone", "1, 2");
  const speakers = doc.devices.filter((d) => d.name.startsWith("SPK")).map((d) => d.name);
  speakers.forEach((tag, i) => (doc = set(doc, tag, "zone", i < 3 ? "1 Halls" : "2 Gym")));
  return doc;
}

describe("the riser draws a 70 V zone as one looped line", () => {
  const model = buildRiserModel(school());
  const paging = model.groups.filter((g) => g.system === "paging");

  it("gives each zone its own branch, with its amplifier channel and speaker count", () => {
    expect(paging.map((g) => g.head)).toEqual([
      expect.stringMatching(/^To Zone 1 Halls, AMP-1-01 Ch 1 \(3 Speakers/),
      expect.stringMatching(/^To Zone 2 Gym, AMP-1-01 Ch 2 \(2 Speakers/),
    ]);
    for (const g of paging) expect(g.codeText).toMatch(/\(Loop\)$/);
  });

  it("counts one line home per zone, not one per speaker", () => {
    for (const g of paging) expect(g.cableText).toMatch(/^\(1\) U1/);
    const mdf = model.closets.find((c) => c.closet.name === "MDF")!;
    expect(mdf.direct?.find((d) => d.code.includes("U1"))?.code).toBe("(2) U1");
  });
});

describe("the Bill of Materials counts speaker cable by zone line", () => {
  it("counts two runs for two zones, looped through the five speakers, where it read five runs", () => {
    const row = bomSchedule(school() as never).groups.find((g) => g.heading === "Cables")!.rows.find((r) => r.cells[0] === "U1")!;
    expect(row.cells[5]).toBe("2");
    expect(row.cells[6]).toMatch(/^2 runs looped through 5 speakers/);
  });
});

describe("a closet too narrow for its head-end column keeps the gear inside its box", () => {
  const model = buildRiserModel(school());
  const mdf = model.closets.find((c) => c.closet.name === "MDF")!;
  const withHead = { ...mdf, headEnd: [{ id: "x", name: "AMP-1-09", codes: "A1,U1", system: "amp" as const }] };

  it("stands the gear beside the stack when there is room", () => {
    expect(closetBoxSize(withHead, 1).headsBelow).toBeUndefined();
  });

  it("drops it under the switch, no wider than the column allows, when there is not", () => {
    const wide = closetBoxSize(withHead, 0.17);
    const narrow = closetBoxSize(withHead, 0.17, 40);
    expect(narrow.headsBelow).toBe(true);
    expect(narrow.w).toBeLessThan(wide.w);
    expect(narrow.h).toBeGreaterThan(wide.h);
  });
});

describe("the wall layout counts a looped line as one run (Fort Lee G01, look pass 11)", () => {
  it("brings two U1 into the closet for two zones, and lands them as two runs on the amplifier", async () => {
    const { wallFieldPlan } = await import("../src/document/wall-fields/columns.ts");
    const { terminationRows } = await import("../src/document/wall-fields/draw-tables.ts");
    const gear = wallFieldPlan(school() as never).gear.find((g) => g.closet.name === "MDF")!;
    expect(gear.runs.find((run) => run.code === "U1")?.count).toBe(2);
    const row = terminationRows(gear.wall).find(([words]) => /SPK-1-01/.test(words))!;
    // Every speaker on the lines is named; the count is the cables that land.
    expect(row[0]).toMatch(/SPK-1-01 thru SPK-1-05/);
    expect(row[1]).toBe("2");
  });
});

describe("a zone's longest run adds up as its Cable Schedule rows do", () => {
  it("is the first run home plus each loop leg after it", async () => {
    const { cableRunsOf } = await import("../src/document/set-schedules/cable.ts");
    const { zoneSchedule } = await import("../src/document/set-schedules/paging.ts");
    const doc = school();
    const runs = cableRunsOf(doc as never).filter((run) => /^U1/.test(run.code) && /^SPK/.test(run.tag ?? ""));
    const zone = zoneSchedule(doc as never);
    const longest = zone.columns.findIndex((column) => column.header === "Longest Run (ft)");
    const feet = zone.groups[0]!.rows.map((row) => row.cells[longest]);
    // No scale on this plan: no row has a length, so the zone prints none either.
    if (runs.some((run) => run.feet === undefined || run.feet === null)) expect(feet.every((cell) => cell === "")).toBe(true);
    else expect(Number(feet[0]) + Number(feet[1])).toBe(runs.reduce((sum, run) => sum + run.feet!, 0));
  });
});
