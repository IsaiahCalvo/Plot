// Schneider comparison (2026-10-22): rebuilding SE-011 floors 4 to 6 in Plot. A reader tagged D-5-24 printed
// D-5-25 on I01, H02 and its cables, and a floor of wireless locks got an AC62, which takes none.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { ownNumber } from "../src/document/device.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { accessDoors } from "../src/document/set-schedules/access.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";

let root = "";
const JOB = "Hotel";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-typed-tag-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "floor", JOB, "B01", "--floor", "5");
  const rows = [
    { block: "CR", sheet: "B01", at: "4,4", tag: "CR-5-EL", typical: "A7" },
    { block: "CR", sheet: "B01", at: "6,4", tag: "D-5-01", typical: "A7" },
    { block: "CR", sheet: "B01", at: "8,4", tag: "D-5-24", typical: "A7" },
    { block: "CR", sheet: "B01", at: "12,4", tag: "D-5-03", typical: "A7" },
  ];
  const file = path.join(root, "rows.json");
  writeFileSync(file, JSON.stringify(rows));
  await ok("device", "add", JOB, "--from", file);
  await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "14,8");
}, 60000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a tag he typed carries its number", { timeout: 60000 }, () => {
  it("reads the number off a typed tag on the Device's floor, else keeps the sequence", () => {
    expect(ownNumber({ name: "D-5-24", buildingFloor: 5, sequence: 2 })).toBe(24);
    expect(ownNumber({ name: "CR-5-EL", buildingFloor: 5, sequence: 1 })).toBe(1);
    expect(ownNumber({ name: "D-4-24", buildingFloor: 5, sequence: 2 })).toBe(2);
    expect(ownNumber({ name: "C-P1-07", buildingFloor: -1, sequence: 3 })).toBe(7);
    expect(ownNumber({ name: "CR-1-01", buildingFloor: 1, sequence: 1 })).toBe(1);
  });

  it("prints the plan's D-5-24 on the point schedule, the panel and the cable tags", () => {
    const job = doc();
    const doors = Object.fromEntries(accessDoors(job as never).map((door) => [door.lead.name, door.door]));
    expect(doors["D-5-24"]).toBe("D-5-24");
    expect(doors["D-5-03"]).toBe("D-5-03");
    // The reader tagged D-5-01 keeps it; the elevator reader, with no number in its tag, takes the next free one.
    expect(doors["D-5-01"]).toBe("D-5-01");
    expect(doors["CR-5-EL"]).toBe("D-5-02");
    const build = panelJob(job).builds.find((item) => item.panel.tag === "ACP-5-01")!;
    const landed = Object.fromEntries(build.landings.map((landing) => [landing.door.lead.name, landing.door.name]));
    expect(landed["D-5-24"]).toBe("D-5-24");
    const tags = cableRunsOf(job as never).filter((run) => job.devices.find((device) => device.id === run.deviceId)?.name === "D-5-24").map((run) => run.tag);
    expect(tags.length).toBeGreaterThan(0);
    for (const tag of tags) expect(tag).toMatch(/-05-24$|^D-5-24/);
  });
});

describe("a floor of wireless locks gets controllers that take them", { timeout: 60000 }, () => {
  it("puts eight gateways and five wired doors on two AC42s, not an AC62", async () => {
    const job = "Locks";
    await ok("job", "new", job, "--name", job);
    await ok("block", "add", job, "--name", "WG", "--figure", "gateway", "--category", "Wireless Locks", "--typical", "M4");
    const rows = [
      ...Array.from({ length: 8 }, (_, i) => ({ block: "WG", sheet: "B01", at: `${3 + i * 2},4` })),
      ...Array.from({ length: 5 }, (_, i) => ({ block: "CR", sheet: "B01", at: `${3 + i * 2},9`, typical: "A7" })),
    ];
    const file = path.join(root, "locks.json");
    writeFileSync(file, JSON.stringify(rows));
    await ok("device", "add", job, "--from", file);
    await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "20,12");
    const panel = (await ok("panel", "list", job)).panels[0];
    expect(panel.boards).toEqual(["AC42", "AC42"]);
    const issued = await ok("job", "issue", job);
    expect(issued.warnings.filter((w: string) => /No wireless locks|Too many gateways/.test(w))).toEqual([]);
  });
});

describe("camera and intercom schedules print at Schneider's 9 pt when they fit", () => {
  it("grows a device list to 9 pt, and leaves a table too wide for it at its column-count size", async () => {
    const { fittedTypePt, scheduleTypePt } = await import("../src/document/set-schedules/layout.ts");
    const { canvasPt, TYPE } = await import("../src/document/paper-tokens.ts");
    const columns = Array.from({ length: 20 }, (_, i) => ({ key: `c${i}`, header: `Column ${i}`, weight: 1 }));
    const row = (text: string) => ({ deviceIds: [], cells: columns.map(() => text) });
    const short = { title: "Camera Schedule", columns, groups: [{ heading: "", rows: [row("A1")] }], deviceList: true as const };
    expect(fittedTypePt(short, 30)).toBe(canvasPt(TYPE.tableNK));
    const wide = { ...short, groups: [{ heading: "", rows: [row("A long words cell that will not fit")] }] };
    expect(fittedTypePt(wide, 30)).toBe(scheduleTypePt(20));
    // A point schedule keeps Schneider's 6.74 pt even with room to spare.
    expect(fittedTypePt({ ...short, deviceList: undefined }, 30)).toBe(scheduleTypePt(20));
  });

  it("a short list with a long Location or two wraps them and keeps its neighbours' 8.2 pt (Noor Add-on G02, look 11)", async () => {
    const { fittedTypePt, scheduleTypePt } = await import("../src/document/set-schedules/layout.ts");
    const { canvasPt, TYPE } = await import("../src/document/paper-tokens.ts");
    const columns = Array.from({ length: 25 }, (_, i) => ({ key: `c${i}`, header: `Col ${i}`, weight: 1 }));
    const row = (location: string) => ({ deviceIds: [], cells: columns.map((_, i) => (i === 2 ? location : "A1")) });
    const long = "Southwest corner, exterior (playground) by the gymnasium doors and the loading dock";
    const table = (rows: number) => ({ title: "Camera Schedule", columns, groups: [{ heading: "", rows: Array.from({ length: rows }, () => row(long)) }], deviceList: true as const });
    // Too wide on one line at 8.2 pt, but it fits on two.
    const inner = 20;
    expect(fittedTypePt(table(6), inner)).toBe(canvasPt(TYPE.tableGH));
    // A long list keeps the compact size: taller rows there cost a Sheet (Davion N02, Saddle River K03).
    expect(fittedTypePt(table(40), inner)).toBe(scheduleTypePt(25));
    // Words too long even for two lines stay at the compact size.
    expect(fittedTypePt({ ...table(6), groups: [{ heading: "", rows: [row(`${long} ${long} ${long} ${long}`)] }] }, inner)).toBe(scheduleTypePt(25));
  });
});
