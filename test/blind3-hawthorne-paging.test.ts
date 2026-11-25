// Blind test set 3, job 04 (Hawthorne Christian Academy): a paging add-on to the owner's existing Nyquist system.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { zoneSchedule } from "../src/document/set-schedules/paging.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { laborEstimate } from "../src/document/labor/estimate.ts";
import { nyquistAddOn } from "../src/document/systems/paging-addon.ts";
import { zoneDiscColors } from "../src/document/print-zone-colors.ts";
import { scannedPlanSheets } from "../src/agent/paging-rooms-hint.ts";
import { runsOf } from "../src/document/links/index.ts";
import { makePdfPage } from "./underlay-fixtures.ts";

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};
const warnings = (doc: PlotDocument): string[] => setWarnings(doc as never).map((w) => setWarningText(w as never));
const bomRows = (doc: PlotDocument): string[] => bomSchedule(doc as never).groups.flatMap((g) => g.rows.map((r) => r.cells.join(" | ")));
const tag = (doc: PlotDocument, name: string) => doc.devices.find((d) => d.name === name)!;
/** Where a Device's data cable lands: "<switch or head end name> <port>". */
function landing(doc: PlotDocument, name: string): string {
  const run = runsOf(doc as never).find((one) => one.a.kind === "device" && one.a.deviceId === tag(doc, name).id && one.b.kind === "port");
  if (!run || run.b.kind !== "port") return "";
  const on = (doc.equipment ?? []).find((item) => item.id === (run.b as { equipmentId: string }).equipmentId);
  return `${on?.name ?? "?"} ${run.b.port}`;
}

/**
 * An add-on: speakers on two 25 V zones, a new NQ-A4060-G2 in an IDF, and the owner's Nyquist head end kept (an
 * existing PA, as the blind test's designer showed it).
 */
