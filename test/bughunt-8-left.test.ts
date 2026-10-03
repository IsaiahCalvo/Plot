import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { patchingExcelHoldsEdits, readPlot } from "../src/document/plot-store.ts";
import { applyPatchingExcelOn, parsePatchingXlsx, patchingTableOf, PATCHING_TITLE } from "../src/document/patching.ts";
import { writeXlsxSheet } from "../src/document/xlsx.ts";
import { findBlock } from "../src/document/device.ts";
import { renderScheduleHtml } from "../src/sheet/schedule-ui.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/** The five items bughunt 8 left (docs/ui/build-v4/BUGHUNT-8.md, "Left"). */

const { ok, fails, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});

const doc = () => readPlot(path.join(root(), FILE)).document;
const folder = () => path.join(root(), JOB);
const xlsxOf = (name: string) => path.join(folder(), `${name} Patching Schedule.xlsx`);

/** Type an IP for C-1-01 and a new row C-1-09 into the job's Excel, as he would in Excel. */
function typeIntoExcel(file: string, ip: string): void {
  const rows = patchingTableOf(doc()).map((cells) => [...cells]);
  const at = rows[0]!.indexOf("IP");
  rows.find((cells) => cells[0] === "C-1-01")![at] = ip;
  rows.push(["C-1-09", ...rows[0]!.slice(1).map(() => "")]);
  writeFileSync(file, writeXlsxSheet({ sheetName: PATCHING_TITLE, rows }));
}
const ipIn = async (file: string, tag = "C-1-01") => (await parsePatchingXlsx(new Uint8Array(readFileSync(file)))).find((row) => row.tag === tag)?.ip;

describe("renaming the job file carries its Excel along", () => {
  it("keeps edits he has not applied, under the new name, and says so", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    typeIntoExcel(xlsxOf("Maple Street School"), "10.1.1.20");
    const renamed = await ok("job", "rename", JOB, "--name", "Maple Annex");
    expect(renamed.excel).toContain("Your job Excel has edits Plot lacks");
    expect(existsSync(xlsxOf("Maple Street School"))).toBe(false);
    expect(await ipIn(xlsxOf("Maple Annex"))).toBe("10.1.1.20");
    expect(await ipIn(xlsxOf("Maple Annex"), "C-1-09")).toBe("");
    // The keep rule still knows what Plot last wrote: the edits wait for Apply.
    expect(patchingExcelHoldsEdits(path.join(folder(), "Maple Annex.plt"), readPlot(path.join(folder(), "Maple Annex.plt")).document)).toBe(true);
    // Renamed back, the workbook follows again.
    await ok("job", "rename", "Maple School/Maple Annex.plt", "--name", "Maple Street School");
    expect(await ipIn(xlsxOf("Maple Street School"))).toBe("10.1.1.20");
  });

  it("renames an unedited workbook to match, and moves a stray one under the new name to the backups", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    writeFileSync(xlsxOf("Maple Annex"), "a workbook left from an older job");
    const renamed = await ok("job", "rename", JOB, "--name", "Maple Annex");
    expect(renamed.excel).toBeUndefined();
    expect(existsSync(xlsxOf("Maple Street School"))).toBe(false);
    expect((await parsePatchingXlsx(new Uint8Array(readFileSync(xlsxOf("Maple Annex"))))).map((row) => row.tag)).toContain("C-1-01");
    const backups = readdirSync(path.join(folder(), ".plot-backups", "Maple Annex"));
    expect(backups.some((file) => file.startsWith("replaced-") && file.endsWith("Maple Annex Patching Schedule.xlsx"))).toBe(true);
  });
});

describe("the Patching Schedule shows Apply when the job's Excel holds edits", () => {
  it("puts Apply Excel edits in the toolbar and a line under the title", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    const plt = path.join(root(), FILE);
    expect(patchingExcelHoldsEdits(plt, doc())).toBe(false);
    typeIntoExcel(xlsxOf("Maple Street School"), "10.1.1.21");
    expect(patchingExcelHoldsEdits(plt, doc())).toBe(true);
    const html = renderScheduleHtml({ document: doc(), kind: "patching", selectedDeviceId: null, jobExcelEdits: true });
    const actions = html.slice(html.indexOf('class="sc-actions"'), html.indexOf('class="sc-more"'));
    expect(actions).toContain("data-apply-job-patching");
    expect(actions).toContain("Apply Excel edits");
    expect(html).toContain("Your job Excel has edits Plot lacks.");
    const plain = renderScheduleHtml({ document: doc(), kind: "patching", selectedDeviceId: null, jobExcelEdits: false });
    expect(plain).not.toContain("Apply Excel edits");
    expect(plain).toContain("Apply the job's Excel");
  });
});

