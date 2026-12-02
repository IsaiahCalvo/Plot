import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { onePanel } from "./sample-one-panel.ts";
import type { PlotDocument } from "../src/document/index.ts";
import { cableLimitWords, cableMaxRunFt, deviceMaxRun, estimatesOver, OSDP_NODE_MAX_FT } from "../src/document/max-run.ts";
import type { SetScheduleHost } from "../src/document/set-schedules/table.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { supplyBatteryCount } from "../src/document/panel-layout/build.ts";
import { ENCLOSURE_UPS_WORDS, isEnclosureUpsDefault } from "../src/document/wall-fields/enclosure-power.ts";
import { upsPlaceLines } from "../src/document/wall-fields/draw-enclosure.ts";

/**
 * KAL-612 fixes 158: held-back access control and power items, built with the owner's OK of 2026-12-02 to update old
 * tests that real designs or makers' documents prove wrong.
 *
 * Item 1, OSDP reader reach. The engineer's Baxter ES set (blind test set 9 job 02, E002 access distances) runs reader
 * C33-1 352 ft to a new panel in TR1; Plot failed it at 250 ft. HID's Signo install guide gives OSDP 1,640 ft between
 * nodes and Mercury's LP1502 manual gives the RS-485 reader pair 2,000 ft; L1 carries reader power on 18 AWG, which
 * Verkada's wire guide rates 1,500 ft. Verkada's own doors keep Verkada's 250 ft.
 */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= onePanel(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"))));
const host = (document: PlotDocument) => document as unknown as SetScheduleHost;

type Row = Record<string, string>;
let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f158-"));
  setNightlyForRun(true);
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const run = async (...a: string[]): Promise<any> => {
  const r = (await runCommand(root, a)) as any;
  if (!r.ok) throw new Error(`${a.join(" ")}: ${r.error}`);
  return r.result;
};
const rowsOf = (table: { groups: { rows: { cells: Row }[] }[] }): Row[] => table.groups.flatMap((g) => g.rows).map((row) => row.cells);
const bom = async (job: string) => rowsOf(await run("schedule", "show", job, "bom"));
const line = async (job: string, part: string) => (await bom(job)).find((row) => row["Part Number"] === part);

describe("an OSDP reader on a Mercury panel runs past 250 ft (item 1)", () => {
  beforeAll(() => {
    sample();
  }, 180000);

  it("holds L1 to its 18 AWG power pair on an OSDP door, and to Verkada's 250 ft elsewhere", () => {
    const l1 = sample().cableTypes.find((type) => type.code === "L1")!;
    expect(cableMaxRunFt(l1, true)).toBe(1500);
    expect(cableLimitWords(l1, true)).toBe("An OSDP card reader on 18 AWG power");
    expect(cableMaxRunFt(l1)).toBe(250);
    // A Wiegand reader pair is never held to the OSDP reach.
    const l5 = sample().cableTypes.find((type) => type.code === "L5")!;
    expect(cableMaxRunFt(l5, true)).toBe(250);
    expect(OSDP_NODE_MAX_FT).toBe(1640);
  });

  it("gives the Sample School's A1 reader the OSDP reach, so a 270 ft estimate passes", () => {
    const reader = sample().devices.find((device) => device.name === "CR-1-02")!;
    expect(deviceMaxRun(host(sample()), reader)).toMatchObject({ code: "L1", maxFt: 1500, words: "An OSDP card reader on 18 AWG power" });
    expect(estimatesOver(host(sample())).some((item) => item.cableTag === "CR-D-01-02")).toBe(false);
  });

  it("still warns an OSDP reader past 1,500 ft, in the OSDP words", () => {
    const document = { ...sample(), cableTypes: sample().cableTypes.map((type) => (type.code === "L1" ? { ...type, description: "22AWG – 1P, 22AWG – 2C" } : type)) };
    // With its power pair on 22 AWG, the reader stops at 600 ft (Verkada's power figure for 22 AWG).
    const reader = document.devices.find((device) => device.name === "CR-1-02")!;
    expect(deviceMaxRun(host(document), reader)).toMatchObject({ maxFt: 600, words: "An OSDP card reader on 22 AWG power" });
  });
});

describe("an A60 door's reader is OSDP on a Mercury panel, though its row names a Verkada reader as an example (item 1)", () => {
  it("gives A60 the OSDP reach and keeps Verkada's 250 ft on EDC's usual Verkada door", async () => {
    await run("job", "new", "R1", "--name", "R1");
    await run("block", "typical", "R1", "CR", "--typical", "A60");
    await run("device", "add", "R1", "--block", "CR", "--sheet", "B01", "--at", "5,5");
    let doc = openJob(root, "R1").document as unknown as SetScheduleHost;
    expect(deviceMaxRun(doc, doc.devices[0]!)).toMatchObject({ maxFt: 1500 });
    await run("block", "typical", "R1", "CR", "--typical", "A6");
    doc = openJob(root, "R1").document as unknown as SetScheduleHost;
    expect(deviceMaxRun(doc, doc.devices[0]!)?.maxFt).toBe(250);
  }, 120_000);
});

describe("hub and lock supplies (item 2)", () => {
  it("buys one Maximal33D with four batteries for a 12-lock Mercury panel, not two AL600ULACM", async () => {
    await run("job", "new", "M16", "--name", "M16");
    await run("closet", "add", "M16", "--floor", "1", "--name", "MDF", "--room", "Storage");
    await run("closet", "spot", "M16", "MDF", "--sheet", "B01", "--at", "2,3");
    await run("device", "add", "M16", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "Storage");
    const at = Array.from({ length: 12 }, (_, i) => ["--at", `${3 + (i % 6) * 1.2},${4 + Math.floor(i / 6)}`]).flat();
    await run("device", "add", "M16", "--block", "CR", "--sheet", "B01", ...at, "--typical", "A1");
    expect((await line("M16", "Maximal33D"))?.Qty).toBe("1");
    expect(await line("M16", "AL600ULACM")).toBeUndefined();
    const build = panelJob(openJob(root, "M16").document as never).builds[0]!;
    const lock = build.supplies.find((s) => s.role === "lock")!;
    expect([lock.product.model, lock.product.outputs, lock.product.distribution?.boards]).toEqual(["Maximal33D", 16, 2]);
    expect(supplyBatteryCount(lock.product)).toBe(4);
  }, 180_000);
});

describe("words (item 3)", () => {
  it("writes the UPS's place in normal case, and still knows a job saved with the capital", () => {
    expect(ENCLOSURE_UPS_WORDS).toBe("1500 VA UPS, indoors, feeds the enclosure");
    expect(isEnclosureUpsDefault("1500 VA UPS, indoors, feeds the Enclosure")).toBe(true);
    expect(upsPlaceLines("1500 VA UPS, indoors, feeds the Enclosure")).toEqual(["Indoors, feeds the box"]);
  });
});
