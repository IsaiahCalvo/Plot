import { afterAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Blind test set 2 round 3 (KAL-612 fixes 36): the iron gate hint (Ringwood p.4), library A40 to A43 (Ringwood's doors on
 * an existing Verkada intercom; OWNCS's Aiphone IX-DV through a Mercury input and its allowance locks), and the IX-MV7-W
 * master station.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-36-t-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => (table.groups ?? [{ rows: table.rows }]).flatMap((group: any) => group.rows.map((row: any) => row.cells));
const bom = async (job: string) => rowsOf(await ok("schedule", "show", job, "bom"));

describe("a gate bought new on a retrofit (job 07 gap 4)", () => {
  it("job check offers --keep, and keeping its lock drops the gate hardware", async () => {
    await ok("job", "new", "G", "--name", "G");
    await ok("closet", "add", "G", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "G", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "5,5", "--at", "9,5");
    await ok("device", "add", "G", "--block", "CR", "--sheet", "B01", "--typical", "A30", "--at", "13,5", "--location", "Iron Gate");
    await ok("device", "add", "G", "--block", "CR", "--sheet", "B01", "--typical", "A40", "--at", "17,5");
    await ok("device", "add", "G", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
    // The intercom door takes no panel port: only the two doors and the gate land.
    expect((await ok("panel", "list", "G")).panels[0].doors).toEqual(["D-1-01", "D-1-02", "D-1-03"]);
    expect((await ok("job", "check", "G")).checks.gateHardware).toBeUndefined();
    await ok("device", "status", "G", "CR-1-01", "CR-1-02", "replace", "--keep", "lock,contact,rex");
    expect((await ok("job", "check", "G")).checks.gateHardware).toEqual({
      ok: true,
      // App words name no customer or job (Ringwood p.4 stays in the code comment; owner OK 2026-12-02).
      hint: "CR-1-03 is a gate with all new hardware, but 2 other doors are not all new. An existing electrified gate often keeps its hardware. If its lock stays: plot device status <job> CR-1-03 replace --keep lock,contact,rex.",
    });
    expect((await bom("G")).map((row) => row["Part Number"])).toContain("EPT-2");
    await ok("device", "status", "G", "CR-1-03", "replace", "--keep", "lock,contact,rex");
    expect((await ok("job", "check", "G")).checks.gateHardware).toBeUndefined();
    expect((await bom("G")).map((row) => row["Part Number"])).not.toContain("EPT-2");
  }, 120_000);
});

describe("library A40 to A43 draw and pass the circuit checker", () => {
  for (const code of ["a40", "a41", "a42", "a43"]) {
    it(`lib-door-${code}`, async () => {
      const file = path.join(root, `${code}.json`);
      await ok("spec", "preset", `Library lib-door-${code}`, "--out", file);
      const checked = await ok("spec", "check", file);
      expect([checked.typical, checked.pass]).toEqual([code.toUpperCase(), true]);
    }, 60_000);
  }
});

describe("a Mercury job with an Aiphone door station and allowance locks (job 09 gaps 3 and 6)", () => {
  it("buys the IX-DV, the IX-MV7-W from Aiphone, and the locks as allowances", async () => {
    await ok("job", "new", "M", "--name", "M");
    await ok("closet", "add", "M", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "M", "--block", "CR", "--sheet", "B01", "--typical", "A41", "--at", "5,5");
    await ok("device", "add", "M", "--block", "CR", "--sheet", "B01", "--typical", "A42", "--at", "9,5");
    await ok("device", "add", "M", "--block", "CR", "--sheet", "B01", "--typical", "A43", "--at", "13,5");
    await ok("device", "add", "M", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF", "--model", "MP1502");
    await ok("block", "add", "M", "--name", "DS", "--figure", "deskStation", "--category", "Access Control");
    await ok("device", "add", "M", "--block", "DS", "--sheet", "B01", "--at", "3,8", "--model", "IX-MV7-W", "--location", "Main Office 102");
    const rows = await bom("M");
    const row = (part: string) => rows.find((one) => one["Part Number"] === part);
    expect(row("IX-DV")?.Manufacturer).toBe("Aiphone");
    expect([row("IX-MV7-W")?.Manufacturer, row("IX-MV7-W")?.Description]).toEqual(["Aiphone", "Access Control: IX Series Video Master Station, 7 in Touchscreen, PoE"]);
    expect(row("ND80EU-RX")?.Description).toMatch(/\(allowance\)$/);
    expect(row("9927-EO-F-RX")?.Description).toMatch(/\(allowance\)$/);
    expect(row("M996L-R/V")?.Description).toMatch(/\(allowance\)$/);
    expect(rows.filter((one) => one["Part Number"] === "EPT-10").reduce((n, one) => n + Number(one.Qty), 0)).toBe(2);
    // The station's release pair runs to a panel input, so A41's door has an E1 beside its L.
    const cable = rowsOf(await ok("schedule", "show", "M", "cable"));
    expect(cable.filter((one) => one.From === "CR-1-01").map((one) => one.Cable)).toEqual(["L1 (L)", "L2 (L)", "L3 (L)", "L4 (L)", "A1", "E1"]);
    expect(cable.find((one) => one.Cable === "E1")?.To).toBe("ACP-1-01, board A");
  }, 120_000);
});
