import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Campus bughunt, Nov 17: two buildings each with their own site and address, said to be one campus with
 * `riser sites campus` (fiber between them). Showing each closet on its plan (`closet spot`) turned the job into
 * separate sites anyway: the fiber backbone and the Campus Backbone Riser went, with no word. A job he called one
 * campus now stays one; with no word from him, spotting the closets still splits own-site schools.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("sheet", "delete", JOB, "B02");
  await cli.ok("sheet", "add", JOB, "--section", "B", "--name", "Gym", "--floor", "1");
  await cli.ok("sheet", "building", JOB, "B01", "--building", "Main");
  await cli.ok("sheet", "building", JOB, "B02", "--building", "Gym");
  await cli.ok("sheet", "own-site", JOB, "B01");
  await cli.ok("sheet", "own-site", JOB, "B02");
  await cli.ok("sheet", "title", JOB, "B01", "--field", "address", "--value", "1 Main St");
  await cli.ok("sheet", "title", JOB, "B02", "--field", "address", "--value", "2 Gym St");
});

const spotBoth = async () => {
  await ok("closet", "add", JOB, "--floor", "1", "--building", "Main");
  await ok("closet", "add", JOB, "--floor", "1", "--building", "Gym");
  const names = (await ok("closet", "list", JOB)).closets.map((closet: any) => closet.closet);
  await ok("closet", "spot", JOB, names[0], "--sheet", "B01", "--at", "3,3");
  await ok("closet", "spot", JOB, names[1], "--sheet", "B02", "--at", "3,3");
};

describe("closet spots on own-site plans", () => {
  it("keep a job he called one campus a campus", async () => {
    await ok("riser", "sites", JOB, "campus");
    await spotBoth();
    const riser = await ok("riser", "show", JOB);
    expect(riser.sites).toBe("campus");
    expect(riser.sheets.map((sheet: any) => sheet.title)).toContain("Campus Backbone Riser");
  });

  it("still split own-site schools when he has not said", async () => {
    await spotBoth();
    expect((await ok("riser", "show", JOB)).sites).toBe("separate");
  });
});
