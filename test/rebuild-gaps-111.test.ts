import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 111 (vape sensors on a school's plans). */

describe("rebuild gaps 111 (CLI)", () => {
  it("gap 7: a closet tag dropped on a sensor stands its words clear with a leader to the spot", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "g111-"));
    const run = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await run("job", "new", "R", "--name", "R");
    await run("sheet", "add", "R", "--section", "B");
    await run("device", "add", "R", "--block", "Verkada CD53-E", "--sheet", "B01", "--at", "6,6");
    await run("closet", "add", "R", "--floor", "1", "--name", "IDF 1");
    await run("closet", "spot", "R", "IDF 1", "--sheet", "B01", "--at", "6,6");
    await run("closet", "add", "R", "--floor", "1", "--name", "IDF 2");
    await run("closet", "spot", "R", "IDF 2", "--sheet", "B01", "--at", "12,6");
    const shapes: { kind: string; text?: string; tip?: number[]; box?: { x: number; y: number; w: number; h: number } }[] = await run("shape", "list", "R", "B01");
    // IDF 1 is a Callout: its words apart, its tip on 6,6, where cables still measure. IDF 2, on clear paper, stays a plain tag.
    const callouts = shapes.filter((shape) => shape.kind === "callout");
    expect(callouts).toHaveLength(1);
    expect(JSON.stringify(callouts[0])).toMatch(/IDF 1/);
    // The words stand above the camera; the Callout's box runs down to its tip on the spot.
    const box = callouts[0]!.box!;
    expect(box.y + box.h).toBeCloseTo(6, 1);
    expect((callouts[0] as unknown as { at: number[] }).at[1]).toBeLessThan(5.5);
    const check = JSON.stringify(await run("check", "R"));
    expect(check).not.toMatch(/IDF 1[^"]*print through|devicesUnderText/);
  }, 60_000);
});
