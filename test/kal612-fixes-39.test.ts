import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * Blind test set 2 round 4 (KAL-612 fixes 39), job 07 Ringwood, Verkada doors at four schools: the gate hint on the AC12
 * beside the gate, the riser's door count with an intercom door, labor for AC12s at the door and readerless doors, the
 * at-door reply's tags, no PoE injector on the owner's PoE+ switch, parts per school, and the intercom RFI.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-39-t-"));
beforeAll(() => void setNightlyForRun(true));
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => (table.groups ?? [{ rows: table.rows }]).flatMap((group: any) => group.rows.map((row: any) => row.cells));

/** Two doors that keep their lock, an iron gate that keeps its, and a door its existing intercom runs (A40). */
async function ringwood(job: string) {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "wall", job, "MDF", "--network", "others");
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "5,5", "--at", "9,5");
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--typical", "A30", "--at", "13,5", "--location", "Iron Gate Door");
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--typical", "A40", "--at", "17,5", "--location", "Main Entrance");
  await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
  await ok("device", "status", job, "CR-1-01", "CR-1-02", "CR-1-03", "replace", "--keep", "lock");
  await ok("sheet", "notes", job, "B01", "--add", "Remove the existing iSonos reader at each door.");
  await ok("panel", "at-door", job, "all", "--reuse-cable");
  await ok("device", "delete", job, "ACP-1-01");
  await ok("closet", "land-all", job);
}

describe("a Verkada retrofit with AC12s at the doors (job 07 bugs 1 to 3)", () => {
  beforeAll(async () => ringwood("R"), 180_000);

  it("never names the AC12 beside the gate as a gate", async () => {
    const acps = (await ok("device", "list", "R")).filter((d: any) => d.block === "ACP");
    expect(acps.some((d: any) => /Iron Gate/.test(d.fields.location))).toBe(true);
    expect((await ok("job", "check", "R")).checks.gateHardware).toBeUndefined();
  }, 60_000);

  it("counts only the AC12s' own doors on the riser, and draws no branch for the intercom door", async () => {
    const groups = (await ok("riser", "show", "R")).groups ?? (await ok("riser", "show", "R")).buildings?.flatMap((b: any) => b.groups);
    const labels = groups.map((group: any) => group.label);
    expect(labels).toContain("To Door Controllers (Typ. of 3): ACP-1-01 thru ACP-1-03; serving (3) doors");
    expect(groups.filter((group: any) => group.devices.includes("CR-1-04"))).toEqual([]);
    expect(groups.some((group: any) => group.cables === "Cable not set")).toBe(false);
  }, 60_000);

  it("gives each AC12 at the door EDC's 1 h and charges no reader on the intercom door", async () => {
    const labor = await ok("labor", "show", "R");
    const line = (rate: string) => labor.lines.find((one: any) => one.rate === rate);
    expect([line("ac.board.ac12").qty, line("ac.board.ac12").hours, line("ac.board.ac12").source]).toEqual([3, 3, expect.stringMatching(/LaborCalc!C26$/)]);
    expect(labor.noRate.filter((miss: any) => /ACP/.test(miss.item))).toEqual([]);
    for (const rate of ["ac.reader.upgrade", "ac.type.reader"]) expect(line(rate).devices).toEqual(["CR-1-01", "CR-1-02", "CR-1-03"]);
    expect(line("ac.side.monitor").devices).toEqual(["CR-1-04"]);
  }, 60_000);

  it("buys no injector on the owner's network, and counts the AC12's PoE+ on the owner's switch", async () => {
    const bom = rowsOf(await ok("schedule", "show", "R", "bom"));
    expect(bom.some((row) => /^ACC-POE-/.test(row["Part Number"] ?? ""))).toBe(false);
    await ok("closet", "wall", "R", "MDF", "--rack", "existing", "--network", "others");
    const poe = (await ok("job", "check", "R")).checks;
    expect(JSON.stringify(poe)).toMatch(/feeds 90 W of PoE to ACP-1-01, ACP-1-02 and ACP-1-03/);
  }, 60_000);

  it("still buys one injector for each AC12 on EDC's network", async () => {
    await ok("closet", "wall", "R", "MDF", "--rack", "auto", "--network", "edc");
    const bom = rowsOf(await ok("schedule", "show", "R", "bom"));
    expect(bom.filter((row) => row["Part Number"] === "ACC-POE-60WHS-NA").reduce((n, row) => n + Number(row.Qty), 0)).toBe(3);
  }, 60_000);
});

