import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { lensDevices } from "../src/document/systems/lens-roles.ts";
import { lensPower } from "../src/document/systems/lens-power.ts";

/**
 * KAL-689, from blind test 04 (Amity): two schools at two addresses, each with its own LENS head end. A wired lockdown
 * station lands on, and draws from, its own school's head end, as KAL-686 made each school's closets its own.
 */
let root = "";
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = "";
});

async function twoSchools(name: string): Promise<{ ok: (...argv: string[]) => Promise<any>; doc: () => PlotDocument }> {
  root = mkdtempSync(path.join(tmpdir(), "plot-689-"));
  const ok = async (...argv: string[]) => {
    const reply = (await runCommand(root, argv)) as any;
    expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
    return reply.result;
  };
  await ok("job", "new", name, "--name", name);
  await ok("sheet", "add", name, "--section", "B", "--floor", "1");
  for (const [sheet, building, address] of [["B01", "Bethany", "190 Main St"], ["B02", "Orange", "25 Ridge Rd"]] as const) {
    await ok("sheet", "building", name, sheet, "--building", building);
    await ok("sheet", "own-site", name, sheet);
    await ok("sheet", "title", name, sheet, "--field", "address", "--value", address);
  }
  await ok("riser", "sites", name, "separate");
  for (const [sheet, building] of [["B01", "Bethany"], ["B02", "Orange"]] as const) {
    await ok("closet", "add", name, "--floor", "1", "--building", building, "--name", "MDF");
    await ok("closet", "spot", name, `MDF, ${building}`, "--sheet", sheet, "--at", "18,7");
    // Each school's head end gets its own tag, so the To column can tell them apart.
    await ok("device", "add", name, "--block", "LENS-2", "--sheet", sheet, "--at", "18.9,6.8", "--tag", building === "Orange" ? "LENS-1-02" : "LENS-1-01");
    await ok("device", "add", name, "--block", "LDS", "--sheet", sheet, "--at", "10,10");
  }
  const doc = () => parsePlot(readFileSync(path.join(root, name, `${name}.plt`), "utf8"));
  return { ok, doc };
}

const onSheet = (job: PlotDocument, sheetId: string, prefix: string) =>
  job.devices.find((d) => d.name.startsWith(prefix) && d.placement.kind === "placed" && d.placement.sheetId === sheetId)!;

describe("KAL-689: a wired LENS station lands on its own school's head end", () => {
  it("sends Orange's lockdown station to Orange's head end, not Bethany's", async () => {
    const { doc } = await twoSchools("A");
    const job = doc();
    const orangeHead = onSheet(job, "B2", "LENS");
    const bethanyHead = onSheet(job, "B1", "LENS");
    const orangeStation = onSheet(job, "B2", "LDS");
    const bethanyStation = onSheet(job, "B1", "LDS");
    expect([bethanyHead.name, orangeHead.name]).toEqual(["LENS-1-01", "LENS-1-02"]);
    const table = setScheduleOf(job, "cable");
    const at = (header: string) => table.columns.findIndex((column) => column.header === header);
    const rowOf = (id: string) => table.groups.flatMap((g) => g.rows).find((row) => row.deviceIds[0] === id && row.cells.includes("S2"))!;
    // Orange's station read "To" Bethany's head end, the first in the job.
    expect(rowOf(orangeStation.id).cells[at("To")]).toBe(orangeHead.name);
    expect(rowOf(bethanyStation.id).cells[at("To")]).toBe(bethanyHead.name);
    expect(rowOf(orangeStation.id).cells[at("Termination Location")]).toContain("Orange");
  }, 120_000);

  it("counts each station's LED against its own school's head end", async () => {
    const { doc } = await twoSchools("B");
    const job = doc();
    const power = lensPower(lensDevices(job as never));
    const ledsOn = (sheetId: string) => power.loads.find((l) => l.supply.device.id === onSheet(job, sheetId, "LENS").id)!.leds.map((d) => d.id);
    // Both LEDs counted on Bethany's head end, and Orange's head end showed none.
    expect(ledsOn("B1")).toEqual([onSheet(job, "B1", "LDS").id]);
    expect(ledsOn("B2")).toEqual([onSheet(job, "B2", "LDS").id]);
  }, 120_000);
});
