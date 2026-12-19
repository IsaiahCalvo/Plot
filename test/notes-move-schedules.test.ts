import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

/**
 * Gap S35 (Hillsdale): the plan's Notes settle into their corner each time
 * the plan Sheet opens, and that one-field move laid every schedule in the set
 * out again, twice (the step and its history copy): 290 ms on each return to
 * the plan. No schedule reads a Sheet's Notes, so a Notes move lays none out.
 */
const layouts = vi.hoisted(() => ({ count: 0 }));
vi.mock("../src/document/set-schedules/sheets.ts", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/document/set-schedules/sheets.ts")>();
  return { ...real, withSetScheduleSheets: (...args: Parameters<typeof real.withSetScheduleSheets>) => { layouts.count += 1; return real.withSetScheduleSheets(...args); } };
});

const { applyAction, parsePlot } = await import("../src/document/model.ts");

describe("a Notes move", () => {
  it("lays no schedule out, while a Device move does", () => {
    const base = parsePlot(readFileSync(new URL("../src/demo/demo-job.json", import.meta.url), "utf8"));
    const plan = base.sections.flatMap((section) => section.sheets).find((sheet) => sheet.kind === "plan")!;
    const start = applyAction({ document: base, action: { type: "addNotes", sheetId: plan.id } });
    layouts.count = 0;
    const moved = applyAction({ document: start, action: { type: "moveNotes", sheetId: plan.id, xIn: 1, yIn: 1, auto: true } });
    expect(moved).not.toBe(start);
    expect(layouts.count).toBe(0);
    const device = start.devices.find((one) => one.placement.kind !== "unplaced" && one.placement.sheetId === plan.id)!;
    applyAction({ document: start, action: { type: "moveDevices", sheetId: plan.id, deviceIds: [device.id], dxIn: 0.5, dyIn: 0 } });
    expect(layouts.count).toBeGreaterThan(0);
  });
});
