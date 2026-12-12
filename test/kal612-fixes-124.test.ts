import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { keepsRow } from "../src/document/door-kept.ts";
import { recorderFor } from "../src/document/wall-fields/rack-fill.ts";

/**
 * Blind test set 7 round 3 (KAL-612), fixes 124: BOM words and small bugs.
 * 1. A new closet on a job the owner furnishes holds the owner's new rack, not "Existing Rack" (job 02).
 * 2. A camera Model typed with its maker in front ("Avigilon 15.0C-H5A-3MH") is its Typical's own: one BOM row (job 03).
 * 3. The recorder names the makers of the cameras it records, not "non-Verkada" (job 03, all Avigilon).
 * 4. `device block` takes the new Block's Typical and camera, or says what it kept (jobs 03 and 04).
 * 5. `block find` finds a Block by the model its Typical holds (job 04).
 * 6. A door that keeps every part its Typical has buys no junction box (job 04: ten kept E1 contacts).
 */

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-124-")); });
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
async function boxes(job: string, closet: string): Promise<{ tag: string; description: string }[]> {
  return (await ok("gear", "list", job, closet)).closets[0].boxes;
}
const rackRows = (rows: Row[]) => rows.filter((row) => /^RACK-/.test(row.Item ?? "")).map((row) => row.Description);

async function smallOwnerCloset(job: string, furnish: boolean, wall?: "existing"): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "wall", job, "MDF", "--network", "others", ...(wall ? ["--wall", wall] : []));
  if (furnish) await ok("job", "furnish", job, "owner");
  // Three Verkada cameras: no recorder, so the owner's small-site rack rule applies (rack-fill.ts ownersSmall).
  for (const x of [5, 6, 7]) await ok("device", "add", job, "--block", "Verkada CD43", "--sheet", "B01", "--at", `${x},5`);
}

describe("item 1: the owner's rack in a new closet", () => {
  it("reads Rack (by others) in a new closet the owner furnishes", async () => {
    await smallOwnerCloset("New", true);
    expect(rackRows(await bom("New"))).toEqual(["Rack (by others)"]);
  }, 120_000);

  it("still reads Existing Rack (by others) in an existing closet, and on a small site the owner does not furnish", async () => {
    await smallOwnerCloset("Old", true, "existing");
    // The owner's existing rack is no BOM line: Eastern Regional HS's calculator buys MA-EWR-10-17SD 0 in the school's rack (owner OK 2026-12-02).
    expect(rackRows(await bom("Old"))).toEqual([]);
    await smallOwnerCloset("Small", false);
    expect(rackRows(await bom("Small"))).toEqual([]); // Same evidence (owner OK 2026-12-02)
  }, 120_000);
});

