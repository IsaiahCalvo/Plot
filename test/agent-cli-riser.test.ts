import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** `plot riser ...`: main closet, backbones and hidden systems; Plot draws Section C itself. */

const { ok, fails, revision } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "1-03");
  await cli.ok("closet", "add", JOB, "--floor", "2", "--room", "2-14");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "5,5", "--cable", "A1");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "7,5", "--cable", "A1");
});

describe("plot riser", () => {
  it("shows the riser Plot drew: C01, closets, the default A1 backbone and the camera group", async () => {
    const riser = await ok("riser", "show", JOB);
    expect(riser.main).toBe("MDF");
    expect(riser.sheets).toEqual([{ sheet: "C01", title: "Security Systems Riser" }]);
    expect(riser.backbones.map((b: any) => [b.backbone, b.cables])).toEqual([["IDF 1 to MDF", "A1"]]); // Round 1: an IDF uplinks by one CAT6 by default.
    expect(riser.groups).toHaveLength(1);
    expect(riser.groups[0]).toMatchObject({ closet: "IDF 1", floor: 2, system: "video", devices: ["C-2-01", "C-2-02"], cables: "(2) A1" });
  });

  it("adds, edits and removes a backbone by closet names, each one undo step", async () => {
    const add = await ok("riser", "backbone", "add", JOB, "--from", "IDF 1", "--to", "MDF", "--cables", "(2)A4");
    expect(add.changes.added).toEqual(["Backbone IDF 1 to MDF"]);
    expect((await ok("riser", "show", JOB)).backbones.map((b: any) => b.backbone)).toEqual(["IDF 1 to MDF #1", "IDF 1 to MDF #2"]);
    expect((await fails("riser", "backbone", "edit", JOB, "--from", "IDF 1", "--cables", "N2")).error).toMatch(/More than one backbone runs there.*IDF 1 to MDF #1; IDF 1 to MDF #2/);
    await ok("riser", "backbone", "edit", JOB, "--from", "IDF 1", "--number", "2", "--cables", "N1, (2)A4");
    expect((await ok("riser", "show", JOB)).backbones[1].cables).toBe("N1,(2)A4");
    const removed = await ok("riser", "backbone", "remove", JOB, "--from", "IDF 1", "--to", "MDF", "--number", "1");
    expect(removed.changes.removed).toHaveLength(1);
    expect((await ok("riser", "show", JOB)).backbones.map((b: any) => b.cables)).toEqual(["N1,(2)A4"]);
    await ok("undo", JOB);
    expect((await ok("riser", "show", JOB)).backbones).toHaveLength(2);
  });

  it("moves the main closet and hides a system", async () => {
    const main = await ok("riser", "main", JOB, "IDF 1");
    expect(main.changes.changed).toContain("Riser");
    expect((await ok("riser", "show", JOB)).main).toBe("IDF 1");
    await ok("riser", "systems", JOB, "--hide", "video,paging");
    const riser = await ok("riser", "show", JOB);
    expect(riser.hidden).toEqual(["video", "paging"]);
    expect(riser.groups).toEqual([]);
    await ok("riser", "systems", JOB, "--show", "all");
    expect((await ok("riser", "show", JOB)).hidden).toEqual([]);
  });

  it("says what exists when a closet or system is wrong, and writes nothing", async () => {
    const before = revision();
    expect((await fails("riser", "main", JOB, "IDF 7")).error).toBe('There is no closet "IDF 7". This job has: MDF, IDF 1.');
    expect((await fails("riser", "backbone", "add", JOB, "--from", "MDF", "--to", "MDF")).error).toBe("A backbone runs between two different closets");
    expect((await fails("riser", "backbone", "add", JOB, "--from", "IDF 1", "--to", "MDF", "--cables", "Z9")).error).toMatch(/Cable Z9 is not in this Project's Cable Types/);
    expect((await fails("riser", "systems", JOB, "--hide", "fire")).error).toBe('"fire" is not a riser system. Use: access, video, intercom, paging, network, lens, clock, intrusion');
    expect(revision()).toBe(before);
  });
});
