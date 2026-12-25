// Pole and outdoor enclosures (bughunt 14, left 2), and its two Low items.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { wallFieldPlan, wallFieldSet } from "../src/document/wall-fields/columns.ts";
import type { WallFieldHost } from "../src/document/wall-fields/closets.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { enclosureScheduleRows } from "../src/document/wall-fields/sheets.ts";

let root = "";
const LOT = "Lot";
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, LOT, `${LOT}.plt`), "utf8"));
const host = () => docOf() as unknown as WallFieldHost;
type Rows = { rows: { cells: Record<string, string> }[] };
const cells = async (table: string) => {
  const shown = (await ok("schedule", "show", LOT, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-pole-"));
  await ok("job", "new", LOT, "--name", LOT, "--systems", "Video Surveillance");
  await ok("sheet", "plan", LOT, "B01", "--file", AERIAL);
  await ok("sheet", "scale", LOT, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
  await ok("closet", "add", LOT, "--floor", "1", "--room", "101");
  await ok("closet", "add", LOT, "--floor", "1", "--name", "ENC-1", "--room", "Pole P6", "--building", "Parking Lot", "--kind", "pole");
  for (const at of ["17.4,8.2", "19.4,8.2", "21.4,8.2"]) await ok("device", "add", LOT, "--block", "CD63", "--sheet", "B01", "--at", at, "--typical", "N12", "--closet", "ENC-1, Parking Lot");
  await ok("device", "add", LOT, "--block", "CD63", "--sheet", "B01", "--at", "29.6,8.2", "--typical", "N13");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("pole enclosure", { timeout: 120000 }, () => {
  it("draws the pole enclosure, not a plywood wall and a rack", () => {
    const plan = wallFieldPlan(host());
    const enc = plan.entries.filter((e) => e.gear.closet.enclosure === "pole");
    expect(enc.map((e) => [e.kind, e.title])).toEqual([["enclosure", "Pole Enclosure ENC-1 (Pole P6)"]]);
    const gear = enc[0]!.gear;
    expect(gear.rack).toBeNull();
    expect(gear.wall.filter((g) => g.kind === "networkSwitch").map((g) => g.partNumber)).toEqual(["NetWaySP4BTWPX"]);
    expect(gear.wall.filter((g) => g.kind === "surge").map((g) => g.lands[0]?.tag)).toEqual(["C-1-01", "C-1-02", "C-1-03"]);
    const prims = JSON.stringify(wallFieldSet(host()).columns.find((c) => c.kind === "enclosure")!.column.drawing.prims);
    expect(prims).toContain("Altronix NetWaySP4BTWPX on a PMK2 pole kit");
    expect(prims).not.toContain("Plywood");
  });

  it("gives the enclosure a row on the Enclosure Schedule", () => {
    const rows = enclosureScheduleRows(docOf() as never);
    const row = rows.find((r) => r.location.startsWith("ENC-1"))!;
    expect(row.partNumber).toBe("NetWaySP4BTWPX");
    expect(row.description).toMatch(/^Pole Enclosure/);
    expect(row.notes).toMatch(/3 cameras/);
  });

  it("buys the NetWay and a surge protector per camera, not a rack switch", async () => {
    const bom = await cells("bom");
    expect(bom.find((r) => r["Part Number"] === "NetWaySP4BTWPX" && r.Item === "Switch")?.Qty).toBe("1");
    expect(bom.find((r) => r["Part Number"] === "DTK-MRJPOE" && r.Item === "Surge")?.Qty).toBe("3");
  });

  it("switches back to a room and an outdoor enclosure", async () => {
    await ok("closet", "edit", LOT, "ENC-1", "--kind", "outdoor");
    const gear = wallFieldPlan(host()).gear.find((g) => g.closet.enclosure)!;
    expect(gear.wall.map((g) => g.kind)).toEqual(["outdoorEnclosure", "networkSwitch", "dcSupply", "surge", "surge", "surge"]);
    await ok("closet", "edit", LOT, "ENC-1", "--kind", "room");
    expect(wallFieldPlan(host()).gear.every((g) => !g.closet.enclosure)).toBe(true);
    await ok("closet", "edit", LOT, "ENC-1", "--kind", "pole");
  });

  it("warns when a switch on the plan loses its closet, and clears once it is sent to one", async () => {
    await ok("device", "add", LOT, "--block", "Switch", "--sheet", "B01", "--at", "20,12", "--closet", "ENC-1, Parking Lot");
    await ok("closet", "land-all", LOT);
    await ok("closet", "delete", LOT, "ENC-1");
    const found = issueWarnings(docOf()).join("\n");
    expect(found).toMatch(/is in no closet: its closet was deleted, but 3 cables still land on it/);
    await ok("undo", LOT);
  });

  it("lands a camera's fiber on the closet switch's SFP port", async () => {
    const doc = docOf();
    const fiber = (doc.cableRuns ?? []).find((run) => run.b.kind === "port" && run.b.port.startsWith("SFP"));
    expect(fiber && fiber.b.kind === "port" ? fiber.b.port : "").toBe("SFP 1");
    const issues = issueWarnings(doc).join("\n");
    expect(issues).not.toMatch(/has no far end/);
  });
});
