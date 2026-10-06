import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { isLocked } from "../src/document/recipes/page-state.ts";
import { outOfDatePages, pageOutOfDate } from "../src/document/recipes/out-of-date.ts";
import { riserChanges } from "../src/document/recipes/compare.ts";
import { madeContentOps, type PrintDocument } from "../src/document/print.ts";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";

/** Slice 13 of docs/ui/ux-architecture/BUILD-PLAN.md: Lock, Update, Compare, Detach (page-states.md). */

let school: PlotDocument;
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const sheet = (doc: PlotDocument, id: string): Sheet => doc.sections.flatMap((s) => s.sheets).find((one) => one.id === id)!;
const camera = (doc: PlotDocument) => doc.devices.find((device) => /camera|vk-cd|cd\d/i.test(device.blockId) && device.placement.kind !== "unplaced")!;

/** A new camera on the plan where the first camera is, a little to the side. */
function addCamera(doc: PlotDocument): PlotDocument {
  const first = camera(doc);
  const at = first.placement as { sheetId: string; xIn: number; yIn: number };
  return act(doc, { type: "dropDevice", sheetId: at.sheetId, blockId: first.blockId, xIn: at.xIn + 1.5, yIn: at.yIn + 0.5 });
}

let locked: PlotDocument;
let changed: PlotDocument;

beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  locked = act(school, { type: "lockPages", sheetIds: ["C1"], revision: "1" });
  changed = addCamera(locked);
}, 120_000);

describe("Lock", () => {
  it("locks C01 to the job as it stood, and keeps one copy", () => {
    const c1 = sheet(locked, "C1");
    expect(isLocked(c1)).toBe(true);
    expect(c1.generated?.lock?.revision).toBe("1");
    expect(Object.keys(locked.lockedSources ?? {})).toHaveLength(1);
    expect(pageOutOfDate(locked, c1)).toBe(false);
  });

  it("keeps its drawing when a camera is added, and says it is out of date", () => {
    expect(changed.devices.length).toBe(locked.devices.length + 1);
    const before = riserItemsForSheet(locked, sheet(locked, "C1"));
    const after = riserItemsForSheet(changed, sheet(changed, "C1"));
    expect(after).toEqual(before);
    expect(isLocked(sheet(changed, "C1"))).toBe(true);
    expect(pageOutOfDate(changed, sheet(changed, "C1"))).toBe(true);
    expect(outOfDatePages(changed).map((one) => one.id)).toEqual(["C1"]);
    // The PDF prints what was locked.
    const ops = (doc: PlotDocument) => madeContentOps(doc as unknown as PrintDocument, sheet(doc, "C1"));
    expect(ops(changed)).toBe(ops(locked));
  });

  it("Compare clouds the group that changed", () => {
    const changes = riserChanges(changed, sheet(changed, "C1"));
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.some((change) => change.kind === "new" && change.item.startsWith("group:"))).toBe(true);
    for (const change of changes) expect(change.w).toBeGreaterThan(0);
  });

  it("Update takes Plot's drawing now and drops the copy", () => {
    const updated = act(changed, { type: "updatePages", sheetIds: ["C1"] });
    const c1 = sheet(updated, "C1");
    expect(isLocked(c1)).toBe(false);
    expect(updated.lockedSources).toBeUndefined();
    expect(riserItemsForSheet(updated, c1)).not.toEqual(riserItemsForSheet(changed, sheet(changed, "C1")));
    expect(riserChanges(updated, c1)).toEqual([]);
  });

  it("survives save and reopen", () => {
    const text = serializePlot(changed);
    const back = parsePlot(text);
    const c1 = sheet(back, "C1");
    expect(isLocked(c1)).toBe(true);
    expect(riserItemsForSheet(back, c1)).toEqual(riserItemsForSheet(changed, sheet(changed, "C1")));
    expect(pageOutOfDate(back, c1)).toBe(true);
    // The copy leaves the plan images out, so a lock stays small.
    expect(text.length - serializePlot(school).length).toBeLessThan(serializePlot(school).length);
  }, 60_000);

  it("refuses a page you draw", () => {
    expect(() => act(school, { type: "lockPages", sheetIds: ["B1"] })).toThrow(/your own Sheet/);
  });
});

describe("Detach", () => {
  it("turns C01 into plain Shapes he can move, and the riser does not come back beside it", () => {
    const detached = act(changed, { type: "detachPage", sheetId: "C1" });
    const c1 = sheet(detached, "C1");
    expect(c1.generated).toBeUndefined();
    expect(c1.kind).toBe("plan");
    expect(c1.detachedFrom?.recipe).toBe("riser");
    expect(c1.shapes.length).toBe(riserItemsForSheet(changed, sheet(changed, "C1")).length);
    expect(c1.shapes.some((shape) => shape.geom.kind === "text")).toBe(true);
    const riserPages = detached.sections.find((s) => s.letter === "C")!.sheets.filter((one) => one.kind === "riser");
    expect(riserPages.map((one) => one.generated?.key)).not.toContain("riser:1");
    expect(detached.lockedSources).toBeUndefined();
    // He can move a Shape like any other.
    const shape = c1.shapes[0]!;
    const moved = act(detached, { type: "moveShapes", sheetId: "C1", shapeIds: [shape.id], dxIn: 1, dyIn: 0 } as PlotAction);
    expect(sheet(moved, "C1").shapes[0]).not.toEqual(shape);
    // And it stays detached after another step and a reopen.
    const again = parsePlot(serializePlot(addCamera(moved)));
    expect(sheet(again, "C1").detachedFrom?.key).toBe("riser:1");
    expect(again.sections.find((s) => s.letter === "C")!.sheets.filter((one) => one.generated?.key === "riser:1")).toEqual([]);
  }, 60_000);
});

describe("plot page lock|update|compare|detach", () => {
  it("locks, lists, compares, updates and detaches from the CLI", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-page-state-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: school, path: path.join(root, "School", "School.plt") });
      const run = async (...argv: string[]) => {
        const reply = await runCommand(root, ["page", ...argv]);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as Record<string, unknown>;
      };
      await run("lock", "School", "C01", "--revision", "1");
      const listed = (await run("list", "School")).pages as { sheet: string; state?: string; outOfDate?: boolean; lockedFor?: string }[];
      expect(listed.find((page) => page.sheet === "C01")).toMatchObject({ state: "locked", outOfDate: false, lockedFor: "1" });
      expect(listed.find((page) => page.sheet === "B01")?.state).toBeUndefined();
      expect((await run("compare", "School", "C01")).changes).toEqual([]);
      await expect(run("lock", "School", "B01")).rejects.toThrow(/page you draw/);
      await expect(run("compare", "School", "G02")).rejects.toThrow(/not locked/);
      await run("update", "School", "C01");
      expect(((await run("show", "School", "C01")) as { state: string }).state).toBe("live");
      await run("detach", "School", "C01");
      expect(((await run("show", "School", "C01")) as { state: string }).state).toBe("detached");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 120_000);
});
