import path from "node:path";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** Hub, Rahway Franklin B01 (Nov 12): the same page placed again with a new crop re-centred the plan, left the Devices behind and put the Display back to Faded. */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const PRINTED = '1/8" = 1\'-0"';

const { ok } = useJob(async (cli) => {
  await cli.ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--printed", PRINTED);
  await cli.ok("sheet", "display", JOB, "B01", "--tone", "color");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "12,9");
});

describe("the same page placed again", () => {
  it("takes the Devices with it and keeps the plan's look", async () => {
    const was = (await ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--printed", PRINTED, "--dry-run")).plan.box;
    const placed = await ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--printed", PRINTED, "--crop", "400,300,2200,1500");
    const now = placed.plan.box;
    const k = now.w / was.w;
    expect(k).toBeGreaterThan(1.2);
    const device = (await ok("device", "list", JOB)).find((one: { at?: number[] }) => one.at);
    expect(device.at[0]).toBeCloseTo(now.x + (12 - was.x) * k, 1);
    expect(device.at[1]).toBeCloseTo(now.y + (9 - was.y) * k, 1);
    expect((await ok("sheet", "display", JOB, "B01"))[0].tone).toBe("color");
  });
});
