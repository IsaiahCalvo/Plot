import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";

/**
 * Blind test set 6 (KAL-612), fixes 88: access control panels on Schneider's Galaxy and 550 Madison jobs.
 * - Lenel OnGuard boards (job 02 gap 3, job 03 gap 3): LNL-X3300 with LNL-1320s, LNL-X4420 by Model.
 * - AMAG boards past the four Plot had (job 04 gap 2): 2DBC, AC24/4, OC4/8, DBU.
 * - Eight reader boards an enclosure (job 02 gap 6, job 03 gap 3), and one AL1012ULXPD8 where one AL400 cannot
 *   carry the boards (job 02 gap 5).
 * - A new ACP joins its own closet's controller (job 02 gap 4); the head-end closet's ACP leads (job 04 bug 1).
 */

let root = "";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
const buildOf = (job: string, tag: string) => panelJob(docOf(job)).builds.find((b) => b.panel.tag === tag)!;
const models = (job: string, tag: string) => buildOf(job, tag).boards.map((b) => b.product.model);
/** n spots in a row along y = 4, on Viewport inches. */
const spots = (n: number, x0 = 3): string[] => Array.from({ length: n }, (_, i) => `${x0 + (i % 10) * 0.8},${4 + Math.floor(i / 10) * 0.8}`);

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f88-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("Lenel OnGuard panels", { timeout: 180_000 }, () => {
  const JOB = "Lenel";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "2,3");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "Storage");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...spots(5).flatMap((at) => ["--at", at]), "--typical", "A1");
  }, 180_000);

  it("stays Mercury on a job that never names Lenel", () => {
    expect(models(JOB, "ACP-1-01")[0]).toBe("LP1502");
  });

  it("takes LNL-X3300 and LNL-1320s, an LNL-1300 for the odd door, once the Systems line names OnGuard", async () => {
    await ok("sheet", "title", JOB, "B01", "--field", "systemsDescription", "--value", "Access Control (Lenel OnGuard)");
    expect(models(JOB, "ACP-1-01")).toEqual(["LNL-X3300", "LNL-1320", "LNL-1320", "LNL-1300"]);
    const shown = await ok("panel", "show", JOB, "ACP-1-01");
    expect(shown.family).toMatch(/^Lenel OnGuard/);
    const bom = JSON.stringify(await ok("schedule", "show", JOB, "bom"));
    expect(bom).toContain("LNL-1320-S3");
    expect(bom).not.toMatch(/"MR52"|LP1502/);
    // OnGuard named: one software door license a door.
    expect(bom).toContain("LenelS2 OnGuard");
  });

  it("takes --model LNL-X4420: two readers on the controller, then LNL-1320s", async () => {
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "LNL-X4420");
    expect(models(JOB, "ACP-1-01")).toEqual(["LNL-X4420", "LNL-1320", "LNL-1320"]);
    expect(buildOf(JOB, "ACP-1-01").landings.filter((l) => l.board).length).toBe(5);
  });

  it("adds Lenel and Mercury I/O boards by name", async () => {
    await ok("panel", "board", JOB, "ACP-1-01", "--add", "LNL-1100-S3");
    await ok("panel", "board", JOB, "ACP-1-01", "--add", "MR16OUT");
    expect(models(JOB, "ACP-1-01")).toEqual(expect.arrayContaining(["LNL-1100", "MR16OUT"]));
  });
});

describe("AMAG boards", { timeout: 180_000 }, () => {
  const JOB = "Amag";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,10", "--at", "11,10", "--typical", "A1");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "16,10", "--location", "MDF");
  }, 180_000);

  it("takes --model AMAG and the M2150 boards Schneider's 550 Madison set hangs", async () => {
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AMAG");
    await ok("panel", "board", JOB, "ACP-1-01", "--add", "M2150-AC24/4");
    await ok("panel", "board", JOB, "ACP-1-01", "--add", "OC4/8");
    expect(models(JOB, "ACP-1-01")).toEqual(expect.arrayContaining(["M2150-4DBC", "M2150-AC24/4", "M2150-OC4/8"]));
  });
});

