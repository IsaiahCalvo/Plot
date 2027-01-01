import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { systemChecks } from "../src/document/systems/index.ts";

/**
 * KAL-737, blind test 04 round 3 (Amity): each school's paging sale buys two LENSSHELF1 rack shelves and two
 * LENSUPS1500 for two NQ-A4120 (quote 2025-05-27; EDC's answer, PAGING Bethany p3). Plot bought no shelf, and its
 * UPS warning sent the builder to APC's SMT1500C three times a school.
 */
let root = "";
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = "";
});

async function school(): Promise<{ ok: (...argv: string[]) => Promise<any>; doc: () => PlotDocument }> {
  root = mkdtempSync(path.join(tmpdir(), "plot-737-bom-"));
  const ok = async (...argv: string[]) => {
    const r = (await runCommand(root, argv)) as any;
    expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true);
    return r.result;
  };
  await ok("job", "new", "J", "--name", "J");
  await ok("closet", "add", "J", "--floor", "1", "--name", "MDF");
  await ok("device", "add", "J", "--block", "PA", "--sheet", "B01", "--at", "3,2", "--model", "NQ-SYSCTRL");
  await ok("device", "add", "J", "--block", "AMP", "--sheet", "B01", "--at", "3,3", "--model", "NQ-A4120", "--zone", "1 Halls");
  await ok("device", "add", "J", "--block", "AMP", "--sheet", "B01", "--at", "3,4", "--model", "NQ-A4120", "--zone", "2 Rooms");
  await ok("device", "add", "J", "--block", "SPK", "--sheet", "B01", "--at", "8,3", "--zone", "1 Halls");
  await ok("device", "add", "J", "--block", "SPK", "--sheet", "B01", "--at", "8,4", "--zone", "2 Rooms");
  return { ok, doc: () => parsePlot(readFileSync(path.join(root, "J", "J.plt"), "utf8")) };
}

const bomCells = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("KAL-737: the paging head end buys what Amity's sale buys", () => {
  it("buys two EDC rack shelves for each Nyquist head end, and a typed shelf line stands instead", async () => {
    const { ok } = await school();
    let rows = bomCells(await ok("schedule", "show", "J", "bom"));
    expect(rows.find((row) => row["Part Number"] === "LENSSHELF1")?.Qty).toBe("2");
    await ok("bom", "add", "J", "--part", "LENSSHELF1", "--description", "EDC Rack Shelf", "--qty", "3");
    rows = bomCells(await ok("schedule", "show", "J", "bom"));
    expect(rows.filter((row) => row["Part Number"] === "LENSSHELF1").map((row) => row.Qty)).toEqual(["3"]);
  }, 120_000);

  it("gear add UPSE buys EDC's LENSUPS1500 and clears the amplifiers' UPS warning", async () => {
    const { ok, doc } = await school();
    const ups = () => systemChecks(doc()).filter((f) => f.key.includes("ups") && f.text.includes("plug into the UPS"));
    expect(ups().map((f) => f.text).join(" ")).toContain("UPSE");
    await ok("gear", "add", "J", "MDF", "UPSE");
    expect(ups()).toEqual([]);
    const rows = bomCells(await ok("schedule", "show", "J", "bom")).filter((row) => row["Part Number"] === "LENSUPS1500");
    expect(rows.reduce((sum, row) => sum + Number(row.Qty), 0)).toBe(2);
    expect(rows.every((row) => row.Manufacturer === "EDC")).toBe(true);
  }, 120_000);
});
