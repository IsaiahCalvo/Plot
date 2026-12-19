import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, applyActionsHoldingSchedules, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";

/**
 * Watchung (gap S29-12): a batch of adds laid every schedule and closet wall
 * out again after each Device. A batch now lays them out once, at the end,
 * and must leave the very job one action at a time would.
 */

const seed = (): PlotDocument => parsePlot(readFileSync(new URL("../src/demo/demo-job.json", import.meta.url), "utf8"));

/** Ids are new each run, so they are numbered by where they first appear. */
function same(document: PlotDocument): string {
  const ids = new Map<string, string>();
  return serializePlot({ ...document, project: { ...document.project, updatedAt: "" } }).replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, (id) => {
    if (!ids.has(id)) ids.set(id, `id-${ids.size}`);
    return ids.get(id)!;
  });
}

describe("a batch lays schedule and wall pages out once", () => {
  it("leaves the same job as the actions one at a time", () => {
    const start = seed();
    const plan = start.sections.flatMap((section) => section.sheets).find((sheet) => sheet.kind === "plan")!;
    const blocks = start.stencil.blocks.slice(0, 3);
    const actions: PlotAction[] = [];
    for (let i = 0; i < 9; i += 1) actions.push({ type: "dropDevice", sheetId: plan.id, blockId: blocks[i % blocks.length]!.id, xIn: 4 + i * 0.8, yIn: 6 + (i % 3) });
    const now = new Date("2026-11-03T12:00:00Z");
    const oneByOne = actions.reduce((document, action) => applyAction({ document, action, now }), start);
    const batch = applyActionsHoldingSchedules(start, (apply) => actions.reduce((document, action) => apply(document, action, now), start));
    expect(batch.devices.length).toBe(start.devices.length + 9);
    // The new Devices really move the generated pages (schedules, details, walls), so the check means something.
    const pages = (document: PlotDocument): number => document.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.generated).length;
    expect(pages(batch)).toBeGreaterThan(pages(start));
    expect(same(batch)).toBe(same(oneByOne));
  });

  it("gives one action's own result when the batch holds one action", () => {
    const start = seed();
    const plan = start.sections.flatMap((section) => section.sheets).find((sheet) => sheet.kind === "plan")!;
    const action: PlotAction = { type: "dropDevice", sheetId: plan.id, blockId: start.stencil.blocks[0]!.id, xIn: 5, yIn: 5 };
    const now = new Date("2026-11-03T12:00:00Z");
    expect(same(applyAction({ document: start, action, now }))).toBe(same(applyActionsHoldingSchedules(start, (apply) => apply(start, action, now))));
  });
});
