import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { readPlot } from "../src/document/plot-store.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { intrusionPlan } from "../src/document/systems/intrusion-points.ts";
import { BUILTIN_A57, BUILTIN_A58 } from "../src/document/typicals-builtin-f142.ts";

/**
 * KAL-612 fix 169 (blind test set 10 round 3: labor, the NAPCO loop and paging).
 * - Item 1: a kept sensor recabled onto a NAPCO module's loop gives up its old wire (Ptarmigan E001 "replace ... all
 *   associated wiring", "existing raceway ... may be reused"), and the labor note says it is on new cable.
 * - Item 2: a kept door operator is not an operator to install (job 02 bug 1).
 * - Item 3: door release and lockdown buttons take a part and a monitor point's hours (job 03 gap 8, bug B2).
 * - Item 4: the BSLC length note reads the Devices' own cable, and `--slcRun` splits a loop (job 04 gap 4).
 * - Item 5: the riser draws one BSLC group a cable, whatever the modules watch (job 04 gap 4).
 * - Item 6: a bridged NQ-A G2 channel runs 25 V too; a kept speaker drops Plot's 25 V tap (job 03 bug B1).
 */

let root = "";
const run = async (...argv: string[]): Promise<any> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};
type Cells = Record<string, string>;
type Rows = { rows: { cells: Cells }[] };
const cells = async (job: string, table: string): Promise<Cells[]> => {
  const shown = (await run("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};
type Labor = { lines: { rate: string; qty: number; task: string; system: string }[]; notes: string[]; noRate: { item: string; qty: number; devices: string[] }[] };
const labor = async (job: string): Promise<Labor> => (await run("labor", "show", job)) as Labor;
const docOf = (job: string): PlotDocument => readPlot(path.join(root, job, `${job}.plt`)).document as PlotDocument;

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f169-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

/** A NAPCO panel in the MDF on a scaled plan (1 in on the Sheet is 60 ft), as fixes 167's tests build it. */
async function napcoJob(job: string): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("closet", "add", job, "--floor", "1", "--name", "MDF");
  await run("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await run("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await run("job", "alarm", job, "napco");
  await run("sheet", "plan", job, "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"), "--printed", `1" = 20'-0"`, "--scale", `1" = 60'-0"`);
}
const many = async (job: string, block: string, spots: string[], ...more: string[]): Promise<void> =>
  void (await run("device", "add", job, "--block", block, "--sheet", "B01", ...spots.flatMap((at) => ["--at", at]), "--location", "Rm 1", ...more));

describe("item 1: a kept NAPCO point on new loop cable", { timeout: 300_000 }, () => {
  it("takes its old wire out, says it is on new cable, and leaves a point on its old wire alone", async () => {
    await napcoJob("K");
    await many("K", "DPC", ["3,7", "3.4,7", "3.8,7"]);
    await many("K", "MS", ["3,6"]);
    // Three contacts kept on new loop cable (Ptarmigan's call); the motion stays existing on its old wire.
    await run("device", "status", "K", "DPC-1-01", "DPC-1-02", "DPC-1-03", "new", "--keep", "device");
    await run("device", "status", "K", "MS-1-01", "existing");
    const shown = await labor("K");
    const old = shown.lines.find((line) => line.rate === "demo.alarm.wire")!;
    expect(old).toMatchObject({ qty: 3, system: "Demolition", task: "Take out a kept alarm sensor's old wire" });
    expect(shown.lines.find((line) => line.rate === "ac.alarm.keep")?.qty).toBe(4);
    const notes = shown.notes.join(" ");
    expect(notes).toContain("3 kept alarm sensors are reconnected to the new panel on new cable and tested, so they take the wiring hours. Each one's old wire comes out back to the old panel, 1 hour a run.");
    expect(notes).toContain("1 kept alarm sensor is reconnected to the new panel and tested, with its old wire reused.");
    expect(notes).not.toMatch(/3 kept alarm sensors? (is|are) reconnected to the new panel and tested, with/);
  });
});

describe("item 2: a kept door operator installs nothing", { timeout: 300_000 }, () => {
  it("lists only the doors that buy an operator under No rate", async () => {
    await run("job", "new", "OP", "--name", "OP");
    for (const x of [2, 4, 6]) await run("device", "add", "OP", "--block", "CR", "--sheet", "B01", "--at", `${x},3`, "--typical", "A62");
    await run("job", "operators", "OP", "contractor");
    await run("device", "status", "OP", "CR-1-02", "CR-1-03", "new", "--keep", "operator");
    const hole = (await labor("OP")).noRate.find((row) => row.item === "Door operator")!;
    expect(hole.qty).toBe(1);
    expect(hole.devices).toEqual(["CR-1-01"]);
  });
});

describe("item 3: door release and lockdown buttons", { timeout: 300_000 }, () => {
  it("name a maker's part, never TBD", () => {
    const release = BUILTIN_A57.parts[0]!;
    const lockdown = BUILTIN_A58.parts[0]!;
    expect([release.maker, release.partNumber]).toEqual(["Dortronics", "5211-MP23/BXE6"]);
    expect([lockdown.maker, lockdown.partNumber]).toEqual(["STI", "SS2422LD-EN"]);
    expect(BUILTIN_A58.wiring!.parts.find((part) => part.id === "LKB")!.productId).toBe("STI SS2422LD-EN");
  });

  it("take a monitor point's hours on the access rows, off No rate, and the BOM buys them", async () => {
    await run("job", "new", "BT", "--name", "BT");
    await run("closet", "add", "BT", "--floor", "1", "--name", "MDF");
    await run("closet", "spot", "BT", "MDF", "--sheet", "B01", "--at", "8,8");
    await run("device", "add", "BT", "--block", "ACP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
    await run("device", "add", "BT", "--block", "CR", "--sheet", "B01", "--at", "6,6");
    await run("device", "add", "BT", "--block", "PB", "--sheet", "B01", "--at", "5,3", "--typical", "A57");
    await run("device", "add", "BT", "--block", "PB", "--sheet", "B01", "--at", "6,3", "--typical", "A58");
    const shown = await labor("BT");
    expect(shown.noRate.filter((row) => /PB|button/i.test(row.item))).toEqual([]);
    expect(shown.lines.find((line) => line.rate === "ac.button.mount")).toMatchObject({ qty: 2, system: "Access Control" });
    expect(shown.lines.find((line) => line.rate === "ac.button.wire")?.qty).toBe(2);
    const bom = await cells("BT", "bom");
    expect(bom.find((row) => row["Part Number"] === "5211-MP23/BXE6")?.Qty).toBe("1");
    expect(bom.find((row) => row["Part Number"] === "SS2422LD-EN")?.Qty).toBe("1");
  });
});

describe("items 4 and 5: the BSLC run's cable, a split, and the riser", { timeout: 300_000 }, () => {
  const spots = Array.from({ length: 18 }, (_, i) => `${(0.5 + (i % 9) * 0.8).toFixed(1)},${i < 9 ? 1 : 1.8}`);
  const slcNote = async (job: string): Promise<string> => ((await run("job", "check", job)).checks.issue.noted ?? []).join(" ");

  it("clears the length note when the long run's modules take heavier cable", async () => {
    await napcoJob("L");
    await many("L", "DPC", spots);
    expect(await slcNote("L")).toMatch(/BSLC 1 has 18 single-point modules, and one run is longer than NAPCO allows: [\d,]+ ft where 22 AWG takes 750 ft a run/);
    // E2 is an 18/2: the run's thinnest wire is now 18 AWG, which takes 2,000 ft.
    await run("device", "set", "L", ...spots.map((_, i) => `DPC-1-${String(i + 1).padStart(2, "0")}`), "--cable", "E2");
    const run1 = intrusionPlan(docOf("L") as never).slcLoops![0]!.runs[0]!;
    expect([run1.awg, run1.limitFt]).toEqual([18, 2000]);
    expect(await slcNote("L")).not.toMatch(/BSLC/);
  });

  it("splits a loop into another run from the panel with --slcRun, and refuses a word", async () => {
    await napcoJob("S");
    await many("S", "DPC", spots);
    expect(intrusionPlan(docOf("S") as never).slcLoops![0]!.runs).toHaveLength(1);
    await run("device", "set", "S", ...Array.from({ length: 9 }, (_, i) => `DPC-1-${String(i + 10).padStart(2, "0")}`), "--slcRun", "2");
    const runs = intrusionPlan(docOf("S") as never).slcLoops![0]!.runs;
    expect(runs).toHaveLength(2);
    expect(runs.map((one) => one.points.length).sort()).toEqual([9, 9]);
    expect((await cells("S", "cable")).filter((row) => row.Cable === "G1" && row.To === "BP-1-01 BSLC")).toHaveLength(2);
    const bad = await runCommand(root, ["device", "set", "S", "DPC-1-01", "--slcRun", "west"]);
    expect(bad.ok).toBe(false);
    expect((bad as { error: string }).error).toContain("Run takes a number from 1 to 99, or blank");
  });

  it("draws one riser group for the contacts and monitor points on one BSLC cable", async () => {
    await napcoJob("R");
    await many("R", "DPC", ["3,7", "3.4,7"]);
    // A monitor point Block as Ptarmigan made it (I49, a relay on a module, the contacts' 22/2 loop).
    await run("block", "add", "R", "--name", "MP", "--figure", "alarmContact", "--category", "Intrusion", "--prefix", "MP", "--typical", "I49");
    await many("R", "MP", ["3.8,7"]);
    const groups = (buildRiserModel(docOf("R") as never) as unknown as { groups: { label: string; cableText?: string }[] }).groups;
    const labels = groups.map((group) => group.label).join(" | ");
    expect(labels).toContain("To Door Contacts and Monitor Point (Typ. of 3):");
    expect(labels).not.toContain("To Monitor Point (Typ. of 1)");
  });
});

describe("item 6: paging line voltage", { timeout: 300_000 }, () => {
  it("reads a bridged channel as 25 V or 70 V, so 25 V taps pass; a zone typed at 70 V still fails", async () => {
    await run("job", "new", "PG", "--name", "PG");
    await run("device", "add", "PG", "--block", "AMP", "--sheet", "B01", "--at", "8,4", "--model", "NQ-A4060-G2", "--zone", "Hall");
    await run("device", "add", "PG", "--block", "SPK", "--sheet", "B01", "--at", "10,4", "--zone", "Hall", "--tap", "2 W @ 25 V");
    const warning = "25 V tap conflicts with 70 V amplifier output";
    expect(JSON.stringify(await run("schedule", "show", "PG", "amps"))).not.toContain(warning);
    await run("device", "set", "PG", "AMP-1-01", "--zone", "Hall @ 70 V");
    expect(JSON.stringify(await run("schedule", "show", "PG", "amps"))).toContain(warning);
  });

  it("takes Plot's 25 V tap off a speaker set to existing, and says so", async () => {
    await run("job", "new", "KS", "--name", "KS");
    await run("device", "add", "KS", "--block", "SPK", "--sheet", "B01", "--at", "10,4", "--zone", "Corridors", "--tap", "2 W @ 25 V");
    await run("device", "add", "KS", "--block", "SPK", "--sheet", "B01", "--at", "11,4", "--zone", "Corridors", "--tap", "1 W @ 70 V");
    const reply = await run("device", "status", "KS", "SPK-1-01", "SPK-1-02", "existing");
    expect(reply.tapCleared).toEqual(["SPK-1-01"]);
    expect(reply.tapNote).toContain("SPK-1-01 loses the 25 V tap Plot gave a new speaker");
    const fields = (await run("device", "list", "KS")).map((one: { device: string; fields: Cells }) => [one.device, one.fields.tap ?? ""]);
    expect(fields).toEqual([["SPK-1-01", ""], ["SPK-1-02", "1 W @ 70 V"]]);
  });
});
