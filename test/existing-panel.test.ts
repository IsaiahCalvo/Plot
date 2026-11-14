import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { landingWords, panelJob } from "../src/document/panel-layout/index.ts";

/**
 * An ACP marked Existing to remain (River Edge gap 2): its doors land on it,
 * but Plot builds nothing for it. No Panel Type or H Sheet, no boards or
 * supplies on the closet wall, and the door reads "Existing ACP-1-01".
 */

let root = "";
const JOB = "Reno ACP";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = () => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
const pages = async () => ((await ok("page", "list", JOB)).pages as { sheet: string; kind: string }[]).map((p) => p.kind);

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-existing-acp-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  await ok("closet", "add", JOB, "--floor", "1", "--room", "Storage");
  await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "10,8");
  await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "12,8");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("existing access control panel", { timeout: 120000 }, () => {
  it("builds a new panel while it is New", async () => {
    expect(await pages()).toContain("panelType");
    expect(panelJob(docOf() as never).builds.map((b) => b.panel.tag)).toEqual(["ACP-1-01"]);
  });

  it("builds nothing for it once Existing, and its door lands on it", async () => {
    await ok("device", "status", JOB, "ACP-1-01", "existing");
    const kinds = await pages();
    expect(kinds).not.toContain("panelType");
    expect(kinds).not.toContain("boardSchedule");
    const job = panelJob(docOf() as never);
    expect(job.builds).toEqual([]);
    expect(job.existing.map((e) => [e.panel.tag, e.doors.length])).toEqual([["ACP-1-01", 1]]);
    expect(landingWords(job, job.existing[0]!.doors[0]!.id)).toBe("Existing ACP-1-01, field verify the port");
    const gear = JSON.stringify(await ok("gear", "list", JOB));
    // The panel hangs as itself, one existing box, with nothing new inside it.
    expect(gear).toMatch(/Existing Access Control Panel, field verify/);
    expect(gear).not.toMatch(/LPS|DPS|Trove|LP1502|AC4\d/);
    const access = (await ok("schedule", "show", JOB, "access")) as { groups: { rows: { cells: Record<string, string> }[] }[] };
    const row = access.groups[0]!.rows[0]!.cells;
    expect([row["Termination Enclosure"], row["Access Control Board"]]).toEqual(["ACP-1-01", "Existing, field verify"]);
    expect(row.Notes).toMatch(/existing ACP-1-01/);
  });
});

describe("a new board on an existing panel's bus", { timeout: 120000 }, () => {
  it("is bought, and the panel's doors read as landing on it (hub, Manchester Phase 3)", async () => {
    const before = JSON.stringify(await ok("schedule", "show", JOB, "bom"));
    expect(before).not.toMatch(/existing panel/);
    await ok("panel", "board", JOB, "ACP-1-01", "--add", "AC41");
    const job = panelJob(docOf() as never);
    expect(job.builds).toEqual([]);
    expect(job.existing[0]!.added.map((b) => b.model)).toEqual(["AC41"]);
    expect(landingWords(job, job.existing[0]!.doors[0]!.id)).toBe("Existing ACP-1-01, on a new AC41 on its bus, field verify the port");
    const bom = JSON.stringify(await ok("schedule", "show", JOB, "bom"));
    expect(bom).toMatch(/AC41/);
    expect(bom).toMatch(/ACP-1-01 \(existing panel\)/);
    const access = (await ok("schedule", "show", JOB, "access")) as { groups: { rows: { cells: Record<string, string> }[] }[] };
    const row = access.groups[0]!.rows[0]!.cells;
    expect(row["Access Control Board"]).toBe("New AC41, field verify");
    expect(row.Notes).toMatch(/new AC41 on existing ACP-1-01's bus/);
    expect(await pages()).not.toContain("panelType");
  });

  it("takes doors by panel assign, and shows in panel show and panel list (hub: 'There is no ACP')", async () => {
    await ok("panel", "assign", JOB, "CR-1-01", "--panel", "ACP-1-01");
    const shown = await ok("panel", "show", JOB, "ACP-1-01");
    expect(shown.existing).toBe(true);
    expect(shown.newBoards).toEqual(["AC41"]);
    expect(shown.landings[0].landsOn).toMatch(/new AC41 on its bus/);
    const list = await ok("panel", "list", JOB);
    expect(list.existing).toEqual([expect.objectContaining({ panel: "ACP-1-01", newBoards: ["AC41"] })]);
    await ok("panel", "set", JOB, "ACP-1-01", "--room", "Storage");
    // A second ACP dropped beside the door takes it: the reply says so.
    const added = await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "12.5,8");
    expect(JSON.stringify(added.doorsMoved ?? [])).toMatch(/now lands on ACP-1-02 \(was ACP-1-01\)|^\[\]$/);
  });
});

