import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { deviceSymbol } from "../src/document/plan-symbols.ts";
import { heavierLoopCable } from "../src/document/loop-cable.ts";
import { readerVolts } from "../src/document/reader-models.ts";
import { readerModelHint } from "../src/document/reader-model-hint.ts";
import { defaultCableTypes } from "../src/document/cable-types.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { powerBudget } from "../src/document/panel-layout/budget.ts";
import { BUILTIN_A61 } from "../src/document/typicals-builtin-f163.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { panelJobDoc } from "./panel-job.ts";
import { typicalCode, type Typical } from "../src/document/typicals.ts";

/**
 * KAL-612 fix 171 (blind test set 10 round 4). Job 01 (Worcester fire station): a typed Signo swap dropped the reader's
 * voltage and Issue failed "No voltage"; A3's first swap printed a terminal hint that did not apply. Job 04 (Ptarmigan
 * ES, NAPCO): heavier loop cable took each module off the loop and Issue failed "No terminal" 51 times, and the mount
 * line counted 78 sensors for 72 points. Job 03 (Ravenwood ES): Plot's own lock supply pick failed its own 80 percent
 * check, A1's reader printed TBD beside nine doors that bought the Schlage MT11, and a monitor point Block named in
 * words drew DPC.
 */

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = (job: string): PlotDocument => readPlot(path.join(root, job, `${job}.plt`)).document as PlotDocument;
const codeOf = (job: string, library: string): string => typicalCode(doc(job).typicals.find((one: Typical) => one.library?.id === library)!);
type Cells = Record<string, string>;
async function cells(job: string, table: string): Promise<Cells[]> {
  const shown = (await ok("schedule", "show", job, table)) as { groups?: { rows: { cells: Cells }[] }[] };
  return (shown.groups ?? []).flatMap((group) => group.rows.map((row) => row.cells));
}
const failing = async (job: string): Promise<string> => ((await ok("job", "check", job)).checks.issue.failing ?? []).join(" ");

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f171-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

describe("item 1: a Signo swap keeps a voltage, and A3's swap gives no stale terminal hint", { timeout: 240_000 }, () => {
  it("prints HID's 12 VDC on the row, so Issue finds the reader's voltage", async () => {
    expect(readerVolts("HID 20KNKS-00-000000")).toBe("12 VDC");
    expect(readerVolts("HID RPK40")).toBeNull();
    await ok("job", "new", "R", "--name", "R");
    await ok("device", "add", "R", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "A1");
    expect(await failing("R")).not.toMatch(/No voltage/);
    await ok("typical", "swap-part", "R", "A1", "CR", "--as", "HID 20KNKS-00-000000");
    const parts = (await ok("typical", "show", "R", "A1")).parts as string[];
    expect(parts[1]).toBe("2. HID, Signo 20K Mullion Card Reader with Keypad, OSDP, 12 VDC, 20KNKS-00-000000");
    expect(await failing("R")).not.toMatch(/No voltage/);
  });

  it("names no bus or power terminals as the old maker's on a Schlage reader swapped for a Signo", async () => {
    await ok("job", "new", "P", "--name", "P");
    await ok("device", "add", "P", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "A63");
    const reply = await ok("typical", "swap-part", "P", codeOf("P", "lib-door-a63"), "CR", "--as", "HID 20KNKS-00-000000");
    expect(reply.leftover ?? "").not.toMatch(/old part's terminals/);
  });
});

/** A NAPCO panel in the MDF on a scaled plan (1 in on the Sheet is 60 ft), as fix 167's tests build it. */
async function napcoJob(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await ok("job", "alarm", job, "napco");
  await ok("sheet", "plan", job, "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"), "--printed", `1" = 20'-0"`, "--scale", `1" = 60'-0"`);
}

