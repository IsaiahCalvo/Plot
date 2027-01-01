import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { applyAction } from "../src/document/model.ts";
import { findSheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

// Moving a line on a plan laid every schedule in the set out again (80 ms of a
// 250 ms Move step). A line, cloud or picture feeds no schedule, so the layout
// is skipped; a Device or a Text box (a closet's tag) still counts.
const layouts = vi.hoisted(() => ({ count: 0 }));
vi.mock("../src/document/set-schedules/sheets.ts", async (load) => {
  const real = await load<typeof import("../src/document/set-schedules/sheets.ts")>();
  return { ...real, withSetScheduleSheets: (...args: Parameters<typeof real.withSetScheduleSheets>) => (layouts.count++, real.withSetScheduleSheets(...args)) };
});

const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
const drawn = applyAction({ document: school, action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } } });
const line = findSheet(drawn, "B1")!.shapes.at(-1)!;
const layoutsFor = (step: () => unknown): number => {
  layouts.count = 0;
  step();
  return layouts.count;
};

describe("a drawing-only edit skips the schedule layout", () => {
  it("skips it when a line moves", () => {
    expect(layoutsFor(() => applyAction({ document: drawn, action: { type: "moveShapes", sheetId: "B1", shapeIds: [line.id], dxIn: 1, dyIn: 0.5 } }))).toBe(0);
  });

  it("still runs it when a Device moves", () => {
    const device = drawn.devices.find((one) => one.placement.kind === "placed" && one.placement.sheetId === "B1")!;
    expect(layoutsFor(() => applyAction({ document: drawn, action: { type: "moveDevices", sheetId: "B1", deviceIds: [device.id], dxIn: 1, dyIn: 0 } }))).toBeGreaterThan(0);
  });

  it("still runs it when a Text box moves", () => {
    const texted = applyAction({ document: drawn, action: { type: "drawText", sheetId: "B1", origin: { xIn: 3, yIn: 3 }, text: "MDF" } });
    const text = findSheet(texted, "B1")!.shapes.at(-1)!;
    expect(text.geom.kind).toBe("text");
    expect(layoutsFor(() => applyAction({ document: texted, action: { type: "moveShapes", sheetId: "B1", shapeIds: [text.id], dxIn: 1, dyIn: 0 } }))).toBeGreaterThan(0);
  });
});

describe("the Move command on a line", () => {
  it("skips the schedule layout too", () => {
    const edit = { verb: "move", items: [{ kind: "shape", id: line.id }], dxIn: 1, dyIn: 0.5 } as const;
    expect(layoutsFor(() => applyAction({ document: drawn, action: { type: "editVerb", sheetId: "B1", edit } }))).toBe(0);
  });
});
