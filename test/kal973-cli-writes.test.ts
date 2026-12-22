import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** KAL-973: writes that changed more than they were asked to. */

const cli = useJob(async ({ ok }) => {
  await ok("device", "add", JOB, "--block", "C");
  await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "4,6", "--at", "6,6");
});
const tags = async () => ((await cli.ok("device", "list", JOB)) as { device: string }[]).map((d) => d.device);

describe("a Sheet's floor set to the floor it has", () => {
  it("keeps every tag, and a new floor still renames them", async () => {
    const before = await tags();
    expect(await cli.ok("sheet", "floor", JOB, "B01", "--floor", "1")).toMatchObject({ changes: { changed: [] } });
    expect(await tags()).toEqual(before);
    await cli.ok("sheet", "floor", JOB, "B01", "--floor", "4");
    expect((await tags()).filter((tag) => tag.startsWith("C-4-"))).toHaveLength(2);
  });

  it("sheet area remove all on a Sheet with no areas is refused", async () => {
    const before = await tags();
    expect((await cli.fails("sheet", "area", "remove", JOB, "B01", "--area", "all")).error).toContain("has no floor areas yet");
    expect(await tags()).toEqual(before);
  });
});
