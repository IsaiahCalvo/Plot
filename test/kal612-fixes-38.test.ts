import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { GEAR } from "../src/document/wall-fields/catalog.ts";
import { SHELF_UPS_AMPS } from "../src/document/wall-fields/rack-fill.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * Fixes 38 (KAL-612): blind test set 2, round 4, cameras and head end (04 Drinq Linq, 06 Hillsdale Memorial Park).
 * Each test names the gap it closes. EDC's answers: Drinq Linq's i-PRO calculator 3.4, Hillsdale's Verkada calculator 3.7.
 */

const LOT = "Lot";
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Box = { tag: string; kind: string; model: string; where: string; amps: number | null; why: string };
const boxes = async (): Promise<Box[]> => ((await ok("gear", "list", LOT, "MDF")).closets as { boxes: Box[] }[])[0]!.boxes;
type Row = { cells: Record<string, string> };
const headEnd = async (): Promise<Record<string, string>[]> => {
  const bom = (await ok("schedule", "show", LOT, "bom")) as { groups: { heading: string; rows: Row[] }[] };
  return (bom.groups.find((g) => g.heading === "Head End")?.rows ?? []).map((row) => row.cells);
};

/** A park with a plan 400 ft across, an MDF on EDC's network. */
beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-fixes38-"));
  await ok("job", "new", LOT, "--name", LOT, "--systems", "Video Surveillance");
  await ok("sheet", "plan", LOT, "B01", "--file", AERIAL);
  await ok("sheet", "scale", LOT, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
  await ok("closet", "add", LOT, "--floor", "1", "--room", "101");
  await ok("closet", "wall", LOT, "MDF", "--network", "edc");
}, 120_000);
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** Six Verkada CH52-E cameras homed to the MDF: more than four, so not the small 4U fill. */
async function sixCameras(): Promise<void> {
  for (const at of ["17,8", "18,8", "19,8", "20,8", "21,8", "22,8"]) await ok("device", "add", LOT, "--block", "CH52-E", "--sheet", "B01", "--at", at, "--closet", "MDF");
}

describe("item 1: every camera counts on the switch, and the JL809A has amps (job 06 bugs 1 and 2)", () => {
  it("lands extended-reach A8 runs on the switch with the A7 ones", async () => {
    await sixCameras();
    await ok("device", "set", LOT, "C-1-01", "C-1-02", "C-1-03", "--cable", "A8");
    const sw = (await boxes()).find((b) => b.kind === "networkSwitch")!;
    expect(sw).toMatchObject({ model: "JL809A", why: "Switches 6 drops" });
  }, 60_000);

  it("takes the JL809A's 790 W from HPE's QuickSpecs, so the rack power table is not 0.00 A", async () => {
    expect(GEAR.SW48BT!.amps).toBe(6.6);
    await sixCameras();
    expect((await boxes()).find((b) => b.kind === "networkSwitch")?.amps).toBe(6.6);
  }, 60_000);
});

describe("item 2: a camera closet's head end is what EDC's camera calculators buy (job 06 gap 3, job 04 gap 4)", () => {
  it("puts the one switch in a 6U wall rack with EDC's 1500 VA shelf UPS: no patch panel, cable manager or PDU", async () => {
    await sixCameras();
    const list = await boxes();
    expect(list.map((b) => b.kind).sort()).toEqual(["networkSwitch", "rack", "ups"]);
    expect(list.find((b) => b.kind === "rack")).toMatchObject({ model: "EGAV-PRE6U600D" });
    // gear list names the part the BOM buys: Hillsdale Verkada calculator 3.7 row 42 LENSUPS1500a (owner OK 2026-12-02).
    expect(list.find((b) => b.kind === "ups")).toMatchObject({ model: "LENSUPS1500a", where: "wall", why: "Backs up the rack" });
  }, 60_000);

  it("lists the camera closet's UPS under Network as LENSUPS1500a, as the camera calculators write it (job 04 bug 1)", async () => {
    await sixCameras();
    const ups = (await headEnd()).find((row) => row.Item === "UPS-1")!;
    expect(ups).toMatchObject({ System: "Network", "Part Number": "LENSUPS1500a" });
    expect((await headEnd()).some((row) => /Patch Panel|PDU|Cable Manager/.test(row.Description ?? ""))).toBe(false);
  }, 60_000);

  it("keeps the rack kit when he picks a rack, the network is the owner's, or a door shares the closet", async () => {
    await sixCameras();
    await ok("closet", "wall", LOT, "MDF", "--rack", "12");
    expect((await boxes()).some((b) => b.kind === "patchPanel")).toBe(true);
    await ok("closet", "wall", LOT, "MDF", "--rack", "auto");
    expect((await boxes()).some((b) => b.kind === "patchPanel")).toBe(false);
    await ok("device", "add", LOT, "--block", "CR", "--sheet", "B01", "--at", "23,9", "--closet", "MDF");
    expect((await boxes()).some((b) => b.kind === "patchPanel")).toBe(true);
  }, 60_000);

  it("sizes the shelf UPS to the load: a 1500 VA UPS carries about 10 A", () => {
    expect(SHELF_UPS_AMPS).toBe(10);
    expect(GEAR.SW48BT!.amps!).toBeLessThanOrEqual(SHELF_UPS_AMPS);
  });
});

describe("item 4: labor has the camera calculators' project management and cabling minimum (Nightly; jobs 04 and 06)", () => {
  beforeAll(() => void setNightlyForRun(true));
  afterAll(() => void setNightlyForRun(null));
  type Line = { rate: string; qty: number; hours: number | null; dollars: number };
  const lines = async (): Promise<Record<string, Line>> => Object.fromEntries(((await ok("labor", "show", LOT)).lines as Line[]).map((line) => [line.rate, line]));

  it("prices Verkada project management as calculator 3.7 does: $14 a camera and $110.50 a switch", async () => {
    await sixCameras();
    const by = await lines();
    expect(by["vk.pm.camera"]).toMatchObject({ qty: 6, hours: null, dollars: 84 });
    expect(by["vk.pm.switch"]).toMatchObject({ qty: 1, dollars: 110.5 });
    // The set-up and switch lines keep the other 60 % and 90 %, so nothing counts twice.
    expect(by["vk.setup"]).toMatchObject({ qty: 6, hours: 0.54 });
    expect(by["vk.switch"]).toMatchObject({ qty: 1, hours: 4.41 });
    expect(by["vk.cabling.min"]).toBeUndefined();
  }, 60_000);

  it("tops a small Verkada job's cabling up to the calculator's $1,400 minimum", async () => {
    await ok("device", "add", LOT, "--block", "CH52-E", "--sheet", "B01", "--at", "17,8", "--closet", "MDF");
    const by = await lines();
    const cabling = ["vk.indoor", "vk.outdoor", "vk.run"].reduce((sum, id) => sum + (by[id]?.dollars ?? 0), 0);
    expect(cabling).toBeGreaterThan(0);
    expect(by["vk.cabling.min.small"]).toMatchObject({ qty: 1, hours: null, dollars: 1400 - cabling });
  }, 60_000);

  it("bills the i-PRO calculator's $1,400 cabling and $50 project management floors, as Drinq Linq's does", async () => {
    await ok("device", "add", LOT, "--block", "i-PRO WV-S22500-V3L", "--sheet", "B01", "--at", "17,8", "--closet", "MDF");
    const by = await lines();
    expect(by["ipro.cabling.min"]).toMatchObject({ qty: 1, dollars: 1400 });
    expect(by["ipro.pm.min"]).toMatchObject({ qty: 1, dollars: 50 });
  }, 60_000);
});
