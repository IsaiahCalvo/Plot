import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Cursor hunt (Dec 2), #687: after a camera moved to another floor's Page, Renumber handed the pick its numbers in
 * pick order. Picked first, the moved camera took C-2-01 and the camera that had it became C-2-02. A Device that
 * stays keeps its own number; only the moved one takes the next free tag.
 */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});
const doc = () => readPlot(path.join(root(), FILE)).document;

describe("Renumber after a move to another floor (#687)", () => {
  // useJob gives each test a fresh job.
  it("keeps the staying camera's tag when the moved one is picked first", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3", "--at", "8,3");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "6,3", "--at", "8,3");
    await ok("device", "move", JOB, "C-1-02", "--sheet", "B02");
    // Part of floor 2 picked, the moved camera first: C-2-01 stays C-2-01, and the moved one takes the next free tag.
    await ok("device", "renumber", JOB, "C-1-02", "C-2-01");
    expect(doc().devices.map((d) => [d.name, d.buildingFloor])).toEqual([["C-1-01", 1], ["C-2-03", 2], ["C-2-01", 2], ["C-2-02", 2]]);
  });

  it("keeps every staying camera's tag, whatever the pick order", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3", "--at", "8,3");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "6,3", "--at", "8,3", "--at", "10,3");
    await ok("device", "move", JOB, "C-1-02", "--sheet", "B02");
    await ok("device", "renumber", JOB, "C-2-03", "C-1-02", "C-2-01");
    expect(doc().devices.map((d) => d.name)).toEqual(["C-1-01", "C-2-04", "C-2-01", "C-2-02", "C-2-03"]);
  });

  it("keeps the floor's tags when the pick holds the whole floor and one camera moved there", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3", "--at", "8,3");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "6,3", "--at", "8,3", "--at", "10,3", "--at", "12,3");
    // C-2-04 still holds its tag after leaving floor 2, outside the new 01–03 run.
    await ok("device", "delete", JOB, "C-2-03", "--gap");
    await ok("device", "move", JOB, "C-2-04", "--sheet", "B01");
    await ok("device", "move", JOB, "C-1-02", "--sheet", "B02");
    expect(doc().devices[1]).toMatchObject({ name: "C-1-02", buildingFloor: 1, placement: { sheetId: "B2" } });

    await ok("device", "renumber", JOB, "C-1-02", "C-2-02", "C-2-01");

    // Grok's Dec 6 retest: the moved camera took C-2-01 and pushed the others up. It takes the next free tag instead.
    expect(doc().devices.map((d) => [d.name, d.buildingFloor])).toEqual([["C-1-01", 1], ["C-2-05", 2], ["C-2-01", 2], ["C-2-02", 2], ["C-2-04", 2]]);
  });

  it("puts the floor in a new order on the next Renumber, once nothing has moved", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3", "--at", "8,3");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "6,3", "--at", "8,3");
    await ok("device", "move", JOB, "C-1-02", "--sheet", "B02");
    await ok("device", "renumber", JOB, "C-1-02", "C-2-01", "C-2-02");
    expect(doc().devices.map((d) => d.name)).toEqual(["C-1-01", "C-2-03", "C-2-01", "C-2-02"]);
    await ok("device", "renumber", JOB, "C-2-03", "C-2-01", "C-2-02");
    expect(doc().devices.map((d) => d.name)).toEqual(["C-1-01", "C-2-01", "C-2-02", "C-2-03"]);
  });
});
