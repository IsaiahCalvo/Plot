import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** `plot closet ...` and `device set --closet`: closets named the way the riser prints them. */

const { ok, fails, revision } = useJob();

describe("plot closet", () => {
  it("adds MDF then IDF 1 by the riser's names, reads them back, and undoes one step", async () => {
    const first = await ok("closet", "add", JOB, "--floor", "1", "--room", "1-03");
    // The wall field Sheet G01 comes with the first closet.
    expect(first.changes.added).toEqual(["Sheet G01", "Closet MDF"]);
    const second = await ok("closet", "add", JOB, "--floor", "2", "--room", "2-14");
    expect(second.changes.added).toContain("Closet IDF 1");
    // A new IDF gets its backbone to the MDF in the same step (one CAT6 in the building).
    expect(second.changes.added).toContain("Backbone IDF 1 to MDF");
    const list = await ok("closet", "list", JOB);
    expect(list.closets.map((c: any) => [c.closet, c.room, c.floor, c.main])).toEqual([
      ["MDF", "1-03", 1, true],
      ["IDF 1", "2-14", 2, false],
    ]);
    await ok("undo", JOB);
    expect((await ok("closet", "list", JOB)).closets.map((c: any) => c.closet)).toEqual(["MDF"]);
  });

  it("edits and deletes a closet by name", async () => {
    await ok("closet", "add", JOB, "--floor", "1");
    await ok("closet", "add", JOB, "--floor", "2");
    const edit = await ok("closet", "edit", JOB, "IDF 1", "--name", "IDF 2", "--room", "2-20", "--contents", "PP (C6),SW (By EDC)");
    expect(edit.changes.changed).toContain("Closet IDF 1 (now Closet IDF 2)");
    const idf = (await ok("closet", "list", JOB)).closets[1];
    // Plot is sold to any contractor (fix 160; KAL-612 fix 168, set 1 replay typed --by edc); owner OK 2026-12-02.
    expect(idf).toMatchObject({ closet: "IDF 2", room: "2-20", contents: ["PP (C6)", "SW (By Contractor)"] });
    const gone = await ok("closet", "delete", JOB, "IDF 2");
    expect(gone.changes.removed).toContain("Closet IDF 2");
  });

  it("sends a floor and one Device to a closet, and says why", async () => {
    await ok("closet", "add", JOB, "--floor", "1");
    await ok("closet", "add", JOB, "--floor", "2");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "5,5");
    expect((await ok("device", "list", JOB)).map((d: any) => [d.device, d.closet, d.closetWhy])).toEqual([
      ["C-1-01", "MDF", "nearest"],
      ["C-2-01", "IDF 1", "nearest"],
    ]);
    await ok("closet", "floor-rule", JOB, "--floor", "1", "--closet", "IDF 1");
    await ok("device", "set", JOB, "C-2-01", "--closet", "MDF");
    expect((await ok("device", "list", JOB)).map((d: any) => [d.device, d.closet, d.closetWhy])).toEqual([
      ["C-1-01", "IDF 1", "floor"],
      ["C-2-01", "MDF", "override"],
    ]);
    expect((await ok("closet", "list", JOB)).floorRules).toEqual([{ floor: 1, building: "", closet: "IDF 1" }]);
    await ok("device", "set", JOB, "C-2-01", "--closet", "floor");
    expect((await ok("device", "list", JOB))[1].closetWhy).toBe("nearest");
    // none runs it to no closet at all (River Edge gap 6: an existing panel in the lobby).
    await ok("device", "set", JOB, "C-2-01", "--closet", "none");
    expect((await ok("device", "list", JOB))[1]).toMatchObject({ closet: "none", closetWhy: "override" });
    await ok("device", "set", JOB, "C-2-01", "--closet", "floor");
    expect((await ok("device", "list", JOB))[1].closetWhy).toBe("nearest");
  });

  it("sets an existing wall and network by others for the wall field", async () => {
    await ok("closet", "add", JOB, "--floor", "1");
    await ok("closet", "wall", JOB, "MDF", "--wall", "existing", "--network", "others");
    expect((await ok("closet", "list", JOB)).closets[0]).toMatchObject({ wall: "existing", network: "others" });
    expect((await fails("closet", "wall", JOB, "MDF", "--wall", "brick")).error).toBe('--wall is new or existing, not "brick"');
  });

  it("names a campus building on a Sheet", async () => {
    const step = await ok("sheet", "building", JOB, "B02", "--building", "Gym");
    expect(step.changes.changed).toEqual(["Sheet B02"]);
    await ok("closet", "add", JOB, "--floor", "1", "--building", "Gym", "--name", "IDF G1");
    expect((await ok("closet", "list", JOB)).closets[0].closet).toBe("IDF G1, Gym");
  });

  it("says which closets exist when a name is wrong, and writes nothing", async () => {
    await ok("closet", "add", JOB, "--floor", "1");
    const before = revision();
    expect((await fails("closet", "edit", JOB, "IDF 9", "--room", "x")).error).toBe('There is no closet "IDF 9". This job has: MDF.');
    expect((await fails("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--closet", "Attic")).error).toMatch(/There is no closet "Attic"/);
    expect((await fails("closet", "add", JOB, "--floor", "1", "--name", "mdf")).error).toMatch(/already has a closet named MDF/);
    expect((await fails("closet", "add", JOB)).error).toBe("Give --floor (the building floor, like 2)");
    expect(revision()).toBe(before);
  });
});
