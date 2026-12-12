import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fix 183 (blind test set 11, round 3, jobs 01 and 04). Job 01 (NCC, Worcester): the BOM listed one owner switch
 * where the MDF's wall layout draws three (bug B1); labor had no row to mount the patch panels and cable managers Plot
 * buys (typed 9 x 1.5 h); labor read 4 of 5 doors on A64 as interior from their Location words ("Exit"), though the bid
 * puts each A1210 "inside the building, directly above the door it controls" (spec p.6); and the Axis cameras' rows
 * named the i-PRO calculator. Job 04 (DLMS): the corner detail drew "Exterior Soffit" over its corner bracket.
 */

const NET = "Net";
const DOORS = "Doors";
const CAMS = "Cams";
const CORNER = "Corner";

const spots = (n: number): string[] => Array.from({ length: n }, (_, i) => ["--at", `${2 + (i % 10)},${2 + Math.floor(i / 10)}`]).flat();

const cli = useJob(async (c) => {
  // An MDF on the owner's network with 100 one-jack outlets: more drops than two 48-port switches hold.
  await c.ok("job", "new", NET, "--name", "Net School");
  await c.ok("closet", "add", NET, "--floor", "1", "--name", "MDF");
  await c.ok("closet", "wall", NET, "MDF", "--network", "others");
  await c.ok("device", "add", NET, "--block", "Data outlet", "--sheet", "B01", "--typical", "library:J1", ...spots(100));
  await c.ok("closet", "land-all", NET);
  // Card doors: two on A64 whose Locations say only "Exit" or "Office", one on the default reader Typical.
  await c.ok("job", "new", DOORS, "--name", "Door School");
  await c.ok("closet", "add", DOORS, "--floor", "1", "--name", "MDF");
  await c.ok("device", "add", DOORS, "--block", "CR", "--sheet", "B01", "--typical", "library:A64", "--at", "3,3", "--location", "Corridor West End Exit");
  await c.ok("device", "add", DOORS, "--block", "CR", "--sheet", "B01", "--typical", "library:A65", "--at", "5,3", "--location", "Pass Thru Exit");
  await c.ok("device", "add", DOORS, "--block", "CR", "--sheet", "B01", "--at", "7,3", "--location", "Corridor West End Exit");
  await c.ok("device", "add", DOORS, "--block", "CR", "--sheet", "B01", "--at", "9,3", "--location", "Exterior door to the yard");
  // An Axis dome and an i-PRO dome.
  await c.ok("job", "new", CAMS, "--name", "Camera School");
  await c.ok("closet", "add", CAMS, "--floor", "1", "--name", "MDF");
  await c.ok("device", "add", CAMS, "--block", "C", "--sheet", "B01", "--typical", "library:N57", "--at", "3,3", "--location", "Corridor");
  await c.ok("device", "add", CAMS, "--block", "i-PRO WV-S2236LA", "--sheet", "B01", "--at", "5,3", "--location", "Office");
  // The DLMS corner camera.
  await c.ok("job", "new", CORNER, "--name", "Corner School");
  await c.ok("device", "add", CORNER, "--block", "C", "--sheet", "B01", "--at", "4,4", "--typical", "library:R56");
});
const { ok } = cli;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; qty: number; hours: number | null; devices: string[]; source: string; calculator: string; task: string };
type Box = { tag: string; kind: string; by: string };
const boxes = async (job: string): Promise<Box[]> => (await ok("gear", "list", job, "MDF")).closets.flatMap((closet: { boxes: Box[] }) => closet.boxes);
const bomRows = async (job: string): Promise<Record<string, string>[]> => (await ok("schedule", "show", job, "bom")).groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
const lines = async (job: string): Promise<Line[]> => (await ok("labor", "show", job)).lines;

describe("fix 183: owner switches, panel labor, door side, camera source, corner words", { timeout: 300_000 }, () => {
  it("counts every owner switch the wall layout draws and lists each one under Where", async () => {
    const switches = (await boxes(NET)).filter((box) => box.kind === "networkSwitch");
    expect(switches.length).toBeGreaterThan(1);
    expect(switches.every((box) => box.by === "others")).toBe(true);
    const rows = (await bomRows(NET)).filter((row) => /owner's .*PoE switch/.test(row.Description ?? ""));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ Item: "Network Switch", Qty: String(switches.length) });
    for (const box of switches) expect(rows[0]!.Where).toContain(box.tag);
  });

  it("gives the patch panels and cable managers you buy a mount row from the fiber calculator's rack enclosure row", async () => {
    const bought = (await boxes(NET)).filter((box) => (box.kind === "patchPanel" || box.kind === "cableManager") && box.by !== "others");
    expect(bought.length).toBeGreaterThan(0);
    const row = (await lines(NET)).find((line) => line.rate === "cabling.panel")!;
    expect(row).toMatchObject({ qty: bought.length, hours: bought.length * 0.5, calculator: "cabling" });
    expect(row.source).toMatch(/Fiber Calculator!C101/);
    // The copper total still ends on a whole hour (C23).
    const copper = (await lines(NET)).filter((line) => line.calculator === "cabling").reduce((sum, line) => sum + (line.hours ?? 0), 0);
    expect(Math.abs(copper - Math.round(copper))).toBeLessThan(0.02);
  });

  it("reads a door's side from its Typical first, and from its Location words only when the Typical does not say", async () => {
    const all = await lines(DOORS);
    const exterior = all.find((line) => line.rate === "ac.side.exterior")!;
    const interior = all.find((line) => line.rate === "ac.side.interior")!;
    // A64 and A65 hang the A1210 "inside the building, directly above the door it controls" (NCC spec p.6).
    expect(exterior.devices).toEqual(expect.arrayContaining(["CR-1-01", "CR-1-02", "CR-1-04"]));
    expect(interior.devices).toEqual(["CR-1-03"]);
  });

  it("names a camera source that fits any maker for an Axis camera, with the same hours", async () => {
    const all = await lines(CAMS);
    const axis = all.find((line) => line.rate === "ipro.indoor" && line.calculator === "video")!;
    const ipro = all.find((line) => line.rate === "ipro.indoor" && line.calculator === "ipro")!;
    expect(axis).toMatchObject({ hours: 1, devices: ["C-1-01"] });
    expect(axis.source).not.toMatch(/i-PRO/);
    expect(axis.source).toMatch(/^EDC Video Surveillance Calculator 3\.4 \(Drinq Linq\), CORP PRICE!C3/);
    expect(ipro.source).toMatch(/^EDC i-PRO Video Surveillance Calculator 3\.4/);
  });

  it("draws the corner camera on its corner bracket, not under a soffit, and keeps Axis's own product name", async () => {
    const out = path.join(cli.root(), "r56.svg");
    await ok("typical", "render", CORNER, "R56", "--out", out);
    const svg = readFileSync(out, "utf8");
    expect(svg).not.toContain("Exterior Soffit");
    expect(svg).toContain("Corner Mounted - Exterior");
    expect(svg).toContain("Panoramic Camera");
  });
});
