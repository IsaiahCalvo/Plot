import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 141 (Bedminster Township School: i-PRO cameras on poles linked by PTP radios). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-141-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gaps 141-1 to 141-3: pole closets, their NetWays, the M15 radio", () => {
  it("a radio on a floor with no closet homes to the building, an emptied NetWay goes, and M15 names its radio", async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("closet", "add", "B", "--floor", "2", "--name", "MDF");
    await ok("closet", "add", "B", "--floor", "1", "--name", "Front Lot Pole", "--kind", "pole");
    await ok("device", "add", "B", "--block", "PTP", "--sheet", "B01", "--at", "5,5");
    for (const x of ["6", "7", "8", "9", "10"]) await ok("device", "add", "B", "--block", "C", "--sheet", "B01", "--at", `${x},5`, "--typical", "N1", "--closet", "Front Lot Pole");
    await ok("closet", "land-all", "B");
    const to = async (from: string) => rowsOf(await ok("schedule", "show", "B", "cable")).find((row) => row.From === from)?.To ?? "";
    // 141-2: the pole takes only the Devices sent to it.
    expect(await to("PTP-1-01")).toMatch(/MDF/);
    expect(await to("C-1-05")).toBe("SW-Front Lot Pole-2 port 1");
    // 141-1: the pole's second NetWay goes with its last camera.
    await ok("device", "set", "B", "C-1-05", "--closet", "MDF");
    expect(await to("C-1-05")).toMatch(/MDF/);
    const bom = rowsOf(await ok("schedule", "show", "B", "bom"));
    expect(bom.filter((row) => row["Part Number"] === "NetWaySP4BTWPX").map((row) => row.Qty)).toEqual(["1"]);
    // 141-3: the radio has a maker and a part.
    const radio = bom.find((row) => /Point-to-Point Radio/.test(row.Description ?? ""))!;
    expect([radio.Manufacturer, radio["Part Number"]]).toEqual(["Ubiquiti", "NS-5AC-US"]);
  }, 90_000);
});

describe("rebuild gap 141-4: cameras added to an existing Video Insight server", () => {
  it("buys one IPSVC-UL a third-party camera when a closet holds the Video Insight server; an i-PRO camera takes none", async () => {
    await ok("job", "new", "V", "--name", "V");
    await ok("closet", "add", "V", "--floor", "1", "--name", "MDF", "--contents", "PP (C6),SW (By Others),Video Insight Server (Existing)");
    for (const x of ["6", "7", "8"]) await ok("device", "add", "V", "--block", "C", "--sheet", "B01", "--at", `${x},5`, "--typical", "N26");
    const vi = () => ok("schedule", "show", "V", "bom").then((t) => rowsOf(t).filter((row) => row["Part Number"] === "IPSVC-UL"));
    // i-PRO: "With VideoInsight VMS, there are no camera license fees when using i-PRO and Advidia cameras" (i-pro.com).
    expect(await vi()).toEqual([]);
    for (const x of ["9", "10"]) await ok("device", "add", "V", "--block", "C", "--sheet", "B01", "--at", `${x},5`, "--typical", "N26", "--model", "AXIS P3265-LVE");
    expect((await vi()).map((row) => row.Qty)).toEqual(["2"]);
    await ok("job", "new", "W", "--name", "W");
    await ok("closet", "add", "W", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "W", "--block", "C", "--sheet", "B01", "--at", "6,5", "--typical", "N26");
    expect(rowsOf(await ok("schedule", "show", "W", "bom")).some((row) => row["Part Number"] === "IPSVC-UL")).toBe(false);
  }, 90_000);
});