describe("a row added in Excel takes the job's own Block for its prefix", () => {
  it("comes in as the job's Verkada camera, not the stock Axis C", async () => {
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B01", "--at", "6,3");
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B01", "--at", "8,3");
    await ok("device", "add", JOB, "--block", "CD43", "--sheet", "B01", "--at", "10,3");
    const now = doc();
    const rows = await parsePatchingXlsx(writeXlsxSheet({ sheetName: PATCHING_TITLE, rows: [...patchingTableOf(now), ["C-1-09"]] }));
    const applied = applyPatchingExcelOn({ document: now, rows });
    expect(applied.report.added).toEqual([{ tag: "C-1-09", block: "Verkada CD53" }]);
    expect(findBlock(now.stencil, applied.devices.find((d) => d.name === "C-1-09")!.blockId)?.name).toBe("Verkada CD53");
  });

  it("takes the stock Block when the job has none of that prefix", async () => {
    const now = doc();
    const rows = await parsePatchingXlsx(writeXlsxSheet({ sheetName: PATCHING_TITLE, rows: [...patchingTableOf(now), ["C-1-09"]] }));
    expect(applyPatchingExcelOn({ document: now, rows }).report.added).toEqual([{ tag: "C-1-09", block: "C" }]);
  });
});

describe("Move to Sheet keeps the Device", () => {
  it("moves C-1-01 to B02 with its id, tag, IP and switch port, in one undo step", async () => {
    await ok("device", "add", JOB, "--block", "Switch", "--sheet", "B01", "--at", "30,4", "--closet", "MDF");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3", "--ip", "10.1.1.30");
    const was = doc().devices.find((d) => d.name === "C-1-01")!;
    expect(was.patch.switch).toBe("SW-1-01");
    const moved = await ok("device", "move", JOB, "C-1-01", "--sheet", "B02");
    expect(moved.label).toBe("Move C-1-01 to B02");
    const now = doc().devices.find((d) => d.id === was.id)!;
    expect(now.placement).toMatchObject({ kind: "placed", sheetId: "B2", xIn: 6, yIn: 3 });
    expect([now.name, now.patch.ip, now.patch.switch, now.patch.switchPort, now.cable]).toEqual([was.name, "10.1.1.30", "SW-1-01", was.patch.switchPort, was.cable]);
    expect(doc().devices).toHaveLength(2);
    await ok("undo", JOB);
    expect(doc().devices.find((d) => d.id === was.id)!.placement).toMatchObject({ sheetId: "B1" });
  });

  it("takes --to for one Device, and refuses a Device already there", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    await ok("device", "move", JOB, "C-1-01", "--sheet", "B02", "--to", "12,8");
    expect(doc().devices[0]!.placement).toMatchObject({ sheetId: "B2", xIn: 12, yIn: 8 });
    expect((await fails("device", "move", JOB, "C-1-01", "--sheet", "B02")).error).toContain("already on");
  });
});

describe("plot device add takes many Devices in one step", () => {
  it("drops one Device at each --at, as one undo step", async () => {
    const made = await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3", "--at", "9,3", "--at", "12,3", "--location", "Hall");
    expect(made.label).toBe("Place 3 Devices");
    expect(doc().devices.map((d) => d.name)).toEqual(["C-1-01", "C-1-02", "C-1-03"]);
    await ok("undo", JOB);
    expect(doc().devices).toHaveLength(0);
  });

  it("reads a JSON list and a CSV file, each row with its own flags", async () => {
    const json = path.join(root(), "devices.json");
    writeFileSync(json, JSON.stringify([
      { block: "C", sheet: "B01", at: "6,3", ip: "10.1.1.40" },
      { block: "CD53", sheet: "B02", at: [8, 4], location: "Gym" },
      { block: "WAP", sheet: "B01", x: 10, y: 5 },
    ]));
    await ok("device", "add", JOB, "--from", json);
    expect(doc().devices.map((d) => d.name)).toEqual(["C-1-01", "C-2-01", "WAP-1-01"]);
    expect(doc().devices[0]!.patch.ip).toBe("10.1.1.40");
    const csv = path.join(root(), "spots.csv");
    writeFileSync(csv, 'at,location\n"14,3",Lobby\n"16,3",\n');
    const made = await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--from", csv);
    expect(made.label).toBe("Place 2 Devices");
    expect(doc().devices.map((d) => d.name)).toEqual(["C-1-01", "C-2-01", "WAP-1-01", "C-1-02", "C-1-03"]);
  });

  it("writes nothing when one row is wrong", async () => {
    const json = path.join(root(), "bad.json");
    writeFileSync(json, JSON.stringify([{ block: "C", sheet: "B01", at: "6,3" }, { block: "Nope", sheet: "B01", at: "7,3" }]));
    const reply = await fails("device", "add", JOB, "--from", json);
    expect(reply.error).toMatch(/Nope/);
    expect(doc().devices).toHaveLength(0);
  });
});

describe("plot starts from its stripped-TypeScript cache", () => {
  it("answers the same with and without the cache, and writes nothing to stderr", () => {
    const run = (cache: string) =>
      spawnSync(process.execPath, [path.join(import.meta.dirname, "..", "bin", "plot.mjs"), "--root", root(), "device", "list", JOB], { encoding: "utf8", env: { ...process.env, PLOT_TS_CACHE: cache } });
    const cached = run("1");
    const plain = run("0");
    expect(cached.status).toBe(0);
    expect(cached.stderr).toBe("");
    expect(cached.stdout).toBe(plain.stdout);
  }, 60000);
});
