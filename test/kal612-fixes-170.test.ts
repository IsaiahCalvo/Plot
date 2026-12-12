import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { DEVICE_COMMANDS } from "../src/agent/commands-device.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { deviceSymbol, symbolWords } from "../src/document/plan-symbols.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { powerBudget } from "../src/document/panel-layout/budget.ts";
import { BUILTIN_A61 } from "../src/document/typicals-builtin-f163.ts";
import { lineArt } from "../src/sheet/figures-line.ts";
import { edcArt } from "../src/sheet/figures-edc.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { typicalCode, type Typical } from "../src/document/typicals.ts";
import { panelJobDoc } from "./panel-job.ts";

/**
 * KAL-612 fix 170 (blind test set 10 round 3, words, symbols and access). Job 04 (Ptarmigan ES, NAPCO): monitor points
 * printed DPC, and `block find napco` listed I57 as an Other EQ Block. Job 02 (ASD three schools): A2/A3 keyed the LCN
 * operator on doors that keep theirs, `device status --help` left out operator, the lock supply read 0 mA and the
 * master station's run ended "in IDF". Job 01 (Worcester fire station): `gear list` said "by": "edc", and A1 and A3
 * printed one reader with and without "+24 VDC".
 */

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = (job: string): PlotDocument => readPlot(path.join(root, job, `${job}.plt`)).document as PlotDocument;
/** The job's code for a library Typical it copied in ("A61" may print as A1). */
const codeOf = (job: string, library: string): string => typicalCode(doc(job).typicals.find((one: Typical) => one.library?.id === library)!);

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f170-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

describe("item 1: a monitor point draws its own code, not DPC", { timeout: 120_000 }, () => {
  it("prints MP in the box and names a monitor point in the Legend, while a door contact keeps DPC", async () => {
    await ok("job", "new", "M", "--name", "M");
    await ok("job", "alarm", "M", "napco");
    await ok("block", "add", "M", "--name", "MP", "--figure", "alarmContact", "--category", "Intrusion", "--prefix", "MP", "--typical", "I49");
    await ok("block", "add", "M", "--name", "DPC2", "--figure", "alarmContact", "--category", "Intrusion", "--prefix", "DPC2", "--typical", "I47");
    await ok("device", "add", "M", "--block", "MP", "--sheet", "B01", "--at", "3,3");
    await ok("device", "add", "M", "--block", "DPC2", "--sheet", "B01", "--at", "5,3");
    const d = doc("M");
    const symbol = (prefix: string) => {
      const device = d.devices.find((one) => one.name.startsWith(prefix))!;
      return deviceSymbol(d as never, device, d.stencil.blocks.find((block) => block.id === device.blockId)!);
    };
    expect(symbol("MP-")).toBe("alarmContact@MP");
    expect(symbol("DPC2-")).toBe("alarmContact");
    expect(symbolWords(symbol("MP-"))).toBe("Monitor point, interior (MP)");
    expect(symbolWords(symbol("DPC2-"))).toBe("Alarm door contact, interior");
    expect(lineArt("alarmContact", false, "MP")).not.toBe(lineArt("alarmContact", false));
    expect(edcArt("alarmContact", false, "MP")).not.toBe(edcArt("alarmContact", false, ""));
  });
});

describe("item 2: block find lists I57 as an Intrusion panel", { timeout: 120_000 }, () => {
  it("offers the alarm panel figure, Intrusion and BP, as it does for I43", async () => {
    await ok("job", "new", "N", "--name", "N");
    await ok("job", "alarm", "N", "napco");
    const found = await ok("block", "find", "N", "starlink");
    const i57 = [...(found.library ?? [])].find((row: any) => row.code === "I57");
    expect(i57).toMatchObject({ figure: "alarmPanel", category: "Intrusion", prefix: "BP" });
  });
});

describe("items 3 and 4: an operator a door keeps", { timeout: 180_000 }, () => {
  it("names the doors that keep it on the detail, and device status --help lists operator", async () => {
    await ok("job", "new", "O", "--name", "O");
    await ok("job", "operators", "O", "contractor");
    await ok("device", "add", "O", "--block", "CR", "--sheet", "B01", "--at", "3,3", "--at", "6,3", "--at", "9,3", "--typical", "A61");
    const tags = doc("O").devices.filter((one) => one.name.startsWith("CR-")).map((one) => one.name);
    await ok("device", "status", "O", tags[1]!, tags[2]!, "new", "--keep", "operator");
    const code = codeOf("O", "lib-door-a61");
    const parts = (await ok("typical", "show", "O", code)).partsAsPrinted as string[];
    expect(parts.find((row) => /Automatic Door Operator/.test(row))).toMatch(new RegExp(`4642 \\(existing at ${tags[1]} and ${tags[2]}\\)$`));
    // The BOM still buys one operator, for the door that does not keep its own.
    await ok("device", "status", "O", tags[0]!, "new", "--keep", "operator");
    const all = (await ok("typical", "show", "O", code)).partsAsPrinted as string[];
    expect(all.find((row) => /Automatic Door Operator/.test(row))).toMatch(/4642 \(existing\)$/);
    const status = DEVICE_COMMANDS.find((command) => command.name === "device status")!;
    expect(status.usage).toMatch(/--keep lock,contact,rex,reader,operator,cable/);
    expect(status.summary).toMatch(/operator/);
  });
});

