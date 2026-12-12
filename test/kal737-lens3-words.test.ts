import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { labeling } from "../src/document/front-data.ts";
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";
import { lensChecks } from "../src/document/systems/lens-check.ts";
import type { SystemHost } from "../src/document/systems/host.ts";

/**
 * KAL-737, from blind test 04 round 3 (Amity): Bethany has a LENS-2, Orange a LENS-3. Orange's riser said
 * "To LENS-2", the Legend's labeling key read "LENS LENS-2", and the police warning called it "this LENS-2 job".
 */
let root = "";
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = "";
});

async function twoSchools(): Promise<PlotDocument> {
  const name = "Amity";
  root = mkdtempSync(path.join(tmpdir(), "plot-737-"));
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
    const head = building === "Orange" ? ["--block", "LENS-3", "--model", "LENSBASE3A"] : ["--block", "LENS-2"];
    await ok("device", "add", name, ...head, "--sheet", sheet, "--at", "18.9,6.8", "--typical", "X12");
    await ok("device", "add", name, "--block", "ST-I", "--sheet", sheet, "--at", "10,10");
    await ok("device", "add", name, "--block", "LDS", "--sheet", sheet, "--at", "11,10");
  }
  return parsePlot(readFileSync(path.join(root, name, `${name}.plt`), "utf8"));
}

describe("KAL-737: a LENS-3 reads as LENS-3 beside a LENS-2 school", () => {
  it("each school's riser names its own head end", async () => {
    const doc = await twoSchools();
    const model = buildRiserModel(doc as unknown as RiserHost);
    const lines = (building: string) =>
      model.closets.filter((info) => info.closet.building === building).flatMap((info) => (info.direct ?? []).flatMap((run) => run.lines)).join(" | ");
    expect(lines("Orange")).toContain("LENS-3");
    expect(lines("Orange")).not.toContain("LENS-2");
    expect(lines("Bethany")).toContain("LENS-2");
  });

  it("the labeling key names what both Blocks are, not the first one", async () => {
    const doc = await twoSchools();
    const types = Object.fromEntries((labeling(doc as never)?.types ?? []).map((t) => [t.code, t.meaning]));
    expect(types["LENS"]).toBeDefined();
    expect(types["LENS"]).not.toBe("LENS-2");
  });

  it("the police warning names both head ends", async () => {
    const doc = await twoSchools();
    const text = lensChecks(doc as unknown as SystemHost).map((f) => f.text).join("\n");
    expect(text).toMatch(/Only the dialer calls police on this LENS-2 and LENS-3 job/);
  });
});
