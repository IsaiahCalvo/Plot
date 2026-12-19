import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** Blind test set 2, jobs 01 (Beaufort County Schools intercom doors) and 02 (OneKey Hackensack): fixes 28 under KAL-612. */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-b2f28-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as any;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
const qty = (rows: Record<string, string>[], part: string): number => rows.filter((row) => row["Part Number"] === part).reduce((sum, row) => sum + Number(row.Qty), 0);
const a39 = () => builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-door-a39")!;

describe("item 1 and 2: A39, the TD53 door with a door contact, no REX, and the strike on a security relay", () => {
  it("passes the circuit checker, has no REX, and lands the door contact on IN 1", () => {
    const wiring = a39().wiring!;
    expect(checkCircuit(wiring).problems.filter((p) => !p.excepted)).toEqual([]);
    expect(wiring.parts.some((p) => p.kind === "rex")).toBe(false);
    const l3 = wiring.cables.find((c) => c.code === "L3")!;
    expect(l3.homeTerminals).toEqual({ Red: "IN1", Black: "GND" });
  });

  it("draws the security relay: RS-485 White A and Green B, and the strike on its NO and COM", () => {
    const wiring = a39().wiring!;
    const g1 = wiring.cables.find((c) => c.code === "G1")!;
    const l4 = wiring.cables.find((c) => c.code === "L4")!;
    expect(g1.home).toMatch(/Security Relay \(ACC-IOX-RELAY\)/);
    expect(g1.homeTerminals).toEqual({ White: "A", Green: "B" });
    expect(l4.home).toMatch(/Security Relay/);
    expect(l4.homeTerminals).toEqual({ Red: "NO", Black: "COM" });
    expect(wiring.notes!.paragraphs.join(" ")).toMatch(/ACC-IOX-RELAY install guide/);
  });

  it("a job on A39 buys the relay and no lock supply or motion sensor, and the riser runs A1, G1 and L4 to the IDF", async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("closet", "add", "B", "--floor", "1", "--name", "IDF");
    await ok("device", "add", "B", "--block", "IC", "--sheet", "B01", "--at", "5,5", "--typical", "library:A39", "--location", "Door 1, outside");
    await ok("device", "add", "B", "--block", "IC", "--sheet", "B01", "--at", "9,5", "--typical", "library:A39", "--location", "Door 2, outside");
    const bom = rowsOf(await ok("schedule", "show", "B", "bom"));
    expect(qty(bom, "TD53")).toBe(2);
    expect(qty(bom, "ACC-IOX-RELAY")).toBe(2);
    expect(qty(bom, "4460A")).toBe(2);
    for (const gone of ["DS160", "AL600ULACM", "AL175ULX", "BT126"]) expect(qty(bom, gone)).toBe(0);
    const riser = await ok("riser", "show", "B");
    expect(JSON.stringify(riser)).toMatch(/\(2\) A1, \(2\) G1, \(2\) L4/);
  }, 90_000);
});

describe("items 3 and 4: the TD53 angle mount and the card box", () => {
  it("each TD53 on a wall buys an ACC-INT-ANGLE-2; a flush one or a typed line does not", async () => {
    await ok("job", "new", "M", "--name", "M");
    await ok("closet", "add", "M", "--floor", "1", "--name", "IDF");
    await ok("device", "add", "M", "--block", "IC", "--sheet", "B01", "--at", "5,5", "--typical", "library:A9", "--location", "Front door");
    await ok("device", "add", "M", "--block", "IC", "--sheet", "B01", "--at", "9,5", "--typical", "library:A9", "--location", "Side door", "--surface", "Flush in the wall");
    expect(qty(rowsOf(await ok("schedule", "show", "M", "bom")), "ACC-INT-ANGLE-2")).toBe(1);
    await ok("bom", "add", "M", "--description", "TD53 Angle Mount", "--maker", "Verkada", "--part", "ACC-INT-ANGLE-2", "--qty", "2");
    expect(qty(rowsOf(await ok("schedule", "show", "M", "bom")), "ACC-INT-ANGLE-2")).toBe(2);
  }, 90_000);

  it("a job with new Verkada readers buys one ACC-EV3-1 box; intercoms alone buy none", async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("closet", "add", "R", "--floor", "1", "--name", "IDF");
    await ok("device", "add", "R", "--block", "IC", "--sheet", "B01", "--at", "3,5", "--typical", "library:A9");
    expect(qty(rowsOf(await ok("schedule", "show", "R", "bom")), "ACC-EV3-1")).toBe(0);
    for (const x of ["5,5", "7,5", "9,5"]) await ok("device", "add", "R", "--block", "CR", "--sheet", "B01", "--at", x, "--typical", "library:A6");
    const bom = rowsOf(await ok("schedule", "show", "R", "bom"));
    expect(qty(bom, "ACC-EV3-1")).toBe(1);
    expect(bom.find((row) => row["Part Number"] === "ACC-EV3-1")?.Description).toBe("Verkada EV3 Encrypted Cards (Qty 100)");
  }, 90_000);
});

