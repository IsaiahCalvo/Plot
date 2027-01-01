import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { enclosurePrims } from "../src/document/wall-fields/draw-enclosure.ts";
import { existingConduitCables } from "../src/document/pathways.ts";
import { poleTwinCode } from "../src/document/camera-pole-twin.ts";
import { multisensorHint } from "../src/document/multisensor-hint.ts";
import { allSheets } from "../src/document/sheet.ts";

/**
 * KAL-612 fixes 57: blind test 3 job 01, Carteret Chrome Park, round 3 (plot-result-3/gaps.md). Each test names the
 * item of the brief it closes: 1 pole surge protectors drawn at the pole, not in the IDF; 2 and 3 existing conduit's
 * cables from the home runs along it, for its list, its fill and the Cable Schedule; 4 a pole Location picks the
 * camera's pole Typical.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-57-"));
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
beforeAll(() => void setNightlyForRun(true));
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => {
  const reply = await run(...argv);
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const rowsOf = (table: any): Record<string, string>[] => (table.groups ?? [{ rows: table.rows }]).flatMap((group: any) => group.rows.map((row: any) => row.cells));
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
const devices = async (job: string) => (await ok("device", "list", job)) as { device: string; typical: string; block: string }[];

/** A park with an outdoor IDF at one corner, 30 ft an inch. */
async function park(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job, "--systems", "Video Surveillance");
  await ok("sheet", "plan", job, "B01", "--file", AERIAL);
  await ok("sheet", "scale", job, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
  await ok("closet", "add", job, "--floor", "1", "--name", "IDF", "--kind", "outdoor", "--room", "At the panel");
  await ok("closet", "spot", job, "IDF", "--sheet", "B01", "--at", "4,4");
}

describe("a pole camera's surge protector is drawn at its pole, not in the IDF (item 1)", () => {
  const JOB = "Poles";
  beforeAll(async () => {
    await park(JOB);
    // Two CH63-E on R17 and a CP63-E on S1 on far poles: their details draw the Ditek in the pole box with no row.
    for (const [n, x] of [[1, 12], [2, 16]] as const) await ok("device", "add", JOB, "--block", "Verkada CH63-E", "--typical", "R17", "--sheet", "B01", "--at", `${x},8`, "--location", `Pole ${n}`);
    await ok("device", "add", JOB, "--block", "Verkada CP63-E", "--typical", "S1", "--sheet", "B01", "--at", "24,8", "--location", "Pole 3");
    // One beside the IDF stands within a pole's reach of it: its surge protector stays in the enclosure, as before.
    await ok("device", "add", JOB, "--block", "Verkada CH63-E", "--typical", "R17", "--sheet", "B01", "--at", "4.05,4.05", "--location", "Pole 4");
  }, 180_000);

  it("still buys one for each camera with the enclosure, and says the far ones go in the pole box", async () => {
    const surge = ((await ok("gear", "list", JOB, "IDF")).closets[0].boxes as { kind: string; why: string }[]).filter((box) => box.kind === "surge");
    expect(surge).toHaveLength(4);
    expect(surge.filter((box) => /goes in the camera's pole box/.test(box.why))).toHaveLength(3);
  }, 120_000);

  it("draws only the near camera's surge protector inside the enclosure on Section G", () => {
    const gear = wallFieldPlan(docOf(JOB) as never).gear.find((one) => one.closet.enclosure === "outdoor")!;
    const prims = enclosurePrims(gear, () => undefined);
    expect(prims.filter((prim) => prim.t === "rect" && prim.tag === "surge")).toHaveLength(1);
  });

  it("names the far cameras' pole boxes, not the IDF, as Where on the Bill of Materials", async () => {
    const rows = rowsOf(await ok("schedule", "show", JOB, "bom")).filter((row) => row["Part Number"] === "DTK-MRJPOE");
    expect(rows.reduce((sum, row) => sum + Number(row.Qty), 0)).toBe(4);
    const where = rows.map((row) => row.Where).join(" | ");
    expect(where).toMatch(/C-1-01, C-1-02, C-1-03 in each camera's pole box/);
    expect(where).toMatch(/SP-4 in IDF/);
  }, 120_000);
});

describe("existing conduit carries the cables of the home runs along it (items 2 and 3)", () => {
  const JOB = "Reuse";
  beforeAll(async () => {
    await park(JOB);
    for (const x of ["20", "20.05"]) await ok("device", "add", JOB, "--block", "Verkada CB62-E", "--sheet", "B01", "--at", `${x},8`, "--location", "Pole 1", "--typical", "Q16");
    // C-1-03 sits right on the 2" conduit, but its home run goes the other way, by the 1" conduit.
    await ok("device", "add", JOB, "--block", "Verkada CB62-E", "--sheet", "B01", "--at", "12,6.1", "--location", "Pole 2", "--typical", "Q16");
    // C-1-04 has no home run: its cable rides the conduit named for it alone.
    await ok("device", "add", JOB, "--block", "Verkada CB62-E", "--sheet", "B01", "--at", "30,10", "--location", "Pole 3", "--typical", "Q16");
    // B01/1 drawn before the home runs, B01/4 after, both with no --devices; B01/5 names C-1-04.
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "existingConduit", "--size", '2"', "--points", "4,6 20,6");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "20,8 20,6 4,6 4,4", "--to", "IDF", "--devices", "C-1-01,C-1-02");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "12,6.1 12,12 4,12 4,4", "--to", "IDF", "--devices", "C-1-03");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "existingConduit", "--size", '1"', "--points", "4,12 12,12");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "existingConduit", "--size", '1"', "--points", "26,10 30,10", "--devices", "C-1-04");
  }, 180_000);

  it("lists the same cables it counts: the home runs along it, never a Device it only passes", async () => {
    const list = (await ok("pathway", "list", JOB)) as { pathway: string; devices: string[] }[];
    const of = (name: string) => list.find((one) => one.pathway === name)!.devices;
    expect(of("B01/1")).toEqual(["C-1-01", "C-1-02"]);
    expect(of("B01/4")).toEqual(["C-1-03"]);
    expect(of("B01/5")).toEqual(["C-1-04"]);
    const gc = await ok("pathway", "gc", JOB);
    expect(gc.existing.map((one: any) => [one.pathway, one.cables])).toEqual([["B01/1", 2], ["B01/4", 1], ["B01/5", 1]]);
  }, 120_000);

  it("names each cable's existing conduit on the Cable Schedule", async () => {
    const rows = rowsOf(await ok("schedule", "show", JOB, "cable"));
    const pathway = (tag: string) => rows.find((row) => row["Cable Tag"] === tag)?.Pathway ?? "";
    expect(pathway("C-01-01")).toContain('Existing conduit 2"');
    expect(pathway("C-01-02")).toContain('Existing conduit 2"');
    expect(pathway("C-01-03")).toContain('Existing conduit 1"');
    expect(pathway("C-01-03")).not.toContain('Existing conduit 2"');
    expect(pathway("C-01-04")).toContain('Existing conduit 1"');
  }, 120_000);

  it("reads one source for the list and the fill", () => {
    const sheet = allSheets(docOf(JOB) as never).find((one) => one.pathways?.length)!;
    const carried = existingConduitCables(sheet.pathways!);
    expect([...carried.values()].map((one) => [one.deviceIds.length, one.most])).toEqual([[2, 2], [1, 1], [1, 1]]);
  });
});

