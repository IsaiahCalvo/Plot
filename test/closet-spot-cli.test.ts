import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** Hub, Nov 12: `closet spot` with nothing asked moved the tag, a moved spot left routes behind, and an arrow on a wall line could not aim into the room. */

const { ok, fails } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1");
  await cli.ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "10,8");
  await cli.ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "4,4 10,4 10,8", "--to", "MDF");
});

const ends = async () => (await ok("pathway", "list", JOB)).map((run: { points: number[][] }) => run.points.at(-1));

describe("closet spot", () => {
  it("changes nothing when nothing is asked, and says where the tag is", async () => {
    expect((await fails("closet", "spot", JOB, "MDF", "--sheet", "B01")).error).toMatch(/on B1 already, its spot at 10,8\..*Nothing changed/);
  });

  it("takes a route that ends on the spot along when the spot moves", async () => {
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "12,9");
    expect(await ends()).toEqual([[12, 9]]);
  });

  it("aims the arrow apart from the spot cables measure to", async () => {
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--label", "15,6", "--tip", "10.4,8.3");
    // The spot did not move: the route still ends on it, and the bare command reads it back.
    expect(await ends()).toEqual([[10, 8]]);
    expect((await fails("closet", "spot", JOB, "MDF", "--sheet", "B01")).error).toMatch(/its spot at 10,8\./);
    const tag = (await ok("shape", "list", JOB, "B01")).find((shape: { kind: string }) => shape.kind === "callout");
    expect(tag).toBeDefined();
  });
});
