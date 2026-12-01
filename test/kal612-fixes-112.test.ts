import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { GEAR } from "../src/document/wall-fields/catalog.ts";
import { unnamedOwners } from "../src/document/wall-fields/rack-fill.ts";

/**
 * Blind test set 7 round 1 (KAL-612), fixes 112: owner-furnished and by others.
 * - A Device marked owner with no Typical (job 02's master station) is listed, not bought.
 * - `job furnish <job> owner` (job 02, Yonkers spec 1.01 b): every Device turns owner furnished, now and when placed
 *   later; its Typical's own parts and its panel's supplies and batteries are the owner's; the boxes are bought.
 * - A new closet whose patch panels are by others holds the owner's new gear, not "existing, field verify" (job 01).
 * - A closet on the owner's network whose drops serve mostly owner-furnished Devices lands on the owner's patch panels
 *   (job 04), while one of the contractor's own cameras keeps buying them (set 1 Bellmawr).
 */

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-112-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
type Row = Record<string, string>;
async function bom(job: string): Promise<{ heading: string; cells: Row }[]> {
  const table = await ok("schedule", "show", job, "bom");
  return table.groups.flatMap((group: { heading: string; rows: { cells: Row }[] }) => group.rows.map((row) => ({ heading: group.heading, cells: row.cells })));
}
const spots = (n: number): string[] => Array.from({ length: n }, (_, i) => ["--at", `${4 + i},6`]).flat();

