import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { systemChecks } from "../src/document/systems/index.ts";
import { isVerkadaDeskModel } from "../src/document/desk-station.ts";

/** KAL-705: smaller bugs from blind test round 2 (04 Amity). */
let root = "";
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = "";
});

async function job(): Promise<{ ok: (...argv: string[]) => Promise<any>; doc: () => PlotDocument }> {
  root = mkdtempSync(path.join(tmpdir(), "plot-705-"));
  const ok = async (...argv: string[]) => {
    const r = (await runCommand(root, argv)) as any;
    expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true);
    return r.result;
  };
  await ok("job", "new", "J", "--name", "J");
  await ok("closet", "add", "J", "--floor", "1", "--name", "MDF");
  const doc = () => parsePlot(readFileSync(path.join(root, "J", "J.plt"), "utf8"));
  return { ok, doc };
}

const bomCells = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("KAL-705: a phone placed as a desk station is not a Verkada iPad", () => {
  it("reads a typed model as Verkada's or another maker's", () => {
    expect(isVerkadaDeskModel("")).toBe(true);
    expect(isVerkadaDeskModel("ACCX-TBL-2")).toBe(true);
    expect(isVerkadaDeskModel("iPad desk station")).toBe(true);
    expect(isVerkadaDeskModel("NQ-T1000")).toBe(false);
    expect(isVerkadaDeskModel("LENSNQPHONB")).toBe(false);
  });

  it("buys a Nyquist phone with no Verkada stand or desk license, and a blank desk station still takes both", async () => {
    const { ok } = await job();
    await ok("block", "add", "J", "--name", "PH", "--figure", "deskStation", "--category", "Paging");
    await ok("device", "add", "J", "--block", "PH", "--sheet", "B01", "--at", "5,5", "--model", "NQ-T1000");
    let rows = bomCells(await ok("schedule", "show", "J", "bom"));
    expect(rows.some((row) => row["Part Number"] === "ACCX-TBL-STD-1")).toBe(false);
    expect(rows.some((row) => /^LIC-TX-/.test(row["Part Number"] ?? ""))).toBe(false);
    const phone = rows.find((row) => row["Part Number"] === "NQ-T1000")!;
    expect(phone.Manufacturer).toBe("Bogen");
    expect(phone.Description).toContain("Nyquist VoIP Staff Phone");
    // Verkada's own desk station, Model blank, still buys its stand and license.
    await ok("device", "add", "J", "--block", "DS", "--sheet", "B01", "--at", "6,5");
    rows = bomCells(await ok("schedule", "show", "J", "bom"));
    expect(rows.find((row) => row["Part Number"] === "ACCX-TBL-STD-1")?.Qty).toBe("1");
    expect(rows.find((row) => /^LIC-TX-/.test(row["Part Number"] ?? ""))?.Qty).toBe("1");
  }, 120_000);
});

describe("KAL-705: a UPS you add carries the amplifiers too", () => {
  it("drops the paging UPS warning once a wall UPS is added to the amplifiers' closet", async () => {
    const { ok, doc } = await job();
    await ok("device", "add", "J", "--block", "PA", "--sheet", "B01", "--at", "3,2", "--model", "NQ-SYSCTRL");
    await ok("device", "add", "J", "--block", "AMP", "--sheet", "B01", "--at", "3,3", "--model", "NQ-A4120", "--zone", "1 Halls");
    await ok("device", "add", "J", "--block", "SPK", "--sheet", "B01", "--at", "8,3", "--zone", "1 Halls");
    await ok("device", "add", "J", "--block", "AMP", "--sheet", "B01", "--at", "3,4", "--model", "NQ-A4120", "--zone", "2 Rooms");
    await ok("device", "add", "J", "--block", "SPK", "--sheet", "B01", "--at", "8,4", "--zone", "2 Rooms");
    const ups = () => systemChecks(doc()).filter((f) => f.key.includes("ups") && f.text.includes("plug into the UPS"));
    expect(ups().length).toBe(1);
    await ok("gear", "add", "J", "MDF", "UPSW");
    expect(ups()).toEqual([]);
  }, 120_000);
});
