import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 159 (Randolph: i-PRO WV-S8574L multi-sensors on the owner's switch). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-159p-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gap 159-4", () => {
  it("PoE+ i-PRO cameras buy no WJ-PU201P; the owner's switch row asks for a PoE+ port", async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("closet", "add", "R", "--floor", "1", "--name", "MDF");
    await ok("closet", "wall", "R", "MDF", "--network", "others");
    await ok("device", "add", "R", "--block", "i-PRO WV-S8543", "--sheet", "B01", "--at", "5,5", "--at", "6,5", "--model", "WV-S8574L");
    await ok("device", "add", "R", "--block", "i-PRO WV-S2236LA", "--sheet", "B01", "--at", "8,5");
    await ok("device", "add", "R", "--block", "i-PRO WV-X15302-Z1L", "--sheet", "B01", "--at", "9,5");
    const bom = rowsOf(await ok("schedule", "show", "R", "bom"));
    expect(bom.some((row) => row["Part Number"] === "WJ-PU201P")).toBe(false);
    const sw = bom.find((row) => /owner's existing PoE switch/.test(row.Description ?? ""));
    expect(sw?.Description).toBe("Network Switch, the owner's existing PoE switch (by others). Each WV-S8574L and WV-X15302-Z1L needs a PoE+ port (802.3at): field verify, else add an i-PRO WJ-PU201P");
  }, 90_000);

  it("a closet with no multi-sensor keeps the plain switch words", async () => {
    await ok("job", "new", "D", "--name", "D");
    await ok("closet", "add", "D", "--floor", "1", "--name", "MDF");
    await ok("closet", "wall", "D", "MDF", "--network", "others");
    await ok("device", "add", "D", "--block", "i-PRO WV-S2236LA", "--sheet", "B01", "--at", "8,5");
    const bom = rowsOf(await ok("schedule", "show", "D", "bom"));
    expect(bom.find((row) => /owner's existing PoE switch/.test(row.Description ?? ""))?.Description).toBe("Network Switch, the owner's existing PoE switch (by others)");
  }, 90_000);
});
