// Bughunt 15: a three-building campus and a clinic (docs/ui/build-v4/BUGHUNT-15.md).
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fireWordsAgainst } from "../src/document/typical-gen/lock-fail.ts";
import { patchingClosetGroups } from "../src/document/patching-groups.ts";
import { rightFeedLabel } from "../src/document/riser/riser-draw-links.ts";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import type { PanelHost } from "../src/document/panel-layout/doors.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import type { RiserHost } from "../src/document/riser/riser-model.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import type { WallFieldHost } from "../src/document/wall-fields/closets.ts";

let root = "";
const CAMPUS = "Campus";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} should have failed`);
  return reply.error;
}
const docOf = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
type Rows = { rows: { cells: Record<string, string> }[] };
const cells = async (job: string, table: string) => {
  const shown = (await ok("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh15-"));
  await ok("job", "new", CAMPUS, "--name", CAMPUS);
  await ok("sheet", "plan", CAMPUS, "B01", "--file", AERIAL, "--fit");
  for (const name of ["A", "B", "C"]) {
    await ok("sheet", "add", CAMPUS, "--section", "B", "--name", `Building ${name}`, "--floor", "1");
  }
  await ok("sheet", "plan", CAMPUS, "B02", "--file", PLAN);
  await ok("sheet", "plan", CAMPUS, "B03", "--file", PLAN);
  await ok("sheet", "plan", CAMPUS, "B04", "--file", PLAN);
  await ok("sheet", "building", CAMPUS, "B02", "--building", "Building A");
  await ok("sheet", "building", CAMPUS, "B03", "--building", "Building B");
  await ok("sheet", "building", CAMPUS, "B04", "--building", "Building C");
  await ok("closet", "add", CAMPUS, "--floor", "1", "--name", "MDF", "--room", "120", "--building", "Building A");
  await ok("closet", "add", CAMPUS, "--floor", "1", "--room", "120", "--building", "Building B");
  await ok("closet", "add", CAMPUS, "--floor", "1", "--room", "120", "--building", "Building C");
  await ok("closet", "add", CAMPUS, "--floor", "1", "--name", "ENC-1", "--room", "P1", "--building", "Site", "--kind", "pole");
  await ok("device", "add", CAMPUS, "--block", "CD63", "--sheet", "B01", "--at", "17.2,7.9", "--at", "30.8,7.9", "--typical", "N12", "--closet", "ENC-1");
  await ok("device", "add", CAMPUS, "--block", "CR", "--sheet", "B02", "--at", "16.2,15.6", "--door", "100");
  await ok("device", "add", CAMPUS, "--block", "ACP", "--sheet", "B02", "--at", "17.4,6.8");
  await ok("device", "add", CAMPUS, "--block", "CR", "--sheet", "B03", "--at", "16.2,15.6", "--door", "100");
  await ok("device", "add", CAMPUS, "--block", "ACP", "--sheet", "B03", "--at", "17.4,6.8");
  await ok("device", "add", CAMPUS, "--block", "CR", "--sheet", "B04", "--at", "16.2,15.6", "--door", "100");
  await ok("device", "add", CAMPUS, "--block", "C", "--sheet", "B03", "--at", "16.2,13.8", "--location", "Lobby");
  await ok("device", "add", CAMPUS, "--block", "C", "--sheet", "B04", "--at", "16.2,13.8", "--location", "Lobby");
  await ok("closet", "land-all", CAMPUS);
}, 180000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 15: campus", { timeout: 120000 }, () => {
  it("keeps door 100 in each building its own door, on its own building's panel", async () => {
    const doc = docOf(CAMPUS);
    const job = panelJob(doc as unknown as PanelHost);
    // Tags restart in each building (KAL-632): each building's door 100 is its own CR-1-01.
    const buildingOf = (id: string) => {
      const device = doc.devices.find((item) => item.id === id)!;
      const sheetId = device.placement.kind === "placed" ? device.placement.sheetId : "";
      return doc.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === sheetId)?.building;
    };
    expect(job.doors.map((door) => `${buildingOf(door.lead.id)}/${door.lead.name}`).sort()).toEqual(["Building A/CR-1-01", "Building B/CR-1-01", "Building C/CR-1-01"]);
    const on = (building: string) => {
      const build = job.builds.find((one) => one.landings.some((landing) => buildingOf(landing.door.lead.id) === building));
      return build && `${buildingOf(build.panel.device.id)}/${build.panel.tag}`;
    };
    expect(on("Building A")).toBe("Building A/ACP-1-01");
    expect(on("Building B")).toBe("Building B/ACP-1-01");
    // Building C has no panel: its door lands on no other building's, and Issue asks for one there (KAL-1008).
    const findings = job.findings.map((finding) => finding.text).join("\n");
    expect(findings).toContain("No panel: 1 door (100) runs to IDF 1, Building C, which has no access panel.");
  });

  it("makes no Main Building riser for a site plan with no building", async () => {
    const doc = docOf(CAMPUS);
    const model = buildRiserModel(doc as unknown as RiserHost);
    expect(model.buildings.map((b) => b.name).sort()).toEqual(["Building A", "Building B", "Building C", "Site"]);
    const site = model.groups.filter((group) => group.building === "Site");
    expect(site.flatMap((group) => group.deviceIds).length).toBe(2);
  });

  it("names the building wherever two buildings each have an IDF 1", async () => {
    const rows = await cells(CAMPUS, "cable");
    const where = rows.filter((row) => row.From === "C-1-03" || row.From === "C-1-04").map((row) => row["Termination Location"]);
    expect(where.sort()).toEqual(["IDF 1 (120), Building B", "IDF 1 (120), Building C"]);
    const titles = wallFieldPlan(docOf(CAMPUS) as unknown as WallFieldHost).entries.map((entry) => entry.title);
    expect(titles).toContain("Wall Layout IDF 1 (120), Building B");
    expect(titles).toContain("Wall Layout IDF 1 (120), Building C");
    expect(titles).toContain("Wall Layout MDF (120)");
    const doc = docOf(CAMPUS);
    const headings = (patchingClosetGroups(doc as never, doc.devices) ?? []).map((group) => group.heading);
    expect(headings).toContain("IDF 1 (120), Building B, switch by others");
    expect(headings).toContain("IDF 1 (120), Building C, switch by others");
  });

  it("lists a panel typed in IDF 1 under its own building's IDF 1 on G01, and says when it is existing", async () => {
    await ok("device", "add", CAMPUS, "--block", "ACP", "--sheet", "B04", "--at", "17.4,6.8", "--location", "IDF 1");
    // Building C's own first panel is ACP-1-01, as A's and B's are: the command names it with its building.
    expect(await fails("device", "status", CAMPUS, "ACP-1-01", "existing")).toMatch(/more than one building.*Building C\/ACP-1-01/);
    await ok("device", "status", CAMPUS, "Building C/ACP-1-01", "existing");
    const row = (await cells(CAMPUS, "enclosure")).find((cell) => Object.values(cell).includes("IDF 1 (120), Building C"))!;
    expect(Object.values(row)).toContain("IDF 1 (120), Building C");
    expect(Object.values(row).join(" ")).toContain("Existing panel");
  });

  it("splits the NetWay pole switch into maker and part number on the Bill of Materials", async () => {
    await ok("device", "add", CAMPUS, "--block", "CD63", "--sheet", "B01", "--at", "30.8,13.2", "--typical", "N13", "--closet", "ENC-1");
    const row = (await cells(CAMPUS, "bom")).find((cell) => /Outdoor PoE Switch with PMK2/.test(cell.Description ?? ""))!;
    expect([row.Manufacturer, row["Part Number"]]).toEqual(["Altronix", "NetWaySP4BTWPX"]);
  });

  it("finds the Demolition List by its plain name", async () => {
    await ok("device", "status", CAMPUS, "C-1-04", "remove");
    const rows = await cells(CAMPUS, "demolition");
    expect(rows.map((row) => row["Block Name"])).toEqual(["C-1-04"]);
    await ok("undo", CAMPUS);
  });

  it("refuses a relocated Device's new spot off the page", async () => {
    const error = await fails("device", "status", CAMPUS, "C-1-01", "relocate", "--to", "999,999");
    expect(error).toContain("new spot inside the Viewport");
    await ok("device", "status", CAMPUS, "C-1-01", "relocate", "--to", "18,9", "--dry-run");
  });
});

describe("bughunt 15: clinic", { timeout: 180000 }, () => {
  const CLINIC = "Clinic";
  const doors = ["101", "102", "103", "104", "105", "106", "110", "111", "112", "113", "114", "120"];
  beforeAll(async () => {
    await ok("job", "new", CLINIC, "--name", CLINIC);
    await ok("sheet", "plan", CLINIC, "B01", "--file", PLAN);
    await ok("closet", "add", CLINIC, "--floor", "1", "--room", "120");
    const rows = doors.map((door, i) => ({ block: "CR", sheet: "B01", at: `${11 + i},${i % 2 ? 9 : 14}`, door, typical: i % 3 === 0 ? "A5" : "A1" }));
    const file = path.join(root, "doors.json");
    writeFileSync(file, JSON.stringify(rows));
    await ok("device", "add", CLINIC, "--from", file);
    await ok("device", "add", CLINIC, "--block", "ACP", "--sheet", "B01", "--at", "17.4,6.8");
  }, 180000);

  it("hangs a second board supply when one cannot carry six boards and twelve readers", async () => {
    const shown = await ok("panel", "show", CLINIC, "ACP-1-01");
    const board = shown.supplies.filter((s: { role: string }) => s.role === "board").map((s: { tag: string }) => s.tag);
    expect(board).toEqual(["DPS1-1-01", "DPS2-1-01"]);
    for (const row of shown.budget) if (row.capacityMa) expect(row.totalMa).toBeLessThanOrEqual(row.capacityMa);
    expect(shown.findings.join(" ")).not.toContain("Over budget");
    const job = panelJob(docOf(CLINIC) as unknown as PanelHost);
    const dps2 = job.builds[0]!.supplies.find((s) => s.tag === "DPS2-1-01")!;
    expect(dps2.enclosureTag).toBe("DPS-1-01B");
    expect(job.builds[0]!.landings.filter((l) => l.boardPower === "DPS2").length).toBeGreaterThan(0);
  });

  it("moves only the door whose port he takes, and a locked H01 keeps its drawing", async () => {
    await ok("page", "lock", CLINIC, "H01");
    const spots = () => panelJob(docOf(CLINIC) as unknown as PanelHost).builds[0]!.landings.map((l) => `${l.door.lead.name}:${l.board?.position}${l.port}`);
    const before = spots();
    const moved = await ok("panel", "port", CLINIC, "CR-1-01", "--board", "F", "--port", "Reader 1");
    expect(moved.moved).toHaveLength(1);
    expect(spots().filter((one) => !before.includes(one))).toHaveLength(2);
    // A second pick swaps with the door it displaces too: only two doors change, never a chain.
    const between = spots();
    await ok("panel", "port", CLINIC, "CR-1-03", "--board", "C", "--port", "Reader 1");
    expect(spots().filter((one) => !between.includes(one))).toHaveLength(2);
    const compare = await ok("page", "compare", CLINIC, "H01");
    expect(compare.outOfDate).toBe(true);
  });

  it("lists an intercom door on the Access Control Point Schedule, controlled by its intercom", async () => {
    await ok("device", "add", CLINIC, "--block", "IC", "--sheet", "B01", "--at", "17.4,16.4", "--door", "100", "--location", "Lobby");
    const row = (await cells(CLINIC, "access")).find((cell) => cell["Point Name"] === "100")!;
    expect(row["Termination Enclosure"]).toBe("IC-1-01");
    expect(row["Access Control Board"]).toBe("The intercom controls it");
    expect(row["Typical Wiring Detail"]).toMatch(/^A9/);
  });

  it("says when one panel takes doors of two systems", async () => {
    await ok("device", "add", CLINIC, "--block", "CR", "--sheet", "B01", "--at", "24,14", "--door", "130", "--typical", "A6");
    const shown = await ok("panel", "show", CLINIC, "ACP-1-01");
    expect(shown.findings.join(" ")).toContain("Two systems: ACP-1-01 is a Verkada panel, and 12 of its doors (101, 102 and 10 more) use Mercury Typicals.");
    await ok("undo", CLINIC);
  });

  it("breaks a long riser count into lines before the trunk when the trunk runs only down", () => {
    const u = { k: 1, x: (v: number) => v, pt: (v: number) => v } as unknown as Parameters<typeof rightFeedLabel>[0];
    const count = "(1) L1, (2) L3, (2) L4, (6) L, (2) D1, (3) E1, (1) A1, (1) L2, (1) E2";
    const items = rightFeedLabel(u, 100, 50, count, { x: 160, lo: 50, hi: 120 }, { kind: "closet", id: "x" } as never);
    const words = items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words.length).toBeGreaterThan(1);
    expect(words.join(" ")).toContain("(1) E2");
  });

  it("reads 'For a fail-safe lock, land ...' as a step, not as what A7's lock is", () => {
    expect(fireWordsAgainst("For a fail-safe lock, land L4 Red on NC.", "Fail Secure")).toEqual([]);
    expect(fireWordsAgainst("Fail-safe lock unlocks on a fire alarm.", "Fail Secure")).toHaveLength(1);
  });
});
