import { describe, expect, it } from "vitest";
import path from "node:path";
import { readPlot } from "../src/document/plot-store.ts";
import { planScaleOf } from "../src/document/enlarged-plans.ts";
import { findSheet } from "../src/document/index.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

const cli = useJob(async (c) => {
  await c.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,9");
  await c.ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "jHooks", "--points", "2,2 14,2");
});

const doc = () => readPlot(path.join(cli.root(), FILE)).document;
const spots = () => doc().devices.map((d) => (d.placement.kind === "placed" ? `${d.name}@${d.placement.xIn},${d.placement.yIn}` : d.name));

describe("plot device along", () => {
  it("moves the named Device to the first spot and copies it down the Pathway, tags in order", async () => {
    await cli.ok("device", "along", JOB, "C-1-01", "--path", "B01/1", "--count", "4");
    expect(spots()).toEqual(["C-1-01@3.5,2", "C-1-02@6.5,2", "C-1-03@9.5,2", "C-1-04@12.5,2"]);
  });

  it("starts from the far end with --reverse, and puts one on each end with --ends ends", async () => {
    await cli.ok("device", "along", JOB, "C-1-01", "--path", "B01/1", "--count", "3", "--ends", "ends", "--reverse");
    expect(spots()).toEqual(["C-1-01@14,2", "C-1-02@8,2", "C-1-03@2,2"]);
  });

  it("drops new Devices of a Block, spaced in real feet on a scaled plan", async () => {
    await cli.ok("sheet", "scale", JOB, "B01", "--scale", `1" = 20'-0"`);
    const scale = planScaleOf(findSheet(doc(), "B1")!)!;
    const feet = 12 / scale / 12;
    await cli.ok("device", "along", JOB, "--block", "C", "--sheet", "B01", "--path", "B01/1", "--every", `${Math.round(feet / 4)}'`);
    const made = doc().devices.length - 1;
    expect(made).toBeGreaterThanOrEqual(3);
    expect(made).toBeLessThanOrEqual(5);
  });

  it("refuses feet on a plan with no scale, and a missing count", async () => {
    expect((await cli.fails("device", "along", JOB, "C-1-01", "--path", "B01/1", "--every", "20'")).error).toMatch(/no scale/);
    expect((await cli.fails("device", "along", JOB, "C-1-01", "--path", "B01/1")).error).toMatch(/--count or --every/);
  });
});
