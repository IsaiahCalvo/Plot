import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { holdsDevices, notAFloorPlanMessage } from "../src/document/sheet.ts";

/**
 * Bughunt 9, left item 1 (docs/ui/build-v4/BUGHUNT-9.md): Devices go only on a floor plan. `plot device add`
 * (one, many --at, --from), the desk's drop, paste and place, and Move to Sheet refuse the cover, the legend,
 * a riser or system diagram, a schedule and a detail Sheet, naming the job's floor plans.
 */

const JOB = "Drop Test";
const FILE = "Drop Test/Drop Test.plt";
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  expect(reply.ok).toBe(false);
  return reply.ok ? "" : reply.error;
}
const doc = (): PlotDocument => readPlot(path.join(root, FILE)).document;

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh9-left-"));
  // A01 cover, A02 legend, A03 drawing list, B01; then B02 and a paging diagram (C01, kind "plan").
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor", "--floor", "2");
  await ok("sheet", "diagram", JOB, "--system", "paging");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("plot device add refuses a Sheet that is not a floor plan", () => {
  it("refuses the cover and names the floor plans", async () => {
    expect(await fails("device", "add", JOB, "--block", "C", "--sheet", "A01", "--at", "6,3")).toContain("A01 is not a floor plan. Place Devices on B01 or B02.");
    expect(doc().devices).toHaveLength(0);
  });

  it("refuses the legend and the paging diagram, though that diagram is a plan-kind Sheet", async () => {
    expect(await fails("device", "add", JOB, "--block", "C", "--sheet", "A02", "--at", "6,3")).toContain("A02 is not a floor plan.");
    expect(await fails("device", "add", JOB, "--block", "C", "--sheet", "C01", "--at", "6,3", "--at", "8,3")).toContain("C01 is not a floor plan. Place Devices on B01 or B02.");
    expect(doc().devices).toHaveLength(0);
  });

  it("refuses a --from row on the cover, names the row, and writes nothing", async () => {
    const json = path.join(root, "rows.json");
    writeFileSync(json, JSON.stringify([{ block: "C", sheet: "B01", at: "6,3" }, { block: "C", sheet: "A01", at: "7,3" }]));
    expect(await fails("device", "add", JOB, "--from", json)).toMatch(/^Row 2 of .*rows\.json: .*A01 is not a floor plan\. Place Devices on B01 or B02\./);
    expect(doc().devices).toHaveLength(0);
  });

  it("still places on a floor plan and onto the Schedule with no Sheet", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "6,3", "--at", "8,3");
    await ok("device", "add", JOB, "--block", "C", "--floor", "1");
    expect(doc().devices).toHaveLength(3);
  });

  it("refuses Move to Sheet onto the paging diagram with the same words", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    expect(await fails("device", "move", JOB, "C-1-01", "--sheet", "C01")).toContain("C01 is not a floor plan. Move Devices to B01 or B02.");
  });
});

describe("the desk's paths that put a Device on a Sheet", () => {
  it("refuses a pasted Device on the cover but pastes a Shape there", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    const document = doc();
    const device = document.devices[0]!;
    const clip = { shapes: [], devices: [device], pathways: [] } as never;
    expect(() => applyAction({ document, action: { type: "editVerb", sheetId: "A1", edit: { verb: "paste", clip, dxIn: 1, dyIn: 1 } } })).toThrow(/A01 is not a floor plan\. Paste Devices on B01 or B02\./);
    const shape = applyAction({ document, action: { type: "drawLine", sheetId: "A1", a: { xIn: 1, yIn: 1 }, b: { xIn: 3, yIn: 1 } } as never });
    const line = shape.sections[0]!.sheets[0]!.shapes!.at(-1)!;
    const pasted = applyAction({ document: shape, action: { type: "editVerb", sheetId: "A1", edit: { verb: "paste", clip: { shapes: [line], devices: [], pathways: [] } as never, dxIn: 1, dyIn: 1 } } });
    expect(pasted.sections[0]!.sheets[0]!.shapes!.length).toBe(shape.sections[0]!.sheets[0]!.shapes!.length + 1);
  });

  it("refuses placing a Schedule-only Device on the legend", async () => {
    await ok("device", "add", JOB, "--block", "C", "--floor", "1");
    const document = doc();
    expect(() => applyAction({ document, action: { type: "placeUnplacedDevice", sheetId: "A2", deviceId: document.devices[0]!.id, xIn: 4, yIn: 4 } })).toThrow(/A02 is not a floor plan/);
  });

  it("says to add a floor plan when the job has none", () => {
    const sheets = [{ id: "A1", kind: "cover" }, { id: "C1", kind: "plan" }] as never[];
    expect(notAFloorPlanMessage({ sections: [{ sheets }] }, { id: "A1" }, "Place")).toBe("A01 is not a floor plan. This job has no floor plan yet, so add one first.");
    expect(holdsDevices({ id: "B12", kind: "plan" })).toBe(true);
    expect(holdsDevices({ id: "C1", kind: "plan" })).toBe(false);
  });
});