describe("item 1: owner furnished", () => {
  it("lists an owner-furnished master station with no Typical, not as a purchase", async () => {
    await ok("job", "new", "DS", "--name", "DS");
    await ok("closet", "add", "DS", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "DS", "--block", "DS", "--sheet", "B01", "--at", "9,6", "--model", "IX-MV7-W");
    const bought = (await bom("DS")).find((row) => row.cells.Item === "DS")!;
    expect(bought.cells.Description).not.toMatch(/owner furnished/);
    await ok("device", "status", "DS", "DS-1-01", "owner");
    const listed = (await bom("DS")).find((row) => row.cells.Item === "DS")!;
    expect(listed.cells.Description).toMatch(/\(owner furnished, install only\)$/);
  }, 90_000);

  it("keeps one owner-furnished door narrow with no job setting: its contact and lock supply are still bought", async () => {
    await ok("job", "new", "One", "--name", "One");
    await ok("closet", "add", "One", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "One", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--closet", "MDF");
    await ok("device", "add", "One", "--block", "CR", "--sheet", "B01", "--at", "8,5", "--typical", "A1", "--closet", "MDF");
    await ok("device", "status", "One", "CR-1-01", "owner");
    const rows = await bom("One");
    expect(rows.find((row) => row.cells.Description === "Door Contact")?.cells["Part Number"]).toBe("4460A");
    expect(rows.find((row) => /^Lock Power Supply/.test(row.cells.Description ?? ""))?.cells.Description).not.toMatch(/by others/);
    expect(rows.find((row) => /^Junction Box/.test(row.cells.Description ?? ""))?.cells.Description).toMatch(/by others/);
    expect((await ok("job", "furnish", "One")).furnish).toBe("contractor");
  }, 90_000);

  it("job furnish owner: the owner's devices, parts, supplies and batteries are listed, the boxes bought", async () => {
    await ok("job", "new", "Own", "--name", "Own");
    await ok("closet", "add", "Own", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "Own", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--closet", "MDF");
    await ok("device", "add", "Own", "--block", "CR", "--sheet", "B01", "--at", "8,5", "--typical", "A1", "--closet", "MDF");
    const set = await ok("job", "furnish", "Own", "owner");
    expect(set).toMatchObject({ furnish: "owner", ownerFurnished: 2 });
    // A Device placed later comes in owner furnished too.
    await ok("device", "add", "Own", "--block", "CR", "--sheet", "B01", "--at", "11,5", "--typical", "A1", "--closet", "MDF");
    const list = await ok("device", "list", "Own");
    expect(list.map((device: { status?: string }) => device.status)).toEqual(["owner", "owner", "owner"]);
    const rows = await bom("Own");
    const contact = rows.find((row) => /^Door Contact/.test(row.cells.Description ?? ""))!;
    expect(contact.cells).toMatchObject({ Description: "Door Contact (owner furnished, install only)", Qty: "2" });
    expect(rows.filter((row) => row.cells.Description === "Door Contact")).toEqual([]);
    expect(rows.find((row) => /^Junction Box/.test(row.cells.Description ?? ""))?.cells).toMatchObject({ Description: 'Junction Box, 4" Square', Qty: "2" });
    // The door hardware stays the Typical's: A1's lock is by others.
    expect(rows.find((row) => /^Electrified Mortise Lock/.test(row.cells.Description ?? ""))?.cells.Description).toMatch(/\(by others\)$/);
    for (const head of rows.filter((row) => row.heading === "Head End" && /^(Supply|Battery|Board|Enclosure)$/.test(row.cells.Item ?? ""))) {
      expect(head.cells.Description, head.cells.Item).toMatch(/\(by others\)$/);
    }
    expect((await ok("job", "furnish", "Own")).furnish).toBe("owner");
    const back = await ok("job", "furnish", "Own", "contractor");
    expect(back.note).toMatch(/3 Devices are still owner furnished/);
    expect((await ok("job", "furnish", "Own")).furnish).toBe("contractor");
    expect((await runCommand(root, ["job", "furnish", "Own", "maybe"])).ok).toBe(false);
  }, 120_000);
});

describe("item 2: the owner's gear in a new closet", () => {
  it("names the owner's new switch, PDU and UPS with nothing to field verify", () => {
    expect(unnamedOwners(GEAR.UPS!, false).description).toBe("Owner's UPS");
    expect(unnamedOwners(GEAR.PDU!, false).description).toBe("Owner's rack PDU");
    expect(unnamedOwners(GEAR.UPS!).description).toBe("Owner's existing UPS, field verify");
  });

  it("a fit-out closet with its patch panels by others prints the owner's PoE switch, not an existing one", async () => {
    await ok("job", "new", "Fit", "--name", "Fit");
    await ok("closet", "add", "Fit", "--floor", "1", "--name", "MDF", "--backbone", "none");
    await ok("device", "add", "Fit", "--block", "CM42", "--sheet", "B01", ...spots(6), "--closet", "MDF");
    await ok("closet", "wall", "Fit", "MDF", "--patch-panels", "others");
    const gear = await ok("gear", "list", "Fit", "MDF");
    expect(JSON.stringify(gear)).not.toMatch(/Owner's existing/);
    const sw = (await bom("Fit")).find((row) => /Network Switch/.test(row.cells.Description ?? ""));
    expect(sw?.cells.Description).toBe("Network Switch, the owner's PoE switch (by others)");
    await ok("closet", "wall", "Fit", "MDF", "--wall", "existing");
    expect(JSON.stringify(await ok("gear", "list", "Fit", "MDF"))).toMatch(/Owner's existing PoE switch, field verify/);
  }, 120_000);
});

describe("item 3: patch panels in a closet on the owner's network", () => {
  const panels = async (job: string) => (await bom(job)).filter((row) => /patch panel/i.test(row.cells.Description ?? "") && !/by others/i.test(row.cells.Description ?? ""));

  it("lands mostly owner-furnished drops on the owner's panels; the contractor's own cameras keep buying them", async () => {
    await ok("job", "new", "PP", "--name", "PP");
    await ok("closet", "add", "PP", "--floor", "1", "--name", "MDF", "--wall", "existing", "--backbone", "none");
    await ok("device", "add", "PP", "--block", "CM42", "--sheet", "B01", ...spots(6), "--closet", "MDF");
    expect((await panels("PP")).length).toBeGreaterThan(0);
    await ok("device", "status", "PP", "C-1-01", "C-1-02", "C-1-03", "C-1-04", "owner");
    expect(await panels("PP")).toEqual([]);
    expect((await ok("job", "check", "PP")).checks.ownersPatchPanels).toBeUndefined();
    await ok("closet", "wall", "PP", "MDF", "--patch-panels", "edc");
    expect((await panels("PP")).length).toBeGreaterThan(0);
    await ok("closet", "wall", "PP", "MDF", "--patch-panels", "others");
    expect(await panels("PP")).toEqual([]);
  }, 120_000);
});
