// KAL-612 fixes 140: blind test set 8 round 3, catalog, schedules and labor (jobs 01 to 04).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { lensForModel } from "../src/document/typical-gen/camera-lens.ts";
import { cableMaxRunFt } from "../src/document/max-run.ts";
import { gaugeText, onDemandCableTypes } from "../src/document/cable-types.ts";

type Ok = (...argv: string[]) => Promise<any>;

async function inJob(run: (ok: Ok) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-f140-"));
  try {
    const ok: Ok = async (...argv) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "N", "--name", "N");
    await ok("closet", "add", "N", "--floor", "1", "--name", "MDF");
    await run(ok);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

type Line = { rate: string; qty: number; hours: number | null; dollars: number };
const byRate = (result: { lines: Line[] }) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));
const bomRows = (table: { groups: { rows: { cells: Record<string, string> }[] }[] }) => table.groups.flatMap((group) => group.rows.map((row) => row.cells));

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

describe("item 1: the Axis M4216-LV and CAT 6E (job 01)", () => {
  it("finds N46 for the M4216-LV and draws its 100° to 45° lens", async () => {
    await inJob(async (ok) => {
      const found = await ok("block", "find", "N", "M4216");
      expect(found.library.map((one: { code: string }) => one.code)).toContain("N46");
      await ok("block", "add", "N", "--name", "Axis M4216-LV", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "N46");
      await ok("device", "add", "N", "--block", "Axis M4216-LV", "--sheet", "B01", "--at", "5,5");
      expect(JSON.stringify(await ok("typical", "show", "N", "N46"))).toContain("Axis, Dome Camera, M4216-LV");
      expect((await ok("device", "view", "N", "C-1-01")).angleDeg).toBe(100);
    });
    expect(lensForModel("Axis M4216-LV")).toMatchObject({ hfovDeg: [100, 45], hPixels: 2304 });
  }, 60_000);

  it("has A12, CAT 6E, on demand: 295 ft, bought by the run, landed on the CAT 6 patch panel", async () => {
    const a12 = onDemandCableTypes().find((type) => type.code === "A12")!;
    expect(a12).toMatchObject({ maker: "Southwire", partNumber: "I99997-1A", description: "23AWG – 4P" });
    expect(gaugeText(a12)).toBe("CAT 6E");
    expect(cableMaxRunFt(a12)).toBe(295);
    await inJob(async (ok) => {
      expect((await ok("cable", "list", "N")).cableTypes?.some?.((type: { code: string }) => type.code === "A12") ?? false).toBe(false);
      for (const x of ["5", "9"]) await ok("device", "add", "N", "--block", "C", "--sheet", "B01", "--at", `${x},5`);
      await ok("device", "set", "N", "C-1-01", "C-1-02", "--cable", "A12");
      const bom = bomRows(await ok("schedule", "show", "N", "bom"));
      expect(bom.find((row) => row.Item === "A12")).toMatchObject({ Description: "Ethernet, Data (CAT 6E), 23AWG – 4P", "Part Number": "I99997-1A", Qty: "2" });
      const gear = JSON.stringify(await ok("gear", "list", "N"));
      expect(gear).toContain("Patch Panel");
    });
  }, 60_000);
});

describe("item 2: the Intercom Schedule page and the SVW-305E (job 03)", () => {
  it("prints an intercom-only schedule on its own K Sheet ahead of the intercom details, with no empty Tap column", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "N", "--block", "DS", "--sheet", "B01", "--at", "5,5", "--model", "IX-MV7-HB-L");
      const table = await ok("schedule", "show", "N", "av");
      expect(table.title).toBe("Intercom Schedule");
      expect(table.sheets).toEqual(["K01"]);
      expect(table.columns).not.toContain("Tap");
      const pages = (await ok("page", "list", "N")).pages as { sheet: string; title: string }[];
      expect(pages.filter((page) => page.sheet.startsWith("K")).map((page) => `${page.sheet} ${page.title}`)).toEqual(["K01 Intercom Schedule", "K02 Intercom System Details"]);
    });
  }, 60_000);

  it("adds Genetec's SVW-305E client station by its part number", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "N", "--block", "C", "--sheet", "B01", "--at", "5,5");
      await ok("gear", "add", "N", "MDF", "SVW-305E-T3-S2000-I7", "--tag", "WS-1");
      const gear = JSON.stringify(await ok("gear", "list", "N"));
      expect(gear).toContain("Streamvault SVW-305E Tower Workstation");
    });
  }, 60_000);
});

describe("item 3: VMS camera licenses on a non-Verkada job (job 04)", () => {
  it("buys one Pelco VideoXpert license a camera when the recorder names VideoXpert, at the job's term", async () => {
    await inJob(async (ok) => {
      for (const x of ["5", "9", "13"]) await ok("device", "add", "N", "--block", "C", "--sheet", "B01", "--at", `${x},5`, "--model", "IMM12027-1EP");
      await ok("closet", "wall", "N", "MDF", "--network", "edc");
      expect(bomRows(await ok("schedule", "show", "N", "bom")).some((row) => /^VXP-/.test(row["Part Number"] ?? ""))).toBe(false);
      await ok("gear", "set", "N", "MDF", "NVR-1", "--model", "VXP-P2-96-6-D", "--maker", "Pelco");
      const five = await ok("schedule", "licenses", "N", "5");
      expect(five.buys.join(" ")).toMatch(/\b3 x VXP-1C-3Y\b/);
      expect((await ok("schedule", "licenses", "N", "1")).buys.join(" ")).toMatch(/\b3 x VXP-1C(?!-)/);
      await ok("schedule", "licenses", "N", "3", "--count", "VXP-1C-3Y=4");
      expect(bomRows(await ok("schedule", "show", "N", "bom")).find((row) => row["Part Number"] === "VXP-1C-3Y")).toMatchObject({ Manufacturer: "Pelco", Qty: "4" });
    });
  }, 90_000);
});

describe("item 4: intrusion set-up and video minimums count hours (job 02)", () => {
  it("gives alarm set-up 0.3 h a sensor and the i-PRO floors 8 h and 0.2 h, at the same dollars", async () => {
    await inJob(async (ok) => {
      for (const block of ["BP", "MS", "MS", "DPC"]) await ok("device", "add", "N", "--block", block, "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "N", "--block", "i-PRO WV-S22500-V3L", "--sheet", "B01", "--at", "9,8", "--closet", "MDF");
      const by = byRate(await ok("labor", "show", "N"));
      expect(by["ac.alarm.setup"]).toMatchObject({ qty: 3, hours: 0.9, dollars: 225 });
      expect(by["ipro.cabling.min"]).toMatchObject({ qty: 1, hours: 8, dollars: 1400 });
      expect(by["ipro.pm.min"]).toMatchObject({ qty: 1, hours: 0.2, dollars: 50 });
    });
  }, 90_000);
});