describe("cable EDC does not buy", { timeout: 120000 }, () => {
  it("keeps existing and by-others cable on the Cable Schedule, off the BOM (Englewood 3, Hillsdale 12)", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "14,8");
    const bomCodes = async () => {
      const bom = (await ok("schedule", "show", JOB, "bom")) as { groups: { heading: string; rows: { cells: Record<string, string> }[] }[] };
      return JSON.stringify(bom.groups.find((g) => g.heading === "Cables") ?? {});
    };
    expect(await bomCodes()).toMatch(/A1/);
    await ok("cable", "edit", JOB, "A1", "--existing", "yes");
    expect(docOf().cableTypes.find((t) => t.code === "A1")!.existing).toBe(true);
    expect(await bomCodes()).not.toMatch(/"A1"/);
    const cable = JSON.stringify(await ok("schedule", "show", JOB, "cable"));
    expect(cable).toMatch(/\(existing, reused\)/);
    // Adelphi gap 10: reused cable a row per Device, or not listed with one line that says so.
    await ok("schedule", "existing", JOB, "device");
    const perDevice = JSON.stringify(await ok("schedule", "show", JOB, "cable"));
    expect(perDevice).toMatch(/Existing cable, reused \(1 cable\)/);
    expect(perDevice).not.toMatch(/\(existing, reused\)/);
    await ok("schedule", "existing", JOB, "off");
    const off = JSON.stringify(await ok("schedule", "show", JOB, "cable"));
    expect(off).toMatch(/Existing cable, reused: \d+ cables? at \d+ Devices?, not listed/);
    expect(docOf().existingCables).toBe("off");
    await ok("schedule", "existing", JOB, "each");
    expect(docOf().existingCables).toBeUndefined();
    await ok("cable", "edit", JOB, "A1", "--existing", "no");
    await ok("cable", "edit", JOB, "all", "--by", "others");
    expect(docOf().cableTypes.every((t) => t.byOthers === true)).toBe(true);
    expect(JSON.stringify(await ok("schedule", "show", JOB, "cable"))).toMatch(/\(by others\)/);
    await ok("cable", "edit", JOB, "all", "--by", "edc");
    expect(docOf().cableTypes.some((t) => t.byOthers)).toBe(false);
  });
});

describe("a new panel's own network cable (St Leos gap 2)", { timeout: 120000 }, () => {
  it("puts an A1 run for a New ACP on the Cable Schedule, none for an existing one", async () => {
    await ok("device", "status", JOB, "ACP-1-01", "new");
    const rows = async () => ((await ok("schedule", "show", JOB, "cable")) as { groups: { rows: { cells: Record<string, string> }[] }[] }).groups.flatMap((g) => g.rows.map((r) => r.cells)).filter((c) => c.From === "ACP-1-01");
    expect((await rows()).map((c) => c.Cable)).toEqual(["A1"]);
    await ok("device", "status", JOB, "ACP-1-01", "existing");
    expect(await rows()).toEqual([]);
  });
});
