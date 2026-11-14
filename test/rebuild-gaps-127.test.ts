import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { lensChecks } from "../src/document/systems/lens-check.ts";
import { lensDevices } from "../src/document/systems/lens-roles.ts";
import { lensPlan } from "../src/document/systems/lens-power.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";

/** ClickUp rebuild job 127 (New Hanover LENS: Bradley Creek and Murrayville on their own Sheets). */

function twoSchools(perSchool: readonly [blockId: string, n: number][]): PlotDocument {
  let doc = newProjectDocument({ name: "Two Schools" });
  const first = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  doc = applyAction({ document: doc, action: { type: "duplicateSheet", sheetId: first, buildingFloor: 1, bringDevices: false } });
  const ids = doc.sections.find((s) => s.letter === "B")!.sheets.map((s) => s.id).slice(0, 2);
  ids.forEach((sheetId, i) => {
    doc = applyAction({ document: doc, action: { type: "setSheetOwnSite", sheetId, own: true } });
    doc = applyAction({ document: doc, action: { type: "editTitleBlockField", sheetId, edit: { field: "site", value: i ? "Murrayville ES" : "Bradley Creek ES" } } });
  });
  for (const sheetId of ids) {
    let x = 2;
    for (const [blockId, n] of perSchool) for (let k = 0; k < n; k += 1) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId, xIn: (x += 1), yIn: 5 } });
  }
  return doc;
}

describe("rebuild gaps 127", () => {
  const school: [string, number][] = [["block-lens-ip", 1], ["block-exp", 1], ["block-st-e", 13], ["block-bb", 1]];

  it("gap 1: head ends at two own-site schools need no TDR; gap 2: each school's own EXP serves, none added", () => {
    const doc = twoSchools(school);
    const list = lensDevices(doc);
    expect(new Set(list.map((x) => x.site)).size).toBe(2);
    const text = lensChecks(doc).map((f) => `${f.level}: ${f.text}`).join("\n");
    expect(text).not.toMatch(/TDR/);
    const plan = lensPlan(list);
    expect(plan.added).toEqual([]);
    // Every strobe lands on a supply at its own school.
    const siteOf = new Map(list.map((x) => [x.device.id, x.site]));
    for (const load of plan.loads) for (const s of load.strobes) expect(siteOf.get(s.id)).toBe(siteOf.get(load.supply.device.id));
    expect(text).toMatch(/warn: LENS-1-0\d carries 3\.3 A/);
  });

  it("gap 5: the ATS Devices row names the EverAlert integrator, not the LENS IP cabinet", () => {
    let doc = newProjectDocument({ name: "ATS" });
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId: "block-ats", xIn: 3, yIn: 5 } });
    const rows = setScheduleOf(doc as never, "bom").groups.flatMap((g) => g.rows.map((r) => r.cells as unknown as string[]));
    const ats = rows.find((r) => /ATS|EverAlert/.test(r[2] ?? ""));
    expect(ats, JSON.stringify(rows)).toBeDefined();
    expect(ats![4]).toBe("LENSEAIV3");
    expect(rows.some((r) => r[4] === "LENS IP")).toBe(false);
  });
});
