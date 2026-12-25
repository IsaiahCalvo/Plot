import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild jobs 152 to 155: rack fill, switch ports, small sites, Aruba APs. */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-152-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gaps 152 to 155", () => {
  it("155-1: four cameras take the switch and panel on a 4-space mount, no UPS; 152-2: closet list shows ports used", async () => {
    await ok("job", "new", "S", "--name", "S");
    await ok("closet", "add", "S", "--floor", "1", "--name", "MDF");
    // Lebanon's network is EDC's; on the owner's network a small site uses the owner's rack (163-5 below).
    await ok("closet", "wall", "S", "MDF", "--network", "edc");
    await ok("device", "add", "S", "--block", "CD43", "--sheet", "B01", "--at", "5,5", "--at", "6,5", "--at", "7,5", "--at", "8,5");
    const bom = rowsOf(await ok("schedule", "show", "S", "bom"));
    expect(bom.some((row) => row["Part Number"] === "VPM-4")).toBe(true);
    expect(bom.some((row) => /UPS|PDU/.test(row.Item ?? ""))).toBe(false);
    const closets = (await ok("closet", "list", "S")).closets;
    expect(closets[0].switchPorts).toBe("4 of 8 used on 1 switch");
  }, 90_000);

  it("152-1: Issue warns when the gear outgrows the rack picked", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { issueWarnings } = await import("../src/agent/issue-warnings.ts");
    await ok("job", "new", "R", "--name", "R");
    await ok("closet", "add", "R", "--floor", "1", "--name", "MDF");
    await ok("closet", "wall", "R", "MDF", "--rack", "6");
    await ok("device", "add", "R", "--block", "CD43", ...Array.from({ length: 60 }, (_, k) => ["--at", `${2 + (k % 10)},${3 + Math.floor(k / 10)}`]).flat(), "--sheet", "B01");
    const words = issueWarnings(readPlot(path.join(root, "R", "R.plt")).document as never);
    // The small pick is Middle Atlantic's smallest closed rack, the 8U EWR-8 (KAL-627).
    // --rack 6 now buys a true 6U, the Echogear EDC's Hillsdale Verkada calculator 3.7 row 46 buys (owner OK 2026-12-02).
    expect(words.some((line) => /rack holds 6U/.test(line))).toBe(true);
  }, 90_000);

  it("154-1, 154-2: an Aruba AP buys one mount for its ceiling and no Central subscription (EDC's jobs buy none)", async () => {
    await ok("job", "new", "W", "--name", "W");
    await ok("closet", "add", "W", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "W", "--block", "WAP", "--sheet", "B01", "--typical", "library:W1", "--at", "5,5", "--at", "7,5");
    await ok("device", "set", "W", "WAP-1-02", "--ceilingType", "Gypsum");
    const bom = rowsOf(await ok("schedule", "show", "W", "bom"));
    expect(bom.find((row) => row["Part Number"] === "AP-MNT-B")?.Qty).toBe("1");
    expect(bom.find((row) => row["Part Number"] === "AP-MNT-E")?.Qty).toBe("1");
    expect(bom.some((row) => /^Q9Y/.test(row["Part Number"] ?? ""))).toBe(false);
  }, 90_000);
});
