import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Blind test set 9 round 5 (KAL-612), fix 160 item 4. Fox Lane MS (job 01) bug 2: `device add --block CR --model
 * "HID R40"` stayed on A6, a Verkada door, and the BOM bought Verkada's backplate, card box and door license for an HID
 * reader. HID's iCLASS SE R40 ships on Wiegand (reader-models.ts). Bug 1: `device list` showed the existing head end's
 * kept cable spec, "A1,(30)U1", though the Cable Schedule and BOM carry none.
 */

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-160r-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("fix 160 item 4: a card reader typed with another maker's model", () => {
  it("takes the plain strike door (A5), buys no Verkada part, and says the R40 ships on Wiegand", async () => {
    await ok("job", "new", "R", "--name", "R");
    const added = await ok("device", "add", "R", "--block", "CR", "--sheet", "B01", "--at", "7,8", "--model", "HID R40");
    expect(added.readerWire?.[0]).toMatch(/^CR-1-01: A5 wires its reader for OSDP on RS-485, but the HID R40 ships set to Wiegand\./);
    expect(added.readerMount).toBeUndefined();
    const bom = rowsOf(await ok("schedule", "show", "R", "bom"));
    expect(bom.find((row) => row["Part Number"] === "R40")).toMatchObject({ Item: "A5", Manufacturer: "HID" });
    expect(bom.some((row) => /^(ACC-AD-BP|ACC-EV3|LIC-AC)/.test(row["Part Number"] ?? ""))).toBe(false);
  }, 120_000);

  it("leaves a Verkada reader, and a row with its own Typical, as they were", async () => {
    await ok("device", "add", "R", "--block", "CR", "--sheet", "B01", "--at", "9,8", "--model", "Verkada AD34");
    await ok("device", "add", "R", "--block", "CR", "--sheet", "B01", "--at", "11,8", "--model", "HID R40", "--typical", "A6");
    const list = await ok("device", "list", "R", "--block", "CR");
    expect(list.map((row: any) => row.typical)).toEqual(["A5", "A6", "A6"]);
  }, 120_000);

  it("device list shows no cable on an existing head end, and says why", async () => {
    await ok("device", "add", "R", "--block", "PA", "--sheet", "B01", "--at", "3,3");
    await ok("device", "status", "R", "PA-1-01", "existing", "--from", "old rack");
    const [row] = await ok("device", "list", "R", "--block", "PA");
    expect(row.cable).toBeNull();
    expect(row.cableNote).toBe("Existing to remain: it runs no new cable, so the Cable Schedule and BOM list none.");
  }, 120_000);
});
