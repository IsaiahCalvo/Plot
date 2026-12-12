import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import type { PlotDocument } from "../src/document/model.ts";
import type { RiserItem } from "../src/document/riser/riser-items.ts";
import { tagSuffix } from "../src/document/panel-layout/build.ts";

/** Nov 13 closet and riser gaps: Alpine C01 IDF-2's junction, Clifton's wall-mounted BP32. */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "1-03");
  // Two doors upstairs and two down, all homed to the one closet: its trunk runs on up and down from the feed.
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "5,5", "--at", "8,5");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,5", "--at", "8,5");
});

const doc = (): PlotDocument => readPlot(path.join(root(), FILE)).document;
const riserItems = (d: PlotDocument): RiserItem[] => {
  const sheet = d.sections.flatMap((s) => s.sheets).find((s) => s.kind === "riser")!;
  return riserItemsForSheet(d as never, sheet);
};

describe("riser feed into a trunk that runs both ways (Alpine C01 IDF-2)", () => {
  it("draws a junction dot where the feed joins the trunk", async () => {
    const items = riserItems(doc());
    expect(items.some((item) => item.kind === "tick" && item.dot)).toBe(true);
  });
});

describe("a BP32 on a wall is the alarm panel, not closet gear (Clifton access gap 3)", () => {
  it("is no BP52 on the closet wall and no head end in the riser's closet", async () => {
    await ok("device", "add", JOB, "--block", "BP", "--sheet", "B01", "--at", "12,5");
    const before = doc();
    expect(JSON.stringify(wallFieldPlan(before as never))).toMatch(/BP52/);
    await ok("device", "set", JOB, "BP-1-01", "--model", "BP32-HW-NA");
    const after = doc();
    const gear = JSON.stringify(wallFieldPlan(after as never));
    expect(gear).not.toMatch(/BP52/);
    const model = buildRiserModel(after as never);
    expect(model.closets.flatMap((c) => c.headEnd.map((h) => h.name))).not.toContain("BP-1-01");
    expect(JSON.stringify(model.groups)).toContain("BP-1-01");
  });
});

describe("a stand-in panel's boxes can be changed (Clifton access gap 2)", () => {
  it("lets gear set change the box Plot stands in for a missing ACP, and names its supplies LPS-1", async () => {
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "14,5", "--at", "16,5");
    const wall = async () => JSON.stringify(await ok("gear", "list", JOB, "MDF"));
    const shown = await wall();
    const slot = /"slot":"acp:(ACP [^"]+)"/.exec(shown)?.[1];
    expect(slot).toBeDefined();
    await ok("gear", "set", JOB, "MDF", slot!, "--model", "AC62");
    expect(await wall()).toMatch(/"model":"AC62"/);
    expect(tagSuffix("ACP 1")).toBe("1");
    expect(tagSuffix("ACP-1-01")).toBe("1-01");
  });
});

describe("device set --typical none clears the Typical (Alpine gap 5)", () => {
  it("takes none as --closet none does", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "20,5");
    await ok("device", "set", JOB, "C-1-01", "--typical", "none");
    const camera = (await ok("device", "list", JOB)).find((d: { device: string }) => d.device === "C-1-01");
    expect(camera.typical ?? "").toBe("");
  });
});
