import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Amity (blind test 04 round 4 gap 7, KAL-776 item 6): gear list names the closet "MDF (403), Bethany Campus" and gear
 * add takes that name, but closet spot said "There is no closet". Its --label x,y also became the reply's undo label.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-776-closet-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]) => (await runCommand(root, argv)) as any;
const ok = async (...argv: string[]) => {
  const reply = await run(...argv);
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};

describe("a closet named as gear list names it (KAL-776 item 6)", () => {
  it("closet spot takes the name gear list prints", async () => {
    await ok("job", "new", "A", "--name", "A", "--systems", "Paging");
    await ok("sheet", "add", "A", "--section", "B", "--floor", "1");
    await ok("sheet", "building", "A", "B01", "--building", "Bethany Campus");
    await ok("sheet", "building", "A", "B02", "--building", "Orange Campus");
    await ok("sheet", "own-site", "A", "B01", "on");
    await ok("sheet", "own-site", "A", "B02", "on");
    await ok("riser", "sites", "A", "separate");
    await ok("closet", "add", "A", "--floor", "1", "--building", "Bethany Campus", "--room", "403", "--place", "assumed");
    await ok("closet", "add", "A", "--floor", "1", "--building", "Orange Campus", "--place", "unknown");
    await ok("device", "add", "A", "--block", "PA", "--sheet", "B01", "--at", "20,10");
    const names = ((await ok("gear", "list", "A")).closets as { closet: string }[]).map((one) => one.closet);
    expect(names).toContain("MDF (403), Bethany Campus");
    const spot = await ok("closet", "spot", "A", "MDF (403), Bethany Campus", "--sheet", "B01", "--at", "27.44,12.06", "--label", "27.44,13.0");
    expect(spot.changed).toBe(true);
    expect(spot.label).not.toBe("27.44,13.0");
    expect(spot.label).toBe("Show closet on plan");
  }, 60_000);

  it("still refuses a room the closet does not have", async () => {
    const reply = await run("closet", "spot", "A", "MDF (404), Bethany Campus", "--sheet", "B01", "--at", "27.44,12.06");
    expect(reply.ok).toBe(false);
    expect(JSON.stringify(reply)).toContain("There is no closet");
  });
});
