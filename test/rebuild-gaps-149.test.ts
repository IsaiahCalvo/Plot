import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 149 (Minalex: a sketch plan turned upright, then fitted). */
let root = "";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-149-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };

describe("rebuild gap 149-1", () => {
  it("sheet plan --fit with no --file keeps the turn; the file placed again says the turn is gone", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    await ok("job", "new", "M", "--name", "M");
    await ok("sheet", "plan", "M", "B01", "--file", PLAN, "--fit");
    const file = path.join(root, "M", "M.plt");
    const plan = () => readPlot(file).document.sections.flatMap((s: any) => s.sheets).find((s: any) => s.id === "B1" || s.id === "B01")!.viewport.underlay!;
    const upright = plan().source;
    await ok("sheet", "rotate-plan", "M", "B01", "--ccw");
    expect([plan().source.width, plan().source.height]).toEqual([upright.height, upright.width]);
    await ok("sheet", "plan", "M", "B01", "--fit");
    expect([plan().source.width, plan().source.height]).toEqual([upright.height, upright.width]);
    const back = await ok("sheet", "plan", "M", "B01", "--file", PLAN, "--fit");
    expect(back.warning).toMatch(/was turned with sheet rotate-plan/);
    expect([plan().source.width, plan().source.height]).toEqual([upright.width, upright.height]);
  }, 120_000);
});
