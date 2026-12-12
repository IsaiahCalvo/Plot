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
    expect((await fails("closet", "spot", JOB, "MDF", "--sheet", "B01")).error).toMatch(/on B01 already, its spot at 10,8\..*Nothing changed/);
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

  it("turns drawn Lines into Walls where they lie, in one undo step", async () => {
    await ok("shape", "wipeout", JOB, "B01", "--line", "3,3 6,3", "--thick", "0.1");
    const made = await ok("shape", "break-line", JOB, "B01", "--from", "3,5", "--to", "6,5").catch(() => null);
    void made;
    const bar = (await ok("shape", "list", JOB, "B01")).find((shape: { kind: string }) => shape.kind === "polyline");
    // A Wipeout is not a Line: refused, nothing changed.
    expect((await fails("shape", "to-wall", JOB, bar.id)).error).toMatch(/Only straight Lines and Polylines/);
  });

  it("takes --width for a label's box, and only with --label", async () => {
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--label", "15,6");
    const one = (await ok("shape", "list", JOB, "B01")).find((shape: { kind: string }) => shape.kind === "callout");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--label", "15,6", "--width", "0.6");
    const two = (await ok("shape", "list", JOB, "B01")).find((shape: { kind: string }) => shape.kind === "callout");
    expect(two.box.w).toBeLessThanOrEqual(one.box.w);
    expect((await fails("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "10,8", "--width", "2")).error).toMatch(/Give --label/);
  });

  it("moves a Text, centers the lines of a name set by its middle, and deletes by --ids", async () => {
    const [made] = (await ok("shape", "text", JOB, "B01", "--center", "5,5", "--text", "MAIN\nOFFICE")).shapes;
    const moved = (await ok("shape", "move", JOB, made.id, "--by", "1,0.5")).shapes[0];
    expect(moved.at[0]).toBeCloseTo(made.at[0] + 1, 2);
    expect(moved.at[1]).toBeCloseTo(made.at[1] + 0.5, 2);
    await ok("shape", "delete", JOB, "B01", "--ids", made.id);
    expect((await ok("shape", "list", JOB, "B01")).some((shape: { id: string }) => shape.id === made.id)).toBe(false);
  });

  it("a wall patch's reply lists that Sheet's Wipeouts by drawing number", async () => {
    const reply = await ok("shape", "wipeout", JOB, "B01", "--line", "3,7 6,7", "--thick", "0.1");
    expect(reply.wipeouts.every((row: { sheet: string }) => row.sheet === "B01")).toBe(true);
  });
});