describe("a camera whose Location names a pole takes its pole Typical (item 4)", () => {
  const JOB = "PoleWords";
  beforeAll(async () => void (await park(JOB)), 120_000);

  it("gives each Verkada camera with a pole twin that twin, and keeps the wall Typical off a pole", async () => {
    const rows: [string, string][] = [["Verkada CB62-E", "Q16"], ["Verkada CB62-TE", "Q17"], ["Verkada CH63-E", "R17"], ["Verkada CP63-E", "S1"], ["Verkada CY63-E", "R21"], ["Verkada CD63-E", "N12"]];
    for (const [block] of rows) await ok("device", "add", JOB, "--block", block, "--sheet", "B01", "--at", "12,8", "--location", "Pole 3");
    await ok("device", "add", JOB, "--block", "Verkada CB62-E", "--sheet", "B01", "--at", "14,8", "--location", "North wall");
    await ok("device", "add", JOB, "--block", "Verkada CB62-TE", "--sheet", "B01", "--at", "16,8", "--location", "Pole 4", "--typical", "Q7");
    const list = await devices(JOB);
    expect(list.slice(0, rows.length).map((one) => [one.block, one.typical])).toEqual(rows);
    expect(list.slice(rows.length).map((one) => one.typical)).toEqual(["Q5", "Q7"]);
  }, 180_000);

  it("reads only a pole word, and only for a Block that still draws its own Typical", () => {
    const block = { id: "block-vk-cb62", defaultTypicalId: "lib-camera-vk-q5" };
    expect(poleTwinCode([], block, "Light poles by the gate")).toBe("Q16");
    expect(poleTwinCode([], block, "Polearm room")).toBeNull();
    expect(poleTwinCode([], block, "")).toBeNull();
    expect(poleTwinCode([], { ...block, defaultTypicalId: "lib-camera-vk-q16" }, "Pole 1")).toBeNull();
    expect(poleTwinCode([], { id: "block-vk-cd43", defaultTypicalId: "lib-camera-vk-n1" }, "Pole 1")).toBeNull();
  });

  it("names no job in the multisensor hint", async () => {
    for (const x of ["20", "20.05", "20.1"]) await ok("device", "add", JOB, "--block", "Verkada CB62-E", "--sheet", "B01", "--at", `${x},12`, "--location", "Pole 9");
    const hint = multisensorHint(docOf(JOB) as never) ?? "";
    expect(hint).toMatch(/R17/);
    expect(hint).not.toMatch(/Carteret|Chrome Park/);
  }, 120_000);
});
