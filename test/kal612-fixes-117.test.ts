import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Blind test set 7 round 2 (KAL-612), fixes 117: owner-furnished parts and BOM words.
 * 1. An owner's motion sensor typed "Owner-furnished motion sensor" prints that Model, not Verkada BR11 (job 02).
 * 2. On a job the owner furnishes, a closet not marked existing holds the owner's new switch, not an existing one (job 02).
 * 3. A kept door contact on an E1 door is not bought (job 04: 45 DPS-M where 35 were new).
 * 4. A kept door with no reader says what it keeps, not "existing reader" (job 03: A2 strike doors and E1 doors).
 * 5. Handing the recorder to the owner leaves the owner's existing closet as it was (job 03: TC-B and TC-A).
 * 6. `job check` says when Plot gave the patch panels to the owner, with the command that buys them again (job 03).
 */

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-117-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
type Row = Record<string, string>;
async function bom(job: string): Promise<Row[]> {
  const table = await ok("schedule", "show", job, "bom");
  return table.groups.flatMap((group: { rows: { cells: Row }[] }) => group.rows.map((row) => row.cells));
}
async function gear(job: string, closet: string): Promise<{ tag: string; maker: string; model: string; description: string }[]> {
  return (await ok("gear", "list", job, closet)).closets[0].boxes;
}

async function ownerJob(job: string, wall?: "existing"): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "wall", job, "MDF", "--network", "others", ...(wall ? ["--wall", wall] : []));
  await ok("job", "furnish", job, "owner");
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "5,5", "--model", "Owner-furnished burglar alarm panel");
  for (const x of [8, 9]) await ok("device", "add", job, "--block", "MS", "--sheet", "B01", "--at", `${x},5`, "--model", "Owner-furnished motion sensor");
  for (const x of [4, 5, 6, 7, 8, 9]) await ok("device", "add", job, "--block", "C", "--sheet", "B01", "--at", `${x},8`, "--model", "Owner-furnished IP camera");
}

describe("items 1 and 2: owner-furnished words", () => {
  it("prints the owner's motion sensor by its Model, and the owner's new switch in a new closet", async () => {
    await ownerJob("Own");
    const rows = await bom("Own");
    const sensor = rows.find((row) => row.Item === "I4")!;
    expect(sensor).toMatchObject({ Manufacturer: "", "Part Number": "Owner-furnished motion sensor", Qty: "2" });
    // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4; rules: Plot is sold to any contractor), owner OK 2026-12-02
    expect(sensor.Description).toBe("I4 Wired Motion Sensor on an Alarm Zone (owner furnished, contractor installs)");
    // The panel's heading keeps its own words, not the maker's model.
    // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4; rules: Plot is sold to any contractor), owner OK 2026-12-02
    expect(rows.find((row) => row.Item === "I1")?.Description).toBe("I1 Alarm Panel Head End (Battery, Cellular, Expander Bus, Fire Alarm Tie-In) (owner furnished, contractor installs)");
    expect(rows.map((row) => `${row.Description} ${row.Manufacturer} ${row["Part Number"]}`).join("\n")).not.toMatch(/Verkada|BR11|BP52/);
    expect(rows.find((row) => /^Network Switch/.test(row.Description ?? ""))?.Description).toBe("Network Switch, the owner's PoE switch (by others)");
  }, 120_000);

  it("keeps the existing words in a closet marked existing, and a contractor's motion sensor still buys BR11", async () => {
    await ownerJob("Old", "existing");
    expect((await bom("Old")).find((row) => /^Network Switch/.test(row.Description ?? ""))?.Description).toBe("Network Switch, the owner's existing PoE switch (by others)");
    await ok("job", "new", "Ours", "--name", "Ours");
    await ok("closet", "add", "Ours", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "Ours", "--block", "BP", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "Ours", "--block", "MS", "--sheet", "B01", "--at", "8,5");
    expect((await bom("Ours")).find((row) => row.Item === "I4")).toMatchObject({ Manufacturer: "Verkada", "Part Number": "BR11", Qty: "1" });
  }, 120_000);
});

