import { afterAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { closetRfis } from "../src/document/front-data.ts";
import { titleLinePools } from "../src/document/issue-better.ts";

/**
 * Blind test set 2 round 3 (KAL-612 fixes 36), jobs 07 (Ringwood, Verkada retrofit of an iSonos system) and 09 (OWNCS,
 * Mercury with an Aiphone IX): `closet spot` keeps an unknown room's RFI, a campus's site and address agree within each
 * building, a PoE warning with no paging says "PoE:", an AC12 at the door, and the gate and at-door hints.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-36-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => (table.groups ?? [{ rows: table.rows }]).flatMap((group: any) => group.rows.map((row: any) => row.cells));
const parts = async (job: string): Promise<string[]> => rowsOf(await ok("schedule", "show", job, "bom")).map((row) => row["Part Number"] ?? "");
const placeOf = async (job: string) => (await ok("closet", "list", job)).closets.map((closet: any) => closet.place);

describe("closet spot on a closet whose place is unknown (job 07 bug 1)", () => {
  it("reads assumed, says so, and keeps a Pending RFI row", async () => {
    await ok("job", "new", "C", "--name", "C");
    await ok("closet", "add", "C", "--floor", "1", "--place", "unknown");
    expect(await placeOf("C")).toEqual(["unknown"]);
    const spot = await ok("closet", "spot", "C", "MDF", "--sheet", "B01", "--at", "10,10");
    expect(spot.notes).toEqual([expect.stringContaining("MDF's place was unknown. Its tag marks a guess now, so its place reads assumed")]);
    expect(await placeOf("C")).toEqual(["assumed"]);
    const rfis = closetRfis(openJob(root, "C").document.closets ?? []).map((rfi) => rfi.description);
    expect(rfis).toEqual([expect.stringMatching(/^Confirm the room of MDF/)]);
  }, 60_000);

  it("takes --place outright", async () => {
    await ok("closet", "spot", "C", "MDF", "--sheet", "B01", "--at", "11,10", "--place", "known");
    expect(await placeOf("C")).toEqual(["known"]);
    const again = await ok("closet", "spot", "C", "MDF", "--sheet", "B01", "--at", "11,11");
    expect(again.notes).toBeUndefined();
    expect(await placeOf("C")).toEqual(["known"]);
    await ok("closet", "spot", "C", "MDF", "--sheet", "B01", "--at", "11,12", "--place", "unknown");
    expect(await placeOf("C")).toEqual(["unknown"]);
    expect((await run("closet", "spot", "C", "MDF", "--sheet", "B01", "--place", "maybe")).ok).toBe(false);
  }, 60_000);
});

describe("site and address on a campus (job 07 bug 2)", () => {
  const sheet = (id: string, building?: string, ownSite?: true) => ({ id, building, ownSite });
  it("compares them within each building", () => {
    const sheets = [sheet("A1"), sheet("B1", "Ryerson MS"), sheet("B2", "Cooper ES"), sheet("B3", "cooper es "), sheet("B4", "Hewitt ES", true)];
    expect(titleLinePools(sheets, "site").map((pool) => pool.map((one) => one.id))).toEqual([["A1"], ["B1"], ["B2", "B3"]]);
    expect(titleLinePools(sheets, "address").length).toBe(3);
  });

  it("keeps one pool for other lines, and for a job of one building", () => {
    const sheets = [sheet("A1"), sheet("B1", "Ryerson MS"), sheet("B2", "Cooper ES")];
    expect(titleLinePools(sheets, "client")).toEqual([sheets]);
    expect(titleLinePools([sheet("A1"), sheet("B1", "Ryerson MS"), sheet("B2", "Ryerson MS", true)], "site")).toEqual([[sheet("A1"), sheet("B1", "Ryerson MS")]]);
  });
});

describe("a PoE warning in a job with no paging (job 09 bug 1)", () => {
  it("starts PoE:, not Paging:", async () => {
    await ok("job", "new", "P", "--name", "P");
    await ok("device", "add", "P", "--block", "IC", "--sheet", "B01", "--at", "5,5", "--typical", "A9");
    await ok("closet", "add", "P", "--floor", "1", "--name", "MDF");
    await ok("closet", "wall", "P", "MDF", "--network", "others", "--rack", "existing");
    await ok("closet", "land-all", "P");
    const said = JSON.stringify(await ok("job", "check", "P"));
    expect(said).toContain("PoE: Switch SW-MDF is the owner's");
    expect(said).not.toContain("Paging:");
  }, 90_000);
});

/** Two Verkada doors home run to a closet AC42 on their old cable, and a third its existing intercom runs. */
async function retrofit(job: string, name = job) {
  await ok("job", "new", job, "--name", name);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "5,5", "--at", "9,5");
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--typical", "A40", "--at", "13,5");
  await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
}