describe("item 5: gear list names the furnishing party contractor", { timeout: 120_000 }, () => {
  it("reads contractor for a box you furnish, and --by edc still sets it", async () => {
    await ok("job", "new", "G", "--name", "G");
    await ok("closet", "add", "G", "--floor", "1", "--name", "MDF", "--room", "Office 1");
    await ok("device", "add", "G", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "5,5");
    const nvr = async () => (await ok("gear", "list", "G", "MDF")).closets[0].boxes.find((box: any) => box.kind === "nvr");
    expect((await nvr()).by).toBe("contractor");
    await ok("gear", "set", "G", "MDF", (await nvr()).tag, "--by", "owner");
    expect((await nvr()).by).toBe("owner");
    await ok("gear", "set", "G", "MDF", (await nvr()).tag, "--by", "edc");
    expect((await nvr()).by).toBe("contractor");
  });
});

describe("item 6: one Signo prints the same on A1 and A3", { timeout: 180_000 }, () => {
  it("leaves the old row's +24 VDC behind when a Signo brings HID's words", async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("device", "add", "R", "--block", "CR", "--sheet", "B01", "--at", "3,3", "--typical", "A1");
    await ok("device", "add", "R", "--block", "CR", "--sheet", "B01", "--at", "6,3", "--typical", "A63");
    const codes = ["A1", codeOf("R", "lib-door-a63")];
    for (const as of ["HID 20KNKS-00-000000", "HID 20NKS-00-000000"]) for (const code of codes) await ok("typical", "swap-part", "R", code, "CR", "--as", as);
    const reader = async (code: string) => ((await ok("typical", "show", "R", code)).parts as string[]).find((row) => /20NKS/.test(row))!.replace(/^\d+\. /, "");
    // A Signo brings its own 12 VDC, HID Signo reader family datasheet PLT-04831: "Operating Voltage 12V DC" (set 10 job 01 round 4: no voltage failed Issue); owner OK 2026-12-02.
    expect(await reader(codes[0]!)).toBe("HID, Signo 20 Mullion Card Reader, OSDP, 12 VDC, 20NKS-00-000000");
    expect(await reader(codes[1]!)).toBe(await reader(codes[0]!));
  });
});

describe("item 7: a QEL run homed to the lock supply loads it", () => {
  it("lands each A61 door on a lock output and counts its QEL on the lock supply", () => {
    const build = panelJob(panelJobDoc(2, BUILTIN_A61) as never).builds[0]!;
    expect(build.landings.every((landing) => landing.lockOutput !== null)).toBe(true);
    const lps = powerBudget(build).find((row) => row.supply.startsWith("LPS1"))!;
    expect(lps.totalMa).toBeGreaterThan(0);
  });
});

describe("item 8: the master station's run ends in the closet it lands in", { timeout: 180_000 }, () => {
  it("names the closet on the detail where the job has no IDF", async () => {
    await ok("job", "new", "K", "--name", "K");
    await ok("closet", "add", "K", "--floor", "1", "--name", "Comm 203", "--room", "Comm 203");
    await ok("closet", "spot", "K", "Comm 203", "--sheet", "B01", "--at", "20,8");
    await ok("block", "add", "K", "--name", "IMS", "--figure", "deskStation", "--prefix", "IMS", "--category", "Intercoms", "--typical", "K3");
    await ok("device", "add", "K", "--block", "IMS", "--sheet", "B01", "--at", "5,5");
    const code = codeOf("K", "lib-intercom-k3");
    const shown = await ok("typical", "show", "K", code);
    const printed = JSON.stringify([shown.notesAsPrinted, shown.wiringAsPrinted]);
    expect(printed).toMatch(/Patch Panel in Comm 203/);
    expect(printed).toMatch(/patch panel port in Comm 203\./);
    expect(printed).not.toMatch(/\bin (the )?IDF\b/);
  });
});
