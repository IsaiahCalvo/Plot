import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-714 item 2, blind test 02 (Bellmawr): EDC's camera plans print per-camera notes beside the cameras, a red box
 * with an arrow to each camera ("Remount to Wall not Ceiling" to INT-22 to INT-25, design V3 p2). Plot kept them in
 * Description, so they printed only in the schedules. device note puts one on the plan in one step.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-714-note-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = (...argv: string[]) => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true); return r.result; };

describe("device note", () => {
  it("draws one red box with the words and an arrow to each Device, in one undo step", async () => {
    await ok("job", "new", "A", "--name", "A");
    await ok("device", "add", "A", "--block", "Verkada CD43", "--sheet", "B01", "--at", "6,10", "--at", "10,10", "--at", "10,6", "--at", "6,6");
    await ok("device", "note", "A", "C-1-01", "C-1-02", "C-1-03", "C-1-04", "--text", "Remount to Wall not Ceiling", "--at", "8,8");
    const shapes = (await ok("shape", "list", "A", "B01")) as any[];
    const box = shapes.filter((s) => s.kind === "text");
    expect(box).toHaveLength(1);
    expect(box[0].text).toBe("Remount to Wall not Ceiling");
    expect(box[0].color).toBe("#d32f2f");
    expect(box[0].outline.color).toBe("#d32f2f");
    // Its middle where --at says.
    expect(box[0].box.x + box[0].box.w / 2).toBeCloseTo(8, 1);
    const arrows = shapes.filter((s) => s.kind === "arrow");
    expect(arrows).toHaveLength(4);
    // Each arrow ends at its camera's symbol, not on its middle and not short of it by much.
    for (const [x, y] of [[6, 10], [10, 10], [10, 6], [6, 6]] as const) {
      const near = arrows.find((a) => Math.hypot(a.to[0] - x, a.to[1] - y) < 0.4);
      expect(near, `${x},${y}`).toBeTruthy();
    }
    await ok("undo", "A");
    expect(((await ok("shape", "list", "A", "B01")) as any[]).filter((s) => s.kind === "text" || s.kind === "arrow")).toHaveLength(0);
  }, 120_000);

  it("sits above the Devices with no --at, and takes another color", async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("device", "add", "B", "--block", "Verkada CD43", "--sheet", "B01", "--at", "8,8");
    await ok("device", "note", "B", "C-1-01", "--text", "NEW CAT6", "--color", "2e7d32");
    const box = ((await ok("shape", "list", "B", "B01")) as any[]).find((s) => s.kind === "text");
    expect(box.color).toBe("#2e7d32");
    expect(box.box.y + box.box.h).toBeLessThan(8);
  }, 120_000);

  it("refuses an unplaced Device, Devices on two Sheets, and no words", async () => {
    await ok("job", "new", "C", "--name", "C");
    await ok("sheet", "add", "C", "--section", "B", "--floor", "2");
    await ok("device", "add", "C", "--block", "Verkada CD43", "--sheet", "B01", "--at", "8,8");
    await ok("device", "add", "C", "--block", "Verkada CD43", "--sheet", "B02", "--at", "8,8");
    await ok("device", "add", "C", "--block", "Verkada CD43");
    expect((await run("device", "note", "C", "C-1-01", "--text", " ")).error).toMatch(/--text/);
    expect((await run("device", "note", "C", "C-1-01", "C-2-01", "--text", "x")).error).toMatch(/one Sheet/);
    const unplaced = ((await ok("device", "list", "C")) as any[]).find((d) => !d.sheet).device;
    expect((await run("device", "note", "C", unplaced, "--text", "x")).error).toMatch(/Schedule only/);
  }, 120_000);
});