describe("a door its existing Verkada intercom runs (job 07 gap 2)", () => {
  it("buys the door contact only, takes no panel port and no door license", async () => {
    await retrofit("I");
    const qty = async (part: RegExp) => rowsOf(await ok("schedule", "show", "I", "bom")).filter((row) => part.test(row["Part Number"] ?? "")).reduce((n, row) => n + Number(row.Qty), 0);
    const [contacts, licenses] = [await qty(/^4460A$/), await qty(/^LIC-AC/)];
    await ok("device", "delete", "I", "CR-1-03");
    // Taking the intercom door off takes one contact and nothing else: it bought no license and no reader.
    expect([contacts - (await qty(/^4460A$/)), licenses - (await qty(/^LIC-AC/))]).toEqual([1, 0]);
    expect(await parts("I")).not.toContain("TD53");
  }, 90_000);
});

describe("plot panel at-door (job 07 gap 1)", () => {
  it("job check offers it when doors keep their old cable", async () => {
    await retrofit("D");
    expect((await ok("job", "check", "D")).checks.controllerAtDoor).toBeUndefined();
    await ok("device", "status", "D", "CR-1-01", "CR-1-02", "replace", "--keep", "lock,contact,rex,cable");
    const hint = (await ok("job", "check", "D")).checks.controllerAtDoor;
    expect(hint).toEqual({ ok: true, hint: expect.stringContaining("CR-1-01, CR-1-02 keep their old cable, but 2 doors run home to a closet panel") });
    expect(hint.hint).toContain("plot panel at-door <job> <doors|all> --reuse-cable");
  }, 120_000);

  it("puts an AC12 at each door on the old drop, skips the intercom door, and names the empty panel", async () => {
    const done = await ok("panel", "at-door", "D", "all", "--reuse-cable");
    expect(done.atDoor).toEqual(["CR-1-01", "CR-1-02"]);
    expect(done.skipped).toEqual(["CR-1-03: its intercom runs it, so it takes no controller"]);
    expect(done.note).toMatch(/^ACP-1-01 runs no door now\. .*plot device delete <job> "ACP-1-01"\.$/);
    const acps = (await ok("device", "list", "D")).filter((d: any) => d.block === "ACP" && d.device !== "ACP-1-01");
    expect(acps.map((d: any) => [d.fields.model, d.fields.location])).toEqual([["AC12", "At door CR-1-01"], ["AC12", "At door CR-1-02"]]);
    const cable = rowsOf(await ok("schedule", "show", "D", "cable"));
    for (const acp of acps) expect(cable.find((row) => row.From === acp.device)?.["Cable Type"]).toMatch(/^Existing Cable Reused/);
    expect((await ok("job", "check", "D")).checks.controllerAtDoor).toBeUndefined();
    expect((await run("panel", "at-door", "D", "CR-1-01")).error).toMatch(/^No door here takes an AC12 at the door\. CR-1-01: it is on ACP-1-0\d, a controller at its door already\.$/);
  }, 120_000);

  it("job check offers it when the job names an IP reader system", async () => {
    await retrofit("S", "Replace the ISONAS system");
    expect((await ok("job", "check", "S")).checks.controllerAtDoor?.hint).toMatch(/^The job names "ISONAS", an IP reader on its own cable at each door, but 2 doors run home/);
  }, 120_000);
});