describe("bugs 5 and 6: Lock Power at door", () => {
  it("buys an AL175ULX at each door and leaves L4, E1 and E2 off the riser's home runs", async () => {
    await ok("job", "new", "P", "--name", "P");
    await ok("closet", "add", "P", "--floor", "1", "--name", "IDF");
    await ok("device", "add", "P", "--block", "IC", "--sheet", "B01", "--at", "5,5", "--typical", "library:A9");
    await ok("device", "add", "P", "--block", "IC", "--sheet", "B01", "--at", "9,5", "--typical", "library:A9");
    expect(JSON.stringify(await ok("riser", "show", "P"))).toMatch(/\(2\) L4/);
    await ok("device", "set", "P", "IC-1-01", "IC-1-02", "--lockPower", "at door");
    const bom = rowsOf(await ok("schedule", "show", "P", "bom"));
    expect(qty(bom, "AL175ULX")).toBe(2);
    expect(qty(bom, "AL600ULACM")).toBe(0);
    const riser = JSON.stringify(await ok("riser", "show", "P"));
    expect(riser).not.toMatch(/\(2\) (L4|E1|E2)/);
    expect(riser).toMatch(/\(2\) A1/);
    // A typed lock supply line stands instead.
    await ok("bom", "add", "P", "--description", "Lock Power Supply at the door", "--maker", "Altronix", "--part", "SMP3", "--qty", "2");
    expect(qty(rowsOf(await ok("schedule", "show", "P", "bom")), "AL175ULX")).toBe(0);
  }, 90_000);
});

describe("bug 7: --keep without cable gives new cable back", () => {
  it("--keep none and --keep lock,contact,rex after --keep ...,cable put the new cables back", async () => {
    await ok("job", "new", "K", "--name", "K");
    await ok("closet", "add", "K", "--floor", "1", "--name", "IDF");
    await ok("device", "add", "K", "--block", "IC", "--sheet", "B01", "--at", "5,5", "--typical", "library:A9");
    const cable = async () => (await ok("device", "list", "K")).find((d: any) => d.device === "IC-1-01").cable as string;
    await ok("device", "status", "K", "IC-1-01", "replace", "--keep", "lock,contact,rex,cable");
    expect(await cable()).toBe("A1X,L2X,L3X,L4X,E1X,E2X");
    await ok("device", "status", "K", "IC-1-01", "replace", "--keep", "lock,contact,rex");
    expect(await cable()).toBe("A1,L2,L3,L4,E1,E2");
    await ok("device", "status", "K", "IC-1-01", "replace", "--keep", "lock,contact,rex,cable");
    await ok("device", "status", "K", "IC-1-01", "replace", "--keep", "none");
    expect(await cable()).toBe("A1,L2,L3,L4,E1,E2");
  }, 90_000);
});

describe("bug 8: a schematic door map on an NTS Sheet", () => {
  it("is noted, not failing, once the Sheet is marked not to scale", async () => {
    await ok("job", "new", "N", "--name", "N");
    await ok("device", "add", "N", "--block", "CR", "--sheet", "B01", "--at", "8,4");
    const before = await ok("job", "check", "N");
    expect(JSON.stringify(before.checks.issue.failing ?? [])).toMatch(/B01 has a Block and no floor plan/);
    await ok("sheet", "scale", "N", "B01", "--nts");
    const after = await ok("job", "check", "N");
    expect(JSON.stringify(after.checks.issue.failing ?? [])).not.toMatch(/no floor plan/);
    expect(JSON.stringify(after.checks.issue.noted ?? [])).toMatch(/B01 is a schematic, not to scale/);
  }, 90_000);
});

describe("item 9: shape text --size and bom add's reply", () => {
  it("shape text --ids --size resizes Text in place", async () => {
    await ok("job", "new", "S", "--name", "S");
    const drawn = await ok("shape", "text", "S", "B01", "--at", "4,4", "--text", "ROOM 104", "--size", "9.82");
    const id = (drawn.shapes ?? drawn.added ?? [])[0]?.id ?? (await ok("shape", "list", "S", "B01")).shapes.find((s: any) => s.text === "ROOM 104").id;
    const changed = await ok("shape", "text", "S", "--ids", id, "--size", "12");
    expect(changed.shapes[0].size ?? changed.shapes[0].sizePt).toBe(12);
  }, 90_000);

  it("bom add names the item it added", async () => {
    await ok("job", "new", "O", "--name", "O");
    const added = await ok("bom", "add", "O", "--description", "Card pack", "--maker", "Verkada", "--part", "ACC-EV3-1", "--qty", "1");
    expect(added.changes.added).toEqual(["Other Item bi1 (ACC-EV3-1)"]);
  }, 60_000);
});