async function addOn(job: string): Promise<void> {
  await ok("job", "new", job, "--name", `${job} Academy`);
  await ok("closet", "add", job, "--floor", "1", "--name", "IDF", "--room", "105");
  await ok("closet", "spot", job, "IDF", "--sheet", "B01", "--at", "10,10");
  for (const x of [3, 5]) await ok("device", "add", job, "--block", "SPK", "--sheet", "B01", "--at", `${x},8`, "--zone", "1 Halls", "--tap", "2 W @ 25 V", "--location", "Hall");
  for (const x of [3, 5]) await ok("device", "add", job, "--block", "SPK", "--sheet", "B01", "--at", `${x},12`, "--zone", "2 Gym", "--tap", "2 W @ 25 V", "--location", "Gym");
  await ok("device", "add", job, "--block", "AMP", "--model", "NQ-A4060-G2", "--sheet", "B01", "--at", "10,11", "--location", "IDF 105", "--zone", "1 Halls, 2 Gym");
  await ok("device", "add", job, "--block", "PA", "--sheet", "B01", "--at", "11,11", "--location", "IDF 105");
  await ok("device", "status", job, "PA-1-01", "existing");
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-b3-04-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("blind test set 3, job 04: a paging add-on to the owner's Nyquist system", () => {
  it("counts the owner's existing head end as the controller (bug 1)", async () => {
    await addOn("Ctrl");
    const doc = docOf("Ctrl");
    expect(nyquistAddOn(doc as never)).toBe(true);
    expect(warnings(doc).filter((w) => w.includes("system controller"))).toEqual([]);
  });

  it("buys the call licence pack, no controller, bundle or UPS, and a 2U shelf (items 16, 17)", async () => {
    await addOn("Parts");
    const rows = bomRows(docOf("Parts"));
    expect(rows.some((row) => row.includes("NQ-C4000CCLX") && row.includes("| 1 |"))).toBe(true);
    expect(rows.filter((row) => /NQ-SYSCTRL|NQ-C4000-B\d|LENSUPS1500/.test(row))).toEqual([]);
    expect(rows.some((row) => row.includes("LENSNQ2USHELF") && row.includes("| 1 |"))).toBe(true);
  });

  it("keeps a typed licence line in place of its own", async () => {
    await addOn("Typed");
    await ok("bom", "add", "Typed", "--description", "Call licences", "--maker", "Bogen", "--part", "NQ-C4000CCLX", "--qty", "2");
    expect(bomRows(docOf("Typed")).filter((row) => row.includes("NQ-C4000CCLX")).length).toBe(1);
  });

  it("does not treat a new head end job as an add-on", async () => {
    await addOn("New");
    await ok("device", "status", "New", "PA-1-01", "new");
    const doc = docOf("New");
    expect(nyquistAddOn(doc as never)).toBe(false);
    expect(bomRows(doc).some((row) => row.includes("NQ-C4000CCLX"))).toBe(false);
  });

  it("adds the Bluetooth music input with its pre-amp, and the pre-amp's set-up hours (items 17, 20)", async () => {
    await addOn("Music");
    const reply = await ok("paging", "music", "Music", "--closet", "IDF");
    expect(reply.note).toContain("NQ-P0100");
    const doc = docOf("Music");
    const rows = bomRows(doc);
    expect(rows.some((row) => row.includes("W29-US"))).toBe(true);
    expect(rows.some((row) => row.includes("NQ-P0100"))).toBe(true);
    const lines = laborEstimate(doc).lines;
    expect(lines.find((line) => line.rate === "nq.controller")?.qty).toBe(1);
    expect(lines.find((line) => line.rate === "nq.training")?.qty).toBe(1);
    expect(lines.find((line) => line.rate === "nq.device")?.devices).toContain("NQ-P0100");
  });

  it("leaves the owner's head end alone and keeps a typed switch (bug 2)", async () => {
    await addOn("Land");
    await ok("closet", "land-all", "Land");
    // The amplifier lands on the closet's own switch, never on the existing head end.
    expect(landing(docOf("Land"), "AMP-1-01")).toMatch(/^SW-IDF \d+$/);
    await ok("closet", "add", "Land", "--floor", "1", "--name", "IDF 2", "--room", "110");
    await ok("closet", "spot", "Land", "IDF 2", "--sheet", "B01", "--at", "20,10");
    await ok("device", "add", "Land", "--block", "Verkada CD43", "--sheet", "B01", "--at", "20,8", "--location", "Hall 110");
    await ok("closet", "land-all", "Land");
    await ok("device", "set", "Land", "AMP-1-01", "--switch", "SW-IDF 2", "--switchPort", "");
    await ok("closet", "land-all", "Land");
    expect(landing(docOf("Land"), "AMP-1-01")).toMatch(/^SW-IDF 2 \d+$/);
  });

  it("gives two closets' amplifiers on one head end two ports (bug 3)", async () => {
    const job = "Ports";
    await ok("job", "new", job, "--name", job);
    for (const [name, x] of [["IDF A", 5], ["IDF B", 25]] as const) {
      await ok("closet", "add", job, "--floor", "1", "--name", name, "--room", name);
      await ok("closet", "spot", job, name, "--sheet", "B01", "--at", `${x},10`);
      await ok("device", "add", job, "--block", "SPK", "--sheet", "B01", "--at", `${x},8`, "--zone", name === "IDF A" ? "1" : "2");
      await ok("device", "add", job, "--block", "AMP", "--model", "NQ-A4060-G2", "--sheet", "B01", "--at", `${x},11`, "--zone", name === "IDF A" ? "1" : "2", "--closet", name);
    }
    await ok("device", "add", job, "--block", "PA", "--closet", "none");
    await ok("closet", "land-all", job);
    const doc = docOf(job);
    const ports = ["AMP-1-01", "AMP-1-02"].map((name) => landing(doc, name));
    expect(new Set(ports).size).toBe(2);
    expect(warnings(doc).filter((w) => w.startsWith("Port taken"))).toEqual([]);
  });

  it("gives a horn added to a 25 V zone a 25 V tap (bug 5)", async () => {
    await addOn("Horn");
    await ok("device", "add", "Horn", "--block", "HRN", "--sheet", "B01", "--at", "7,12", "--zone", "2 Gym", "--location", "Gym");
    expect(tag(docOf("Horn"), "HRN-1-01").fields?.tap).toMatch(/@ 25 V$/);
    // A zone at 70 V keeps the horn's own tap.
    await ok("device", "add", "Horn", "--block", "HRN", "--sheet", "B01", "--at", "9,14", "--zone", "3 Field", "--location", "Outside");
    expect(tag(docOf("Horn"), "HRN-1-02").fields?.tap ?? "").toBe("");
  });

  it("lists zone groups under the zones and colors the zones on the plans (item 18)", async () => {
    await addOn("Zones");
    await ok("paging", "group", "Zones", "--name", "Combined Interior", "--zones", "1,2");
    await ok("paging", "group", "Zones", "--name", "Page All", "--zones", "all");
    const listed = await ok("paging", "group", "Zones");
    expect(listed.groups.map((g: { name: string }) => g.name)).toEqual(["Combined Interior", "Page All"]);
    await expect(runCommand(root, ["paging", "group", "Zones", "--name", "Bad", "--zones", "9"])).resolves.toMatchObject({ ok: false });
    await ok("paging", "colors", "Zones", "on");
    const doc = docOf("Zones");
    const table = zoneSchedule(doc as never);
    const groups = table.groups.find((g) => g.heading === "Zone groups")!.rows.map((r) => r.cells);
    expect(groups.map((cells) => cells[1])).toEqual(["Combined Interior", "Page All"]);
    expect(groups[0]![3]).toBe("Zones 1 Halls, 2 Gym");
    expect(table.groups[0]!.rows.map((r) => r.cells[1])).toEqual(["Halls (Blue)", "Gym (Green)"]);
    expect(zoneDiscColors(doc as never).size).toBe(4);
    await ok("paging", "colors", "Zones", "off");
    await ok("paging", "group", "Zones", "--name", "Page All", "--remove");
    const after = docOf("Zones");
    expect(zoneDiscColors(after as never).size).toBe(0);
    expect(zoneSchedule(after as never).groups.find((g) => g.heading === "Zone groups")!.rows.length).toBe(1);
  });

  it("says when a plan is a scan it can't read room names on (item 19)", async () => {
    const job = "Scan";
    await ok("job", "new", job, "--name", job);
    const scan = path.join(root, "scan.pdf");
    const vector = path.join(root, "vector.pdf");
    writeFileSync(scan, makePdfPage({ text: "" }));
    writeFileSync(vector, makePdfPage({ text: "OFFICE 101" }));
    await ok("sheet", "add", job, "--section", "B", "--name", "Second Floor", "--floor", "2");
    await ok("sheet", "plan", job, "B01", "--file", scan, "--fit");
    await ok("sheet", "plan", job, "B02", "--file", vector, "--fit");
    await ok("device", "add", job, "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--zone", "1");
    await ok("device", "add", job, "--block", "SPK", "--sheet", "B02", "--at", "8,8", "--zone", "1");
    expect(await scannedPlanSheets(docOf(job))).toEqual(["B01"]);
  });

  it("keeps the plan centered when sheet scale snaps to a standard scale (bug 4)", async () => {
    const job = "Snap";
    await ok("job", "new", job, "--name", job);
    const plan = path.join(root, "snap.pdf");
    writeFileSync(plan, makePdfPage({ text: "OFFICE 101" }));
    await ok("sheet", "plan", job, "B01", "--file", plan, "--fit");
    const middle = () => {
      const sheet = docOf(job).sections.flatMap((s) => s.sheets).find((one) => one.viewport.underlay)!;
      const at = sheet.viewport.underlay!.placement as { xIn: number; yIn: number; widthIn: number; heightIn: number };
      return [at.xIn + at.widthIn / 2, at.yIn + at.heightIn / 2];
    };
    const before = middle();
    await ok("sheet", "scale", job, "B01", "--from", "2,3", "--to", "9,3", "--length", "57'", "--snap", "1/8\" = 1'-0\"");
    const after = middle();
    expect(after[0]).toBeCloseTo(before[0]!, 3);
    expect(after[1]).toBeCloseTo(before[1]!, 3);
  });
});
