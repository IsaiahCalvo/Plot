import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { createHistory } from "../src/document/history.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { jobKey, sameJob } from "../src/document/job-key.ts";
import { commitGridEdits } from "../src/sheet/schedule-grid-commit.ts";
import type { GridEditAction } from "../src/sheet/schedule-grid-map.ts";

/**
 * Hand walk of Watchung's 498-row AV schedule, held to Excel (2026-11-10): a
 * fill down over 21 rows took 6 s and a paste 5.6 s, each cell laying every
 * schedule page out again; and each row picked on another Sheet worked all 13
 * schedules out again, 0.3 s a click, because letting go of the pick made new
 * Sections around the same Sheets.
 */

const plain = (doc: PlotDocument): unknown => JSON.parse(JSON.stringify({ ...doc, project: { ...doc.project, updatedAt: "" } }));

describe("many schedule cells in one go", () => {
  let doc: PlotDocument;
  beforeAll(() => {
    doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  }, 60000);

  it("leave the same job as the cells typed one by one", () => {
    const placed = doc.devices.filter((device) => device.placement.kind === "placed").slice(0, 12);
    const actions: GridEditAction[] = placed.map((device) => ({ type: "editScheduleField", deviceId: device.id, field: "location", value: "Stair 2" }));
    const now = new Date("2026-11-10T00:00:00.000Z");
    const atOnce = commitGridEdits({ document: doc, actions, history: createHistory(), now });
    let byOne = doc;
    for (const action of actions) byOne = applyAction({ document: byOne, action, now });
    expect(atOnce.devices.filter((device) => device.fields?.location === "Stair 2").length).toBeGreaterThanOrEqual(12);
    expect(plain(atOnce)).toEqual(plain(byOne));
  }, 120000);

  it("a pick let go leaves the job's Sections as they were", () => {
    const sheet = doc.sections.flatMap((section) => section.sheets).find((one) => one.kind === "plan")!;
    const after = applyAction({ document: doc, action: { type: "selectNote", sheetId: sheet.id, noteId: null } });
    expect(after.sections).toBe(doc.sections);
    expect(sameJob(jobKey(after), jobKey(doc))).toBe(true);
  });
});
