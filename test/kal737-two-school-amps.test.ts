import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Amity (blind test 04 round 3 gap 10, KAL-737): two schools, each with a Nyquist head end and two amplifiers in its
 * own MDF, and the same commands. Bethany's amplifiers landed on its head end's TL-SG1016PE (ports 7 and 8), Orange's
 * on the closet switch: the amplifier looked for the job's first head end, found Bethany's, and turned away from it.
 */
let root = "";
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = "";
});

describe("two schools land their amplifiers alike (KAL-737)", () => {
  it("each school's amplifiers go on its own head end's switch", async () => {
    const name = "Amity";
    root = mkdtempSync(path.join(tmpdir(), "plot-737-amps-"));
    const ok = async (...argv: string[]) => {
      const reply = (await runCommand(root, argv)) as any;
      expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
      return reply.result;
    };
    await ok("job", "new", name, "--name", name);
    await ok("sheet", "add", name, "--section", "B", "--floor", "1");
    for (const [sheet, building] of [["B01", "Bethany"], ["B02", "Orange"]] as const) {
      await ok("sheet", "building", name, sheet, "--building", building);
      await ok("sheet", "own-site", name, sheet);
    }
    await ok("riser", "sites", name, "separate");
    for (const [sheet, building] of [["B01", "Bethany"], ["B02", "Orange"]] as const) {
      await ok("closet", "add", name, "--floor", "1", "--building", building, "--name", "MDF");
      await ok("closet", "spot", name, `MDF, ${building}`, "--sheet", sheet, "--at", "18,7");
      await ok("device", "add", name, "--block", "PA", "--sheet", sheet, "--at", "18.5,7");
      await ok("device", "add", name, "--block", "AMP", "--sheet", sheet, "--at", "18.5,7.5", "--zone", "1, 2");
      await ok("device", "add", name, "--block", "SPK", "--sheet", sheet, "--at", "10,10", "--zone", "1");
    }
    await ok("closet", "land-all", name);
    const table = await ok("schedule", "show", name, "cable");
    const amps = (table.groups as { rows: { cells: Record<string, string> }[] }[])
      .flatMap((group) => group.rows.map((row) => row.cells))
      .filter((cells) => cells["From"]!.startsWith("AMP") && cells["Cable"] === "A1")
      .map((cells) => `${cells["Building"]}: ${cells["To"]}`)
      .sort();
    expect(amps).toEqual(["Bethany: PA-1-01 TL-SG1016PE port 7", "Orange: PA-1-01 TL-SG1016PE port 7"]);
  });
});