describe("items 3 and 4: kept doors with no reader", () => {
  it("buys no kept contact, and words each kept door by what it has", async () => {
    await ok("job", "new", "Keep", "--name", "Keep");
    await ok("closet", "add", "Keep", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "Keep", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--closet", "MDF");
    for (const x of [8, 9, 10]) await ok("device", "add", "Keep", "--block", "DC", "--sheet", "B01", "--at", `${x},5`, "--closet", "MDF");
    await ok("device", "set", "Keep", "DC-1-01,DC-1-02,DC-1-03", "--typical", "E1");
    await ok("typical", "new", "Keep", "--from-library", "A51");
    for (const x of [13, 14]) await ok("device", "add", "Keep", "--block", "D", "--sheet", "B01", "--at", `${x},5`, "--closet", "MDF", "--typical", "A51");
    await ok("device", "status", "Keep", "DC-1-01,DC-1-02", "new", "--keep", "contact");
    await ok("device", "status", "Keep", "D-1-01", "new", "--keep", "all");
    const rows = await bom("Keep");
    const e1 = rows.filter((row) => row.Item === "E1" && /^E1 /.test(row.Description ?? ""));
    expect(e1.map((row) => [row.Description, row.Qty])).toEqual([
      ["E1 Door Monitor Point, Door Contact on an Input Monitor Module (Mercury MR16IN) (existing contact, kept)", "0"],
      ["E1 Door Monitor Point, Door Contact on an Input Monitor Module (Mercury MR16IN)", "1"],
    ]);
    const a51 = rows.filter((row) => row.Item === "A51" && /^A51 /.test(row.Description ?? ""));
    expect(a51.map((row) => [row.Description, row.Qty])).toEqual([
      ["A51 Locked Door, No Reader, Electric Strike, Door Contact (existing lock and contact, kept)", "0"],
      ["A51 Locked Door, No Reader, Electric Strike, Door Contact", "1"],
    ]);
    expect(rows.map((row) => row.Description).join("\n")).not.toMatch(/existing reader/);
    // The kept strike is not bought either.
    expect(rows.find((row) => /^Electric Strike/.test(row.Description ?? ""))?.Qty).toBe("1");
  }, 120_000);
});

describe("item 5: the recorder handed to the owner in the owner's existing closet", () => {
  it("leaves the rack, switch, PDU and UPS the owner's existing gear", async () => {
    await ok("job", "new", "Rec", "--name", "Rec");
    await ok("closet", "add", "Rec", "--floor", "1", "--name", "MDF");
    await ok("closet", "wall", "Rec", "MDF", "--wall", "existing", "--network", "others");
    for (const x of [4, 5, 6, 7, 8, 9]) await ok("device", "add", "Rec", "--block", "C", "--sheet", "B01", "--at", `${x},6`, "--model", "Axis P3265-LVE");
    const words = (boxes: { tag: string; maker: string; model: string; description: string }[]) => Object.fromEntries(boxes.filter((box) => /^(RACK|SW|PDU|UPS)/.test(box.tag)).map((box) => [box.tag.replace(/-.*/, ""), `${box.maker} ${box.model} ${box.description}`.trim()]));
    const before = words(await gear("Rec", "MDF"));
    expect(before).toEqual({ RACK: "Existing Rack (by others)", SW: "Owner's existing PoE switch, field verify", PDU: "Owner's existing rack PDU, field verify", UPS: "Owner's existing UPS, field verify" });
    await ok("gear", "set", "Rec", "MDF", "NVR-1", "--by", "others");
    expect(words(await gear("Rec", "MDF"))).toEqual(before);
    expect((await bom("Rec")).map((row) => row.Description).join("\n")).not.toMatch(/Existing Rack \(by others\)/); // the owner's existing rack is no BOM line: Eastern Regional HS calculator, rack 0 (owner OK 2026-12-02)
  }, 120_000);
});

describe("item 6: job check names patch panels Plot gave to the owner", () => {
  it("hints with the command that buys them again, and stops once you pick", async () => {
    await ownerJob("Hint");
    const checks = (await ok("job", "check", "Hint")).checks;
    expect(checks.panelsToOwner).toMatchObject({ ok: true, closets: ["MDF"], patchPanels: 1 });
    expect(checks.panelsToOwner.hint).toBe("Most new data drops in MDF serve owner-furnished Devices, so Plot gives its patch panel to the owner, and the Bill of Materials buys none. If you pull and land those drops on your own patch panels, buy them again: plot closet wall Hint MDF --patch-panels contractor."); // Plot is sold to any contractor (fix 160; KAL-612 fix 168, set 1 replay typed --by edc); owner OK 2026-12-02.
    await ok("closet", "wall", "Hint", "MDF", "--patch-panels", "edc");
    expect((await ok("job", "check", "Hint")).checks.panelsToOwner).toBeUndefined();
  }, 180_000);
});
