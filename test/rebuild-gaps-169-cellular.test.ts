import path from "node:path";
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { abbreviationsFor, legendRows } from "../src/document/front-data.ts";
import { deviceSymbol, parseSymbolKey } from "../src/document/plan-symbols.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { boosterRuns } from "../src/document/systems/cellular.ts";
import { ROOF_FLOOR } from "../src/document/floor-label.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import type { PlotDocument } from "../src/document/model.ts";

/**
 * Hub job 169 (Black Horse Pike, a WilsonPro cellular booster), gaps 5 and 6. Gap 5: the amplifier and the three
 * antenna kinds draw their own symbols and Legend words from their Typicals, with no hand fix. Gap 6: a closet
 * that holds only a booster draws its head end on the riser and no patch panel or switch, the wall draws the
 * amplifier and its UPS, and the incoming count is the head end's legs plus its donor runs.
 * The Typicals are the job's own M1 (Enterprise 4330 head end), M4 (dome), M6 (panel) and M8 (low-profile dome).
 */

const FIX = path.resolve("test/fixtures/cellular-169");
const { ok, root } = useJob(async (cli) => {
  for (const m of [1, 4, 6, 8]) await cli.ok("typical", "new", JOB, "--kind", "misc", "--wiring", path.join(FIX, `m${m}.json`));
  // Plain Block names, so the words come from the Typicals, not the names.
  await cli.ok("block", "add", JOB, "--name", "BDA", "--figure", "equipment", "--prefix", "WP", "--category", "Cellular", "--typical", "M1");
  await cli.ok("block", "add", JOB, "--name", "ANT", "--figure", "repeater", "--prefix", "ANT", "--category", "Cellular", "--typical", "M4");
  await cli.ok("block", "add", JOB, "--name", "PAN", "--figure", "repeater", "--prefix", "PAN", "--category", "Cellular", "--typical", "M6");
  await cli.ok("block", "add", JOB, "--name", "LPA", "--figure", "repeater", "--prefix", "LPA", "--category", "Cellular", "--typical", "M8");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "IDF B", "--backbone", "none");
  const row = (block: string, sheet: string, at: string, typical: string) => ({ block, sheet, at, typical, closet: "IDF B" });
  const rows = [
    row("BDA", "B01", "4,4", "M1"),
    row("ANT", "B01", "8,4", "M4"), row("ANT", "B01", "10,4", "M4"), row("ANT", "B01", "12,4", "M4"),
    row("PAN", "B01", "14,6", "M6"),
    row("LPA", "B02", "8,8", "M8"), row("LPA", "B02", "10,8", "M8"),
  ];
  const file = path.join(cli.root(), "rows.json");
  writeFileSync(file, JSON.stringify(rows));
  await cli.ok("device", "add", JOB, "--from", file);
});

const doc = (): PlotDocument => readPlot(path.join(root(), FILE)).document as PlotDocument;

describe("gap 5: cellular symbols and Legend words from the Typicals", () => {
  it("draws the amplifier boxed and the three antenna kinds apart", async () => {
    const d = doc();
    const symbolOf = (prefix: string) => {
      const device = d.devices.find((one) => one.name.startsWith(prefix))!;
      const block = d.stencil.blocks.find((one) => one.id === device.blockId)!;
      return parseSymbolKey(deviceSymbol(d as never, device, block)).id;
    };
    expect(symbolOf("WP")).toBe("booster");
    expect(symbolOf("ANT")).toBe("antennaDome");
    expect(symbolOf("PAN")).toBe("antennaPanel");
    expect(symbolOf("LPA")).toBe("antennaLowProfile");
  });

  it("names each row in plain words and spells out WP", async () => {
    const d = doc();
    const names = new Map(legendRows(d as never).map((row) => [d.stencil.blocks.find((b) => b.id === row.blockId)?.name, row.name.toLowerCase()]));
    expect(names.get("BDA")).toBe("cell signal amplifier");
    expect(names.get("ANT")).toBe("ceiling dome antenna");
    expect(names.get("PAN")).toBe("wall panel antenna");
    expect(names.get("LPA")).toBe("low-profile dome antenna");
    const wp = abbreviationsFor(d as never).find((row) => row.code === "WP");
    expect(wp?.meaning.toLowerCase()).toBe("cell signal amplifier");
  });
});

