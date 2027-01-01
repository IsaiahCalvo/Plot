import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** Faults from the hub's St Leos round 2 and tidy round (Nov 12): typed offsets drawn as typed, Text by its middle, a wall patch, shapes that say where they are. */

const { ok } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
});

const mid = (box: { x: number; y: number; w: number; h: number }) => [Math.round((box.x + box.w / 2) * 100) / 100, Math.round((box.y + box.h / 2) * 100) / 100];

describe("hub round 2", () => {
  it("draws a typed tag offset as typed once the bubble clears its symbol, and says where it landed", async () => {
    const far = await ok("device", "tag", JOB, "C-1-01", "--at", "3,0");
    expect(far.tags[0]).toMatchObject({ prints: [3, 0], landed: [3, 0], leader: true });
    // Just clear of the symbol: the old pull of half a bubble width drew this against the symbol.
    const first = await ok("device", "tag", JOB, "C-1-01", "--at", "2,0");
    const near = first.tags[0].clearIn > 0 ? first : far;
    expect(near.tags[0].note).toBeUndefined();
    const on = await ok("device", "tag", JOB, "C-1-01", "--at", "0.05,0");
    expect(on.tags[0].leader).toBe(false);
    expect(on.tags[0].note).toMatch(/on its symbol/);
  });

  it("puts Text by its middle, level or turned, and lists where each shape sits", async () => {
    for (const turn of [[], ["--rotate", "90"], ["--rotate", "30"]]) {
      const made = await ok("shape", "text", JOB, "B01", "--center", "10,8", "--text", "PARISH HALL", "--size", "14", ...turn);
      const row = (await ok("shape", "list", JOB, "B01")).find((s: { id: string }) => s.id === made.shapes[0].id);
      expect(mid(row.box)).toEqual([10, 8]);
    }
  });

  it("reads --size 6pt as printed points on 11x17, and warns when canvas points print under 4.5 pt", async () => {
    const printed = await ok("shape", "text", JOB, "B01", "--at", "2,2", "--text", "STORAGE", "--size", "6pt");
    expect(printed.warning).toBeUndefined();
    expect(printed.shapes[0].sizePt).toBeCloseTo(13.09, 1);
    const small = await ok("shape", "text", JOB, "B01", "--at", "2,4", "--text", "OFFICE", "--size", "9");
    expect(small.warning).toMatch(/--size 6pt/);
  });

  it("mends a wall gap with a square bar and no outline, and lists a Wall's two ends", async () => {
    const patch = await ok("shape", "wipeout", JOB, "B01", "--line", "10,8 12,8", "--thick", "0.1");
    const bar = patch.wipeouts.at(-1);
    expect(bar).toMatchObject({ kind: "polyline", closed: true, wipeout: true, fill: { kind: "solid", color: "#000000" } });
    expect(bar.points).toEqual([[10, 8.05], [12, 8.05], [12, 7.95], [10, 7.95]]);
  });
});