describe("item 2: heavier loop cable keeps NAPCO modules on the loop", { timeout: 300_000 }, () => {
  it("takes 18/2 for a 22/1P loop and 18/4 for 22/4, never fewer conductors or a thinner wire", () => {
    const types = defaultCableTypes();
    expect(heavierLoopCable(types, "E2", "G1")).toBe(true);
    expect(heavierLoopCable(types, "D1", "D4")).toBe(true);
    expect(heavierLoopCable(types, "G1", "G1")).toBe(true);
    expect(heavierLoopCable(types, "E2", "D4")).toBe(false);
    expect(heavierLoopCable(types, "D4", "D1")).toBe(false);
    expect(heavierLoopCable(types, "A1", "G1")).toBe(false);
  });

  it("chains E2 modules nearest first, lands them, and goes back to the Typical's cable with default", async () => {
    await napcoJob("L");
    const spots = ["3,7", "3.4,7", "3.8,7", "4.2,7"];
    await ok("device", "add", "L", "--block", "DPC", "--sheet", "B01", ...spots.flatMap((at) => ["--at", at]), "--location", "Rm 1");
    const tags = spots.map((_, i) => `DPC-1-0${i + 1}`);
    await ok("device", "set", "L", ...tags, "--cable", "E2");
    const rows = (await cells("L", "cable")).filter((row) => row.Cable === "E2");
    expect(rows).toHaveLength(4);
    expect(rows.filter((row) => row.To === "BP-1-01 BSLC")).toHaveLength(1);
    expect(rows.filter((row) => /^Estimate: BSLC loop from DPC-1-\d+$/.test(row.Pathway ?? ""))).toHaveLength(3);
    expect(await failing("L")).not.toMatch(/No terminal/);
    await ok("device", "set", "L", ...tags, "--cable", "default");
    expect((await cells("L", "cable")).filter((row) => row.Cable === "G1")).toHaveLength(4);
  });

  it("counts a new monitor point's module once on the mount line", async () => {
    await napcoJob("M");
    await ok("device", "add", "M", "--block", "DPC", "--sheet", "B01", "--at", "3,7", "--location", "Rm 1");
    await ok("block", "add", "M", "--name", "building alarm", "--figure", "alarmContact", "--category", "Intrusion", "--prefix", "MP", "--typical", "I49");
    await ok("device", "add", "M", "--block", "building alarm", "--sheet", "B01", "--at", "7,7", "--location", "Boiler Room");
    const shown = await ok("labor", "show", "M");
    const mount = (shown.lines as { rate: string; qty: number; devices: string[] }[]).filter((line) => line.rate === "ac.alarm.point");
    // DPC-1-01: its contact and its module; MP-1-01: its module alone (the controls contractor sets the relay, I49's note).
    expect(mount.reduce((sum, line) => sum + line.qty, 0)).toBe(3);
    // The monitor point draws its tag's letters, not DPC, though its Block is named in words (job 03 B1).
    const d = doc("M");
    const mp = d.devices.find((one) => one.name.startsWith("MP-"))!;
    expect(deviceSymbol(d as never, mp, d.stencil.blocks.find((block) => block.id === mp.blockId)!)).toBe("alarmContact@MP");
  });
});

describe("item 3: Plot's own lock supply passes its own load check", () => {
  const lps = (doors: number) => powerBudget(panelJob(panelJobDoc(doors, BUILTIN_A61) as never).builds[0]!).find((row) => row.supply.startsWith("LPS1"))!;
  it("steps the 24 VDC AL600ULACMCB up to the Maximal33D once eight QELs load it past 80 percent", () => {
    const row = lps(8);
    expect(row.product).toBe("Altronix Maximal33D");
    expect(row.totalMa / row.capacityMa!).toBeLessThanOrEqual(0.8);
  });
  it("never takes the FPO250 for 24 VDC locks, whose 20 A is at 12 VDC: the check still says so", () => {
    expect(lps(10).product).toBe("Altronix Maximal33D");
  });
});

describe("item 3: a door Typical's reader with no model beside doors that buy one", () => {
  const typical = (id: string, family: string, number: number, maker: string, part: string): Typical =>
    ({ id, kind: "door", family, number, parts: [{ key: 1, maker, description: "Card Reader", partNumber: part }], wiring: { parts: [{ id: "CR", kind: "cardReader", label: "Card Reader", terminals: [] }], cables: [] } }) as never;
  const device = (id: string, typicalId: string) => ({ id, name: id, status: "new", typical: { kind: "ref", typicalId } }) as never;
  it("names the job's reader and the command, and stays quiet when the other doors name none", () => {
    const host = (b: string) => ({ typicals: [typical("t1", "A", 1, "", ""), typical("t2", "A", 2, b ? "Schlage" : "", b)], devices: [device("CR-1-01", "t1"), device("CR-1-02", "t2")] });
    expect(readerModelHint(host("MT11"), "Ravenwood ES")?.hint).toBe(
      'A1\'s card reader names no model, so its Bill of Materials row prints TBD. Your other door Typicals buy the Schlage MT11. To buy it here too: plot typical swap-part "Ravenwood ES" A1 CR --as "Schlage MT11".',
    );
    expect(readerModelHint(host(""))).toBeNull();
  });
});