/** Two schools, each on its own Sheet and site, with two doors and a closet panel. */
async function district(job: string) {
  await ok("job", "new", job, "--name", job);
  await ok("sheet", "add", job, "--section", "B", "--name", "School Two", "--floor", "1");
  for (const [sheet, school] of [["B01", "School One"], ["B02", "School Two"]] as const) {
    await ok("sheet", "building", job, sheet, "--building", school);
    await ok("sheet", "title", job, sheet, "--field", "site", "--value", school);
    await ok("closet", "add", job, "--floor", "1", "--building", school, "--name", "MDF");
    await ok("device", "add", job, "--block", "CR", "--sheet", sheet, "--typical", "A6", "--at", "5,5", "--at", "9,5");
    await ok("device", "add", job, "--block", "ACP", "--sheet", sheet, "--at", "2,2", "--location", "MDF");
  }
}

describe("a district of several schools (job 07 bug 4, gaps 1 and 3)", () => {
  beforeAll(async () => district("S"), 180_000);

  it("names each door and panel in the at-door reply with its school", async () => {
    await ok("device", "set", "S", "School Two/CR-1-02", "--typical", "A40");
    const done = await ok("panel", "at-door", "S", "all", "--reuse-cable", "--dry-run");
    expect(done.atDoor).toEqual(["School One/CR-1-01", "School One/CR-1-02", "School Two/CR-1-01"]);
    expect(done.skipped).toEqual(["School Two/CR-1-02: its intercom runs it, so it takes no controller"]);
    expect(done.note).toMatch(/^School One\/ACP-1-01, School Two\/ACP-1-01 run no door now\./);
  }, 120_000);

  it("splits parts and licenses by school on the parts list", async () => {
    const bom = rowsOf(await ok("schedule", "show", "S", "bom"));
    expect(bom.find((row) => row["Part Number"] === "LIC-AC-5Y-CAP" || /^LIC-AC/.test(row["Part Number"] ?? ""))?.Where).toBe("3 Blocks (School One: 2, School Two: 1)");
    expect(bom.find((row) => row["Part Number"] === "ACC-AD-BP")?.Where).toBe("3 Blocks (School One: 2, School Two: 1)");
  }, 60_000);

  it("asks which doors have an intercom where the job says some do, until a door there is drawn on one", async () => {
    const log = async () => (await ok("front", "show", "S")).rfiLog.filter((row: string) => /intercom/.test(row));
    expect(await log()).toEqual([]);
    await ok("sheet", "notes", "S", "B01", "--add", "The district has Verkada intercoms at some main entrances today.");
    // The issued RFI speaks for the contractor, not "Plot" (Ringwood, blind test 2 job 07 round 3 bug 1; owner OK 2026-12-02).
    expect(await log()).toEqual(["Which doors at School One already have an intercom: CR-1-01 or CR-1-02? This set gives each a new reader. If an intercom runs a door, that door needs only a new door contact."]);
    await ok("device", "set", "S", "School One/CR-1-01", "--typical", "A40");
    expect(await log()).toEqual([]);
  }, 60_000);

  it("asks about one door whose own words name an intercom", async () => {
    await ok("job", "new", "P", "--name", "P");
    await ok("device", "add", "P", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "5,5", "--location", "Main Entrance, possible intercom");
    await ok("device", "add", "P", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "9,5", "--location", "Gym");
    expect((await ok("front", "show", "P")).rfiLog).toContain("Does CR-1-01 (Main Entrance, possible intercom) already have an intercom? If it does, the intercom runs the door, and the door needs only a new door contact.");
    expect((await ok("front", "show", "P")).rfiLog.filter((row: string) => /CR-1-02/.test(row))).toEqual([]);
  }, 60_000);
});
