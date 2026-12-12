// Bughunt 14: a renovation and a cameras-only parking lot (docs/ui/build-v4/BUGHUNT-14.md).
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import type { WallFieldHost } from "../src/document/wall-fields/closets.ts";
import { riserSheets } from "./riser-helpers.ts";
import { devicesLandedOn, landedOnWords } from "../src/document/landed-on.ts";
import { renderDeleteDialogHtml } from "../src/sheet/stencil.ts";

let root = "";
const RENO = "Reno";
const LOT = "Lot";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
type Rows = { rows: { cells: Record<string, string> }[] };
const cells = async (job: string, table: string) => {
  const shown = (await ok("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh14-"));
  await ok("job", "new", RENO, "--name", RENO);
  await ok("sheet", "plan", RENO, "B01", "--file", PLAN);
  await ok("closet", "add", RENO, "--floor", "1", "--room", "Storage");
  await ok("device", "add", RENO, "--block", "C", "--sheet", "B01", "--at", "16,13", "--at", "15,9");
  await ok("device", "add", RENO, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6");
  await ok("device", "add", RENO, "--block", "CR", "--sheet", "B01", "--at", "16.6,16", "--door", "101");
  await ok("closet", "land-all", RENO);

  await ok("job", "new", LOT, "--name", LOT, "--systems", "Video Surveillance");
  await ok("sheet", "plan", LOT, "B01", "--file", AERIAL);
  await ok("sheet", "scale", LOT, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
  await ok("closet", "add", LOT, "--floor", "1", "--room", "101");
  await ok("closet", "add", LOT, "--floor", "1", "--name", "ENC-1", "--room", "Pole P6", "--building", "Parking Lot");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 14", { timeout: 120000 }, () => {
  it("lets a site job use EDC's pole cameras, and prints them on a pole", async () => {
    const added = await ok("device", "add", LOT, "--block", "CD63", "--sheet", "B01", "--at", "17.4,8.2", "--typical", "N12", "--closet", "ENC-1, Parking Lot");
    expect(added.changes.added).toContain("Typical N12");
    await ok("device", "add", LOT, "--block", "CB63-E", "--sheet", "B01", "--at", "21.4,17.6", "--typical", "Q3");
    await ok("device", "add", LOT, "--block", "CD63", "--sheet", "B01", "--at", "29.6,8.2", "--typical", "N13");
    const rows = await cells(LOT, "camera");
    expect(rows.length).toBe(3);
    for (const row of rows) {
      expect([row.Surface, row["Ceiling Type"], row["Wall Type"], row.Installation]).toEqual(["Pole", "N/A", "N/A", "Pole"]);
    }
  });

  it("shows the lot's cameras coming into the pole enclosure on the riser", async () => {
    await ok("closet", "land-all", LOT);
    const doc = docOf(LOT);
    const words = riserSheets(doc).map((sheet) => riserItemsForSheet(doc, sheet).flatMap((item) => (item.kind === "text" ? [item.text] : [])));
    // One-closet buildings share a riser Sheet, each under its name (riser-pages.ts sharedPage).
    const lot = words.find((page) => page.includes("ENC-1 (Pole P6)") && !page.includes("Backbone cables between closets"))!;
    expect(lot).toContain("(1) A7");
    expect(lot).toContain("To Main Building");
  });

  it("lists gear by others in an existing closet as by others, not EDC's", async () => {
    await ok("closet", "wall", RENO, "MDF", "--wall", "existing", "--network", "others");
    const prims = JSON.stringify(wallFieldSet(docOf(RENO) as unknown as WallFieldHost).columns.map((c) => c.column.drawing.prims));
    expect(prims).not.toContain("EDC equipment to fit");
    expect(prims).toContain("Equipment to fit");
    expect(prims).toMatch(/Rack space: \dU for [^"]*SW-MDF[^"]*\(by others\)/);
  });

  it("takes a closet's own switch with it, so its cables wait to land again", async () => {
    await ok("closet", "delete", RENO, "MDF");
    // The cameras' runs; the New ACP's own A1 network run (Isaiah's St Leos gap S30-2) is not on the closet switch yet.
    const runs = (await cells(RENO, "cable")).filter((row) => row.Cable === "A1" && !Object.values(row).some((v) => /^ACP-/.test(v)));
    expect(runs.length).toBe(2);
    for (const row of runs) expect(row.To).not.toMatch(/SW-MDF/);
    await ok("undo", RENO);
    // The two cameras and the panel's own A1: landed, its row stays on the Cable Schedule (Nov 9 walk).
    expect((await cells(RENO, "cable")).filter((row) => /SW-MDF port/.test(row.To ?? "")).length).toBe(3);
  });

  it("says which doors land on a panel before he deletes it", async () => {
    const doc = docOf(RENO);
    const acp = doc.devices.find((device) => device.name === "ACP-1-01")!;
    const words = landedOnWords(devicesLandedOn(doc, [acp.id]), false);
    expect(words).toBe("CR-1-01 lands on it. Its cable waits to land again.");
    expect(renderDeleteDialogHtml({ name: "ACP-1-01", mode: "gap", landed: words })).toContain(words);
    const camera = doc.devices.find((device) => device.name === "C-1-01")!;
    expect(landedOnWords(devicesLandedOn(doc, [camera.id]), false)).toBe("");
  });

  it("leaves an existing panel marked by others out of what EDC buys", async () => {
    const board = async () => (await cells(RENO, "bom")).find((row) => row.Item === "Board")!.Description;
    expect(await board()).not.toMatch(/by others/);
    await ok("gear", "set", RENO, "MDF", "ACP-1-01", "--by", "others");
    expect(await board()).toMatch(/\(by others\)$/);
    expect((await cells(RENO, "enclosure"))[0]!.Notes).toMatch(/By others/);
  });

  it("names two buildings' MDF switches apart, and lists closet names with commas clearly", async () => {
    await ok("closet", "edit", LOT, "ENC-1, Parking Lot", "--name", "MDF");
    const to = (await cells(LOT, "cable")).map((row) => row.To);
    expect(to.some((one) => /^SW-MDF Parking Lot port \d$/.test(one ?? ""))).toBe(true);
    const reply = await runCommand(root, ["closet", "edit", LOT, "Nope", "--room", "1"]);
    expect(reply.ok ? "" : reply.error).toContain("This job has: MDF; MDF, Parking Lot.");
  });
});
