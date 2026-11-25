import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { closetsOf, closetTagPoint } from "../src/document/links/types.ts";

/**
 * Blind test set 5, job 03 round 2 (Linde Keasbey), gap 4: `closet edit --room` with a longer room widened the closet's
 * tag from its left, its middle moved 12 ft, and the backbone dropped its J-hook route for an estimate with no word.
 * The tag now grows about its middle, and a backbone that loses its route says so in the reply and in Issue.
 */
describe("a drawn backbone route stays tied to its closet's spot", () => {
  let root = "";
  const was = process.env.PLOT_NIGHTLY;
  const plot = async (...argv: string[]): Promise<Record<string, unknown>> => {
    const reply = await runCommand(root, argv);
    if (!reply.ok) throw new Error(reply.error);
    return reply.result as Record<string, unknown>;
  };
  const doc = (): PlotDocument => {
    const file = readdirSync(path.join(root, "Route")).find((name) => name.endsWith(".plt"))!;
    return parsePlot(readFileSync(path.join(root, "Route", file), "utf8"));
  };
  const tag = (name: string) => {
    const d = doc();
    const closet = closetsOf(d).find((one) => one.name === name)!;
    const sheet = d.sections.flatMap((section) => section.sheets).find((one) => one.id === closet.spot!.sheetId)!;
    const shape = sheet.shapes.find((one) => one.id === closet.spot!.shapeId)!;
    return { id: shape.id, at: closetTagPoint(shape)! };
  };
  const bb = async (): Promise<Record<string, string>> => {
    const shown = (await plot("schedule", "show", "Route", "cable")) as { groups: { rows: { cells: Record<string, string> }[] }[] };
    return shown.groups.flatMap((group) => group.rows.map((row) => row.cells)).find((row) => row["Cable Tag"] === "BB-01")!;
  };

  const checkFailing = async (): Promise<string[]> => {
    const checked = (await plot("job", "check", "Route")) as { checks: { issue: { failing?: string[] } } };
    return checked.checks.issue.failing ?? [];
  };

  beforeAll(async () => {
    process.env.PLOT_NIGHTLY = "1";
    root = mkdtempSync(path.join(tmpdir(), "plot-route-hold-"));
    mkdirSync(path.join(root, "Route"));
    await plot("job", "new", "Route", "--name", "Route");
    await plot("sheet", "plan", "Route", "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"), "--printed", "1/16\" = 1'-0\"");
    await plot("closet", "add", "Route", "--floor", "1", "--name", "IDF 1", "--room", "Front Office", "--wall", "existing", "--backbone", "none");
    await plot("closet", "add", "Route", "--floor", "1", "--name", "IDF 2", "--wall", "existing", "--backbone", "new");
    await plot("riser", "backbone", "edit", "Route", "--from", "IDF 2", "--to", "IDF 1", "--cables", "N1");
    await plot("closet", "spot", "Route", "IDF 1", "--sheet", "B01", "--at", "4,4");
    await plot("closet", "spot", "Route", "IDF 2", "--sheet", "B01", "--at", "20,12");
    await plot("pathway", "add", "Route", "--sheet", "B01", "--kind", "jHooks", "--points", "20,12 20,4 4,4", "--spacing", "5");
  }, 180_000);

  afterAll(() => {
    if (was === undefined) delete process.env.PLOT_NIGHTLY;
    else process.env.PLOT_NIGHTLY = was;
    rmSync(root, { recursive: true, force: true });
  });

  it("keeps the tag's spot, and the route, when a longer room widens the tag", async () => {
    expect((await bb()).Pathway).toBe("J-hooks, B01/1");
    const before = tag("IDF 1").at;
    const reply = await plot("closet", "edit", "Route", "IDF 1", "--room", "Office by Front Entrance, North Side");
    const after = tag("IDF 1").at;
    expect(after.xIn).toBeCloseTo(before.xIn, 6);
    expect(after.yIn).toBeCloseTo(before.yIn, 6);
    expect((await bb()).Pathway).toBe("J-hooks, B01/1");
    expect(reply.warnings).toBeUndefined();
  });

  it("says so when a step moves the tag off the route, and Issue fails on it", async () => {
    // About 15 ft at 1/16" = 1'-0": past the 5 ft a route's end may miss by, inside the 30 ft that still reads as meant.
    const moved = await plot("shape", "move", "Route", tag("IDF 1").id, "--by", "0,0.45");
    const warned = (moved.warnings ?? []) as string[];
    expect(warned).toHaveLength(1);
    expect(warned[0]).toMatch(/^The backbone from IDF 2 to IDF 1 no longer meets its drawn route, so the Cable Schedule now prints an estimate\./);
    expect((await bb()).Pathway).toBe("Backbone, estimate");
    const failing = await checkFailing();
    const line = failing.find((one) => /ends \d+ ft from IDF 1's tag/.test(one));
    expect(line).toMatch(/^The route drawn on B01 from IDF 2 to IDF 1 ends \d+ ft from IDF 1's tag, so the backbone's length is an estimate/);
    expect(line).toContain('plot closet spot <job> "IDF 1" --sheet B01 --at x,y');
  });

  it("takes the route again once the tag is back on its end, with no warning", async () => {
    const back = await plot("closet", "spot", "Route", "IDF 1", "--sheet", "B01", "--at", "4,4");
    expect(back.warnings).toBeUndefined();
    expect((await bb()).Pathway).toBe("J-hooks, B01/1");
    expect((await checkFailing()).some((one) => /from IDF 1's tag/.test(one))).toBe(false);
  });
});
