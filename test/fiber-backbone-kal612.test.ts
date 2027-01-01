import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { fiberBuyFeet, FIBER_ENDS_FT } from "../src/document/set-schedules/fiber-backbone.ts";
import { fiberEndParts } from "../src/document/set-schedules/fiber-parts.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { legendItems } from "../src/document/front-layout-legend.ts";
import { CONDUIT_IN, JHOOK_IN } from "../src/document/pathway-scene.ts";
import { rackChoiceOfModel } from "../src/document/wall-fields/catalog.ts";

/**
 * Blind test set 5, job 03 (Linde Keasbey): one new 6-strand fiber backbone between two closets, J-hooks through a
 * warehouse, a new wall rack and fiber enclosure at each end, the switches by others. EDC's Fiber Optic Calculator
 * (Linde 7/31/25, Trenton McKnight 6/11/26) is the answer for the feet, the parts and the hours.
 */

describe("fiber feet and parts, as EDC's calculator counts them", () => {
  it("buys the run over 85 percent, in 50 ft steps", () => {
    // Linde: 350 ft bought for a 298 ft average run; Trenton: 350 ft for two 149 ft runs.
    expect(fiberBuyFeet(298)).toBe(350);
    expect(fiberBuyFeet(297.5)).toBe(350);
    expect(fiberBuyFeet(260)).toBe(350);
    expect(fiberBuyFeet(300)).toBe(400);
    expect(fiberBuyFeet(0)).toBe(0);
    expect(FIBER_ENDS_FT).toBe(30);
  });

  it("ends six strands on SC plates and twelve on LC plates, with real part numbers", () => {
    const six = fiberEndParts({ strands: 6, mode: "Multimode", count: 1 });
    expect(six.map((part) => [part.item, part.model, part.qty])).toEqual([
      ["Fiber Connector", "49991-LSC", 12],
      ["Fiber Adapter Panel", "5FUHD-6QC", 2],
      ["Fiber Patch Cord", "5LDCL-M03", 2],
      ["Fiber Test", "Service", 1],
    ]);
    const twelve = fiberEndParts({ strands: 12, mode: "Single Mode", count: 2 });
    expect(twelve.map((part) => [part.model, part.qty])).toEqual([
      ["49991-SLC", 48],
      ["5FUHD-SLL", 4],
      ["UPDLC-S03", 4],
      ["Service", 2],
    ]);
  });

  it("reads a scope's rack part number as the rack size", () => {
    expect(rackChoiceOfModel("MA-EWR-10-17SD")).toBe("10");
    expect(rackChoiceOfModel("EWR-10-17SD")).toBe("10");
    expect(rackChoiceOfModel("EWR-8-17SD")).toBe("6");
    expect(rackChoiceOfModel("EGAV-PRE6U600D")).toBe("6e");
    expect(rackChoiceOfModel("C9200-24P")).toBeNull();
  });

  it("draws a J-hook route at a conduit's weight", () => {
    expect(JHOOK_IN).toBeGreaterThanOrEqual(CONDUIT_IN);
  });

  it("keys the routes the plans draw in the Legend, with no Devices placed", () => {
    const items = legendItems({ symbols: [], abbreviations: [], labeling: null, cables: [], typicals: [], pathways: ["jHooks", "tray"] }, 0, 30, 20);
    const words = items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toEqual(expect.arrayContaining(["Pathways", "J-hooks", "Cable tray"]));
    expect(items.filter((item) => item.kind === "rule").length).toBeGreaterThan(2);
  });
});