describe("gap 6: a booster's closet on the riser and the wall", () => {
  it("draws the head end fed by its four legs, and no patch panel or switch", async () => {
    const model = buildRiserModel(doc() as never);
    const closet = model.closets.find((one) => one.closet.name === "IDF B")!;
    expect(closet.closet.contents).toEqual([]);
    expect(closet.headEnd).toEqual([]);
    expect(closet.direct?.map((run) => run.code)).toEqual(["(4) J2"]);
    expect(closet.direct?.[0]?.lines[0]).toMatch(/^WP-1-\d+ \(M1\)$/);
    const groups = model.groups.filter((group) => group.system === "cellular");
    expect(groups.map((group) => group.head).sort()).toEqual(["To Antennas (Typ. of 2):", "To Antennas (Typ. of 4):"]);
    // Floor 2 takes one leg; the closet's own floor the other three.
    expect(groups.map((group) => group.cableText).sort()).toEqual(["(1) J2", "(3) J2"]);
  });

  it("puts the amplifier and its UPS on the wall and counts legs plus donors coming in", async () => {
    const d = doc();
    const closets = closetsOf(d as never);
    const gear = closetGear(d as never, closets.find((one) => one.name === "IDF B")!, closets.length, closets);
    expect(gear.wall.map((item) => item.kind)).toEqual(expect.arrayContaining(["booster"]));
    expect(gear.wall.some((item) => /^UPS-1$/.test(item.tag))).toBe(true);
    expect(gear.runs).toEqual([{ code: "J2", count: 6 }]);
    expect(gear.rack?.items.some((item) => item.kind === "networkSwitch") ?? false).toBe(false);
  });
});

describe("gap 6: legs out of a whole-system head end", () => {
  it("counts a port cabled to a tap in the building, uncapped when the Typical holds its own domes", () => {
    const typical = { wiring: {
      parts: [{ id: "DON", kind: "donorAntenna" }, { id: "SP", kind: "surgeProtector" }, { id: "AMP", kind: "amplifier" }, { id: "TAP", kind: "splitter" }, { id: "DM1", kind: "serverAntenna" }],
      cables: [{ from: "DON", plugTo: "SP", code: "J2" }, { from: "SP", plugTo: "AMP", code: "J2" }, { from: "AMP", plugTo: "TAP", code: "J2" }, { from: "TAP", plugTo: "DM1", code: "J2" }, { plugTo: "AMP", code: "A1" }],
    } };
    expect(boosterRuns(typical as never, 0)).toEqual({ legs: 1, donors: 1, code: "J2", donorCode: "J2" });
  });
});

describe("the head end's donor antennas on the riser (KAL-709)", () => {
  it("hang on the Roof level of its closet once placed on the roof plan, on the donor coax", async () => {
    ok("sheet", "add", JOB, "--section", "B", "--name", "Roof Plan", "--floor", "R");
    const head = doc().devices.find((one) => one.name.startsWith("WP"))!.name;
    ok("device", "part", JOB, head, "DON", "--sheet", "B03", "--at", "6,6", "--aim", "E");
    ok("device", "part", JOB, head, "DON2", "--sheet", "B03", "--at", "9,6", "--aim", "W");
    const model = buildRiserModel(doc() as never);
    const donors = model.groups.filter((group) => group.key.startsWith("donors|"));
    expect(donors.map((group) => [group.floor, group.head, group.tags, group.cableText])).toEqual([[ROOF_FLOOR, "To Donor Antennas (Typ. of 2):", "EXT-1, EXT-2", expect.stringMatching(/^\(2\) J\d$/)]]);
    expect(model.buildings.flatMap((building) => building.floors)).toContain(ROOF_FLOOR);
  });
});
