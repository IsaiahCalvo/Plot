import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { multisensorHint } from "../src/document/multisensor-hint.ts";
import { existingConduitWords, pathwayScene } from "../src/document/pathway-scene.ts";
import { allSheets } from "../src/document/sheet.ts";

/**
 * KAL-612 fixes 49: blind test 3 job 01, Carteret Chrome Park, round 2 (plot-result-2/gaps.md). Each test names the
 * item of the brief it closes: 1 surge protectors at the poles, 2 telephoto bullets left out of the multisensor hint,
 * 4 existing conduit's cables and fill on the plan.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-49-"));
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
const bom = async (job: string) => rowsOf(await ok("schedule", "show", job, "bom"));
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
const boxes = async (job: string, closet: string) => (await ok("gear", "list", job, closet)).closets[0].boxes as { slot: string; tag: string; kind: string; model: string }[];

/** A park with an outdoor IDF at one corner, 30 ft an inch. */
async function park(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job, "--systems", "Video Surveillance");
  await ok("sheet", "plan", job, "B01", "--file", AERIAL);
  await ok("sheet", "scale", job, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
  await ok("closet", "add", job, "--floor", "1", "--name", "IDF", "--kind", "outdoor", "--room", "At the panel");
  await ok("closet", "spot", job, "IDF", "--sheet", "B01", "--at", "4,4");
}

describe("every pole camera whose detail draws a surge protector gets one bought (item 1)", () => {
  const JOB = "Poles";
  beforeAll(async () => {
    await park(JOB);
    // Three CH63-E on R17 and one CP63-E on S1, each on its own pole far from the IDF, as Carteret's multisensors and PTZ.
    for (const [n, x] of [[1, 12], [2, 16], [3, 20]] as const) await ok("device", "add", JOB, "--block", "Verkada CH63-E", "--typical", "R17", "--sheet", "B01", "--at", `${x},8`, "--location", `Pole ${n}`);
    await ok("device", "add", JOB, "--block", "Verkada CP63-E", "--typical", "S1", "--sheet", "B01", "--at", "24,8", "--location", "Pole 4");
    // Q16 keeps its own Ditek row, so it buys its surge protector at the pole, as before.
    await ok("device", "add", JOB, "--block", "Verkada CB62-E", "--typical", "Q16", "--sheet", "B01", "--at", "28,8", "--location", "Pole 5");
  }, 180_000);

  it("has the IDF buy one for each R17 and S1 camera, whose details draw it with no row, and none for Q16", async () => {
    const surge = (await boxes(JOB, "IDF")).filter((box) => box.kind === "surge");
    expect(surge.map((box) => box.model)).toEqual(["DTK-MRJPOE", "DTK-MRJPOE", "DTK-MRJPOE", "DTK-MRJPOE"]);
  }, 120_000);

  it("buys one surge protector a pole camera on the Bill of Materials, as EDC's calculator (18 cameras, 18 Ditek)", async () => {
    const total = (await bom(JOB)).filter((row) => row["Part Number"] === "DTK-MRJPOE").reduce((sum, row) => sum + Number(row.Qty), 0);
    expect(total).toBe(5);
  }, 120_000);

  it("says on the Enclosure Schedule which surge protectors are here and which at the poles", async () => {
    const notes = rowsOf(await ok("schedule", "show", JOB, "enclosure")).map((row) => row.Notes);
    expect(notes).toEqual(["5 cameras, a surge protector here for 4, the rest at their poles. 120 VAC by the electrician"]);
  }, 120_000);
});

describe("the multisensor hint leaves telephoto bullets alone (item 2)", () => {
  const JOB = "Plates";
  beforeAll(async () => {
    await park(JOB);
    // Pole 1: three CB62-E and a CB62-TE for plates. Pole 2: two CB62-E and two CB62-TE.
    const at = (x: number, location: string, block: string) => ok("device", "add", JOB, "--block", block, "--sheet", "B01", "--at", `${x},8`, "--location", location, "--typical", block.endsWith("TE") ? "Q17" : "Q16");
    for (const dx of [0, 0.05, 0.1]) await at(12 + dx, "Pole 1", "Verkada CB62-E");
    await at(12.15, "Pole 1", "Verkada CB62-TE");
    for (const dx of [0, 0.05]) await at(20 + dx, "Pole 2", "Verkada CB62-E");
    for (const dx of [0.1, 0.15]) await at(20 + dx, "Pole 2", "Verkada CB62-TE");
  }, 180_000);

  it("names only the single wide cameras, and no pole whose singles are fewer than three without its plate cameras", () => {
    const hint = multisensorHint(docOf(JOB) as never) ?? "";
    expect(hint).toMatch(/^One pole holds 3 or more single cameras \(Pole 1: C-1-01, C-1-02, C-1-03\)\./);
    expect(hint).not.toMatch(/C-1-04|Pole 2/);
  });
});

describe("existing conduit prints its cables and fill on the plan (item 4)", () => {
  const JOB = "Reuse";
  beforeAll(async () => {
    await park(JOB);
    for (const x of ["20", "20.05"]) await ok("device", "add", JOB, "--block", "Verkada CB62-E", "--sheet", "B01", "--at", `${x},8`, "--location", "Pole 1", "--typical", "Q16");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "existingConduit", "--size", '2"', "--points", "4,6 20,6");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "existingConduit", "--size", '1"', "--points", "4,12 20,12");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--size", '2"', "--points", "20,8 20,6 4,6 4,4", "--to", "IDF", "--devices", "C-1-01,C-1-02");
  }, 180_000);

  it("says how many cables run in it and how full it is, as EDC's plan does, and only the size while it is empty", () => {
    const sheet = allSheets(docOf(JOB) as never).find((one) => one.pathways?.length)!;
    const labels = pathwayScene(sheet as never).flatMap((drawing) => drawing.labels.map((label) => label.text));
    // Same count and fill as plot pathway gc (fixes 45 test: 2 cables, 4 %).
    expect(labels).toEqual(expect.arrayContaining(['2"C (E), 2 CABLES, 4% FILL', '1"C (E)']));
  });

  it("words one cable, and a conduit with no size", () => {
    expect(existingConduitWords({ cables: 1, fillPct: 3 })).toBe("1 CABLE, 3% FILL");
    expect(existingConduitWords({ cables: 6, fillPct: null })).toBe("6 CABLES");
    expect(existingConduitWords({ cables: 0, fillPct: 0 })).toBe("");
  });
});