describe("eight reader boards an enclosure, and a new ACP joins its closet's controller", { timeout: 240_000 }, () => {
  const JOB = "Fill";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "West TR", "--room", "Storage");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "East TR", "--room", "Office");
    await ok("closet", "spot", JOB, "West TR", "--sheet", "B01", "--at", "2,3");
    await ok("closet", "spot", JOB, "East TR", "--sheet", "B01", "--at", "20,13");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "Storage");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,12", "--location", "Office");
    await ok("panel", "set", JOB, "ACP-1-02", "--controller", "none");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...spots(20, 14).map((at) => at.replace(/,4/, ",12").replace(/,4\.8/, ",12.8")).flatMap((at) => ["--at", at]), "--typical", "A1");
  }, 240_000);

  it("keeps 16 doors in the first enclosure and says to add one, and one AL1012ULXPD8 carries its boards", () => {
    const east = buildOf(JOB, "ACP-1-02");
    expect(east.landings).toHaveLength(20);
    const finding = panelJob(docOf(JOB)).findings.find((f) => f.panel === "ACP-1-02" && f.kind === "boards");
    expect(finding?.text).toMatch(/one enclosure holds 8\. Add an ACP in the same closet/);
  });

  it("hangs a new ACP in the same closet on that closet's controller, and fills it with the doors past 16", async () => {
    const added = await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "21,12", "--location", "Office");
    expect(added.subpanels?.[0]).toContain("ACP-1-03 holds MR52 boards on ACP-1-02's controller, in the same closet");
    expect((await ok("panel", "show", JOB, "ACP-1-03")).controller).toBe("ACP-1-02");
    const east = buildOf(JOB, "ACP-1-02");
    const sub = buildOf(JOB, "ACP-1-03");
    expect(east.landings).toHaveLength(16);
    expect(sub.landings).toHaveLength(4);
    expect(models(JOB, "ACP-1-02")).toHaveLength(8);
    // 16 doors: two AL600ULACM for the locks, one AL1012ULXPD8 for eight boards (not three AL400ULPD8).
    // One 16-output lock supply for the 16 locks: 550 Madison hangs a Maximal33D on its 16-door panels, Galaxy one FPO250 a box (owner OK 2026-12-02).
    expect(east.supplies.map((s) => s.product.model)).toEqual(["Maximal33D", "AL1012ULXPD8"]);
    expect(panelJob(docOf(JOB)).findings.filter((f) => f.kind === "boards")).toEqual([]);
  });

  it("leaves a panel of a few doors on one AL400ULPD8", () => {
    expect(buildOf(JOB, "ACP-1-03").supplies.map((s) => s.product.model)).toEqual(["AL600ULACM", "AL400ULPD8"]);
  });
});

describe("the head-end closet's controller leads", { timeout: 240_000 }, () => {
  const JOB = "Head";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Cellar Plan", "--floor", "P3");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "106");
    await ok("closet", "add", JOB, "--floor", "P3", "--name", "IDF SC2", "--room", "SC2-48");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,10", "--typical", "A1");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "10,10", "--typical", "A1");
  }, 240_000);

  it("makes the MDF's ACP the controller when the cellar's ACP was placed first", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B02", "--at", "16,10", "--location", "SC2-48");
    const added = await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "16,10", "--location", "MDF");
    const [mdf, cellar] = [buildOf(JOB, "ACP-1-01"), panelJob(docOf(JOB)).builds.find((b) => b.panel.tag !== "ACP-1-01")!];
    expect(mdf.controller).toBeUndefined();
    expect(mdf.boards[0]!.product.model).toBe("LP1502");
    expect(cellar.controller?.tag).toBe("ACP-1-01");
    expect(JSON.stringify(added.subpanels)).toContain(`${cellar.panel.tag} now holds MR52 boards on ACP-1-01's controller`);
  });
});