describe("items 2 and 3: one camera row, and the recorder's words", () => {
  it("buys the same Typical on one row, typed with its maker or not, and names the recorded maker", async () => {
    await ok("job", "new", "Cams", "--name", "Cams");
    await ok("closet", "add", "Cams", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "Cams", "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "R46");
    await ok("device", "add", "Cams", "--block", "C", "--sheet", "B01", "--at", "6,5", "--typical", "R46", "--model", "Avigilon 15.0C-H5A-3MH");
    const rows = (await bom("Cams")).filter((row) => row["Part Number"] === "15.0C-H5A-3MH");
    expect(rows.map((row) => row.Qty)).toEqual(["2"]);
    const nvr = (await boxes("Cams", "MDF")).find((box) => /^NVR/.test(box.tag));
    expect(nvr?.description).toBe("Network Video Recorder for the Avigilon cameras (model per the camera schedule)");
  }, 120_000);

  it("lists two makers, and keeps the words plain when none is named", () => {
    expect(recorderFor(["Avigilon", "Axis"]).description).toBe("Network Video Recorder for the Avigilon and Axis cameras (model per the camera schedule)");
    expect(recorderFor([]).description).toBe("Network Video Recorder (model per the camera schedule)");
  });
});

describe("item 4: device block takes the new Block's Typical and camera", () => {
  it("follows the new Block's default, drops the old camera's Model, and names a Typical it kept", async () => {
    await ok("job", "new", "Swap", "--name", "Swap");
    await ok("closet", "add", "Swap", "--floor", "1", "--name", "MDF");
    await ok("block", "add", "Swap", "--name", "Dome", "--figure", "camera", "--prefix", "C", "--category", "Cameras", "--typical", "N60");
    await ok("block", "add", "Swap", "--name", "Dual", "--figure", "camera", "--prefix", "C", "--category", "Cameras", "--typical", "R40");
    await ok("device", "add", "Swap", "--block", "Dome", "--sheet", "B01", "--at", "5,5", "--typical", "N60", "--model", "Avigilon 4.0C-H6A-D1");
    await ok("device", "add", "Swap", "--block", "Dome", "--sheet", "B01", "--at", "8,5", "--typical", "R46");
    const list = async () => Object.fromEntries((await ok("device", "list", "Swap")).map((d: any) => [d.device, d]));
    const before = await list();
    const dual = (await ok("block", "list", "Swap")).find((b: any) => b.block === "Dual").defaultTypical;
    const reply = await ok("device", "block", "Swap", "C-1-01,C-1-02", "--block", "Dual");
    const after = await list();
    expect(after["C-1-01"].typical).toBe(dual);
    expect(after["C-1-01"].fields.model ?? "").toBe("");
    expect(reply.models).toEqual([expect.stringMatching(/^C-1-01 takes its Typical's camera, .*6\.0C-H5DH-DO1-IR, in place of the Model Avigilon 4\.0C-H6A-D1\./)]);
    // A Typical he gave that is not the old Block's default stays, and the reply says how to change it.
    expect(after["C-1-02"].typical).toBe(before["C-1-02"].typical);
    expect(reply.kept).toEqual([`C-1-02 keeps its Typical ${before["C-1-02"].typical}, not Dual's ${dual}. To use ${dual}: plot device set Swap C-1-02 --typical ${dual}.`]);
  }, 120_000);
});

describe("item 5: block find reads the model a Block's Typical holds", () => {
  it("finds the Block whose Typical buys the camera", async () => {
    await ok("job", "new", "Find", "--name", "Find");
    await ok("block", "add", "Find", "--name", "CM4", "--figure", "camera", "--prefix", "C", "--category", "Cameras", "--typical", "R41");
    expect((await ok("block", "find", "Find", "10.0C-H5DH-DO1-IR")).found.map((b: any) => b.block)).toEqual(["CM4"]);
  }, 120_000);
});

describe("item 6: a door that keeps all it has buys no box", () => {
  it("keeps the box of a contact-only door that keeps its contact", () => {
    const e1 = { parts: [{ description: "Door Position Switch", partNumber: "DPS-M" }, { description: "Input Monitor Module", partNumber: "MR16IN" }, { description: "Junction Box", partNumber: "" }] } as never;
    const box = { description: "Junction Box", partNumber: "" };
    expect(keepsRow({ fields: { kept: "Contact" } }, box, e1)).toBe(true);
    expect(keepsRow({ fields: {} }, box, e1)).toBe(false);
    const a51 = { parts: [{ description: "Electric Strike", partNumber: "6211" }, { description: "Door Position Switch", partNumber: "DPS-M" }, { description: "Junction Box", partNumber: "" }] } as never;
    expect(keepsRow({ fields: { kept: "Contact" } }, box, a51)).toBe(false);
    expect(keepsRow({ fields: { kept: "Lock, Contact" } }, box, a51)).toBe(true);
  });

  it("counts no junction box for the kept E1 doors in the BOM", async () => {
    await ok("job", "new", "Keep", "--name", "Keep");
    await ok("closet", "add", "Keep", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "Keep", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--closet", "MDF");
    for (const x of [8, 9, 10]) await ok("device", "add", "Keep", "--block", "DC", "--sheet", "B01", "--at", `${x},5`, "--closet", "MDF");
    await ok("device", "set", "Keep", "DC-1-01,DC-1-02,DC-1-03", "--typical", "E1");
    const boxQty = async () => (await bom("Keep")).filter((row) => /^Junction Box/.test(row.Description ?? "")).map((row) => row.Qty);
    expect(await boxQty()).toEqual(["3"]);
    await ok("device", "status", "Keep", "DC-1-01,DC-1-02", "new", "--keep", "contact");
    expect(await boxQty()).toEqual(["1"]);
  }, 120_000);
});
