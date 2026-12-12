import { describe, expect, it } from "vitest";
import path from "node:path";
import { readPlot } from "../src/document/plot-store.ts";
import { planScaleOf } from "../src/document/enlarged-plans.ts";
import { findSheet } from "../src/document/index.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

const cli = useJob(async (c) => {
  await c.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,9");
});

const doc = () => readPlot(path.join(cli.root(), FILE)).document;
/** Each Device as its tag and its spot in gaps of 20 feet from the first one. */
const cells = () => {
  const gap = 240 * planScaleOf(findSheet(doc(), "B1")!)!;
  return doc().devices.map((d) => (d.placement.kind === "placed" ? `${d.name}@${Math.round((d.placement.xIn - 5) / gap)},${Math.round((d.placement.yIn - 9) / gap)}` : d.name));
};

describe("plot device grid", () => {
  it("copies a Device into rows and columns in real feet, tags in reading order", async () => {
    await cli.ok("sheet", "scale", JOB, "B01", "--scale", `1" = 20'-0"`);
    await cli.ok("device", "grid", JOB, "C-1-01", "--rows", "2", "--cols", "3", "--row-gap", "20'", "--col-gap", "40'");
    expect(cells()).toEqual(["C-1-01@0,0", "C-1-02@2,0", "C-1-03@4,0", "C-1-04@0,1", "C-1-05@2,1", "C-1-06@4,1"]);
  });

  it("grows up and left on request, still tagged top row first", async () => {
    await cli.ok("sheet", "scale", JOB, "B01", "--scale", `1" = 20'-0"`);
    await cli.ok("device", "grid", JOB, "C-1-01", "--rows", "2", "--cols", "2", "--row-gap", "20'", "--col-gap", "20'", "--up", "--left");
    expect(cells()).toEqual(["C-1-01@0,0", "C-1-02@-1,-1", "C-1-03@0,-1", "C-1-04@-1,0"]);
  });

  it("refuses a grid it can't make, and feet with no scale", async () => {
    expect((await cli.fails("device", "grid", JOB, "C-1-01", "--rows", "1", "--cols", "1")).error).toMatch(/at least 2/);
    expect((await cli.fails("device", "grid", JOB, "C-1-01", "--rows", "2", "--cols", "2", "--row-gap", "20'", "--col-gap", "20'")).error).toMatch(/no scale/);
  });
});