describe("a new fiber backbone between two closets, from the command line", () => {
  let root = "";
  const was = process.env.PLOT_NIGHTLY;
  const plot = async (...argv: string[]): Promise<Record<string, unknown>> => {
    const reply = await runCommand(root, argv);
    if (!reply.ok) throw new Error(reply.error);
    return reply.result as Record<string, unknown>;
  };
  const doc = (): PlotDocument => {
    const file = readdirSync(path.join(root, "Fiber")).find((name) => name.endsWith(".plt"))!;
    return parsePlot(readFileSync(path.join(root, "Fiber", file), "utf8"));
  };
  const rows = async (schedule: string): Promise<Record<string, string>[]> => {
    const shown = (await plot("schedule", "show", "Fiber", schedule)) as { groups: { rows: { cells: Record<string, string> }[] }[] };
    return shown.groups.flatMap((group) => group.rows.map((row) => row.cells));
  };

  beforeAll(async () => {
    process.env.PLOT_NIGHTLY = "1";
    root = mkdtempSync(path.join(tmpdir(), "plot-fiber-"));
    mkdirSync(path.join(root, "Fiber"));
    await plot("job", "new", "Fiber", "--name", "Fiber");
    await plot("sheet", "plan", "Fiber", "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"), "--printed", "1/16\" = 1'-0\"");
    await plot("closet", "add", "Fiber", "--floor", "1", "--name", "IDF 1", "--wall", "existing", "--backbone", "none");
    await plot("closet", "add", "Fiber", "--floor", "1", "--name", "IDF 2", "--wall", "existing", "--backbone", "new");
    await plot("riser", "backbone", "edit", "Fiber", "--from", "IDF 2", "--to", "IDF 1", "--cables", "N1");
    await plot("closet", "spot", "Fiber", "IDF 1", "--sheet", "B01", "--at", "4,4");
    await plot("closet", "spot", "Fiber", "IDF 2", "--sheet", "B01", "--at", "20,12");
    await plot("pathway", "add", "Fiber", "--sheet", "B01", "--kind", "jHooks", "--points", "20,12 20,4 4,4", "--spacing", "5");
    await plot("closet", "wall", "Fiber", "IDF 1", "--network", "others", "--rack", "10");
    await plot("closet", "wall", "Fiber", "IDF 2", "--network", "others", "--rack", "6");
    // The owner's network, EDC's racks (Linde's scope: the switches move into the new racks).
    await plot("gear", "set", "Fiber", "IDF 1", "RACK-1-01", "--by", "edc");
    await plot("gear", "set", "Fiber", "IDF 2", "RACK-1-02", "--by", "edc");
  }, 180_000);

  afterAll(() => {
    if (was === undefined) delete process.env.PLOT_NIGHTLY;
    else process.env.PLOT_NIGHTLY = was;
    rmSync(root, { recursive: true, force: true });
  });

  it("takes the drawn J-hook route, plus a drop and a service loop at each end", async () => {
    const listed = (await plot("pathway", "list", "Fiber")) as { pathways: { lengthFt?: number; length?: string }[] };
    const route = JSON.stringify(listed);
    const feet = Number(/"(?:lengthFt|feet)":\s*([\d.]+)/.exec(route)?.[1] ?? /([\d.]+) ft/.exec(route)?.[1]);
    expect(feet).toBeGreaterThan(0);
    const bb = (await rows("cable")).find((row) => row["Cable Tag"] === "BB-01")!;
    expect(bb.Pathway).toBe("J-hooks, B01/1");
    const run = Number(/(\d+) ft/.exec(bb.Length!)![1]);
    expect(Math.abs(run - (feet + 30))).toBeLessThanOrEqual(1);
  });

  it("buys the fiber in EDC's lengths, with its ends, cords and test", async () => {
    const bom = await rows("bom");
    const cable = bom.find((row) => row.Item === "N1")!;
    const run = Number(/(\d+) ft/.exec((await rows("cable")).find((row) => row["Cable Tag"] === "BB-01")!.Length!)![1]);
    expect(cable.Where).toContain(`order ${fiberBuyFeet(run)} ft`);
    const parts = Object.fromEntries(bom.filter((row) => /^Fiber /.test(row.Item!)).map((row) => [row.Item, row["Part Number"]]));
    expect(parts).toEqual({ "Fiber Enclosure": "5R1UD-S12", "Fiber Connector": "49991-LSC", "Fiber Adapter Panel": "5FUHD-6QC", "Fiber Patch Cord": "5LDCL-M03", "Fiber Test": "Service" });
    const racks = bom.filter((row) => /^RACK/.test(row.Item!)).map((row) => row["Part Number"]).sort();
    expect(racks).toEqual(["EGAV-PRE6U600D", "EWR-10-17SD"]); // --rack 6 buys the true 6U, Hillsdale Verkada calculator 3.7 row 46 (owner OK 2026-12-02)
  });

  it("prices the run, the ends, the enclosures, the racks and the test in Plot Nightly", async () => {
    const labor = (await plot("labor", "show", "Fiber")) as { hours: number; noRate: unknown[]; lines: { rate: string; qty: number }[] };
    const rates = labor.lines.map((line) => line.rate);
    expect(rates).toEqual(expect.arrayContaining(["fiber.setup", "fiber.run", "fiber.connector", "fiber.enclosure.rack", "fiber.test", "cabling.rack"]));
    expect(labor.lines.find((line) => line.rate === "fiber.connector")!.qty).toBe(12);
    expect(labor.lines.find((line) => line.rate === "cabling.rack")!.qty).toBe(2);
    expect(labor.noRate).toEqual([]);
    expect(Number.isInteger(labor.hours - labor.lines.filter((line) => line.rate === "cabling.rack").reduce((s, line) => s + line.qty * 2, 0))).toBe(true);
  });

  it("warns when the fiber's jacket is not plenum", async () => {
    const warned = ((await plot("job", "issue", "Fiber")).warnings ?? []) as string[];
    expect(warned.some((line) => /N1 runs from IDF 2 to IDF 1 inside one building, but its jacket is .*not plenum/.test(line))).toBe(true);
  });

  it("draws the fiber enclosure on the riser, not a CAT 6 patch panel", () => {
    const model = buildRiserModel(doc() as never);
    for (const one of model.closets) {
      expect(one.closet.contents.join(" | ")).toContain("FE (N1)");
      expect(one.closet.contents.join(" | ")).not.toMatch(/PP \(C6\)|Patch Cords/);
    }
  });

  it("draws the rack elevation alone where the wall stays as it is", () => {
    const entries = wallFieldPlan(doc() as never).entries.map((entry) => [entry.kind, entry.title]);
    expect(entries).toEqual([
      ["rack", "Rack Elevation IDF 1"],
      ["rack", "Rack Elevation IDF 2"],
    ]);
  });

  it("buys a scope's rack by its part number and stands it on the floor", async () => {
    const six = await runCommand(root, ["closet", "wall", "Fiber", "IDF 2", "--rack", "6"]);
    expect(JSON.stringify(six)).toContain("EGAV-PRE6U600D");
    await plot("gear", "set", "Fiber", "IDF 2", "RACK-1-02", "--model", "MA-EWR-10-17SD");
    await plot("gear", "set", "Fiber", "IDF 2", "RACK-1-02", "--stand", "floor");
    const gear = (await plot("gear", "list", "Fiber", "IDF 2")) as unknown;
    const text = JSON.stringify(gear);
    expect(text).toContain("EWR-10-17SD");
    expect(text).toMatch(/"yourChanges":\s*\[[^\]]*"stand"/);
    const rack = wallFieldPlan(doc() as never).gear.find((one) => one.closet.name === "IDF 2")!.rack!;
    expect(rack.onWall).toBe(false);
    const refused = await runCommand(root, ["gear", "set", "Fiber", "IDF 2", "FE-1", "--stand", "floor"]);
    expect(refused.ok).toBe(false);
  });
});
