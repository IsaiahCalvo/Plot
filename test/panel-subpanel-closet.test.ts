import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { panelNotes } from "../src/document/panel-layout/notes.ts";
import { boardRows } from "../src/document/panel-layout/schedules.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";

/**
 * One panel's boards in two closets (Mountain Lakes HS, job 72 gap 2): the LP1502 in the MDF, its MR52s in a
 * second Trove in an IDF on the controller's RS-485. The IDF's ACP names its controller in its Panel field.
 */

let root = "";
const JOB = "Two closet panel";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = () => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-subpanel-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
  await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "Office");
  await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "2,3");
  await ok("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "20,13");
  await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "Storage", "--model", "LP1502");
  await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,12", "--location", "Office");
  for (const at of ["3,2", "4,2", "19,12", "18,12", "20,11", "19,11"]) await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", at, "--typical", "A1");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a subpanel enclosure in another closet", { timeout: 120000 }, () => {
  it("is a full panel with its own controller until its Panel field names one", async () => {
    const job = panelJob(docOf());
    const two = job.builds.find((b) => b.panel.tag === "ACP-1-02")!;
    expect(two.boards[0]!.product.model).toMatch(/LP1502/);
    expect(two.controller).toBeUndefined();
  });

  it("holds MR52s only, runs on the controller's RS-485, and the riser draws that run", async () => {
    await ok("panel", "set", JOB, "ACP-1-02", "--controller", "ACP-1-01");
    const doc = docOf();
    const job = panelJob(doc);
    const one = job.builds.find((b) => b.panel.tag === "ACP-1-01")!;
    const two = job.builds.find((b) => b.panel.tag === "ACP-1-02")!;
    expect(two.boards.map((b) => b.product.model)).toEqual(["MR52", "MR52"]);
    expect(two.enclosure).not.toBeNull();
    expect(two.landings).toHaveLength(4);
    expect(two.controller).toEqual({ tag: "ACP-1-01", room: one.panel.room });
    expect(one.subpanels).toEqual([{ tag: "ACP-1-02", room: two.panel.room }]);
    expect(two.panel.room).toMatch(/IDF 1/);
    // Its own supplies, in its own closet.
    expect(two.supplies.map((s) => s.tag)).toEqual(expect.arrayContaining(["LPS1-1-02", "DPS1-1-02"]));
    // Addresses go on after the controller's own MR52s.
    const rows = boardRows(job.builds, () => "");
    const address = (enclosure: string) => rows.filter((r) => r[1] === enclosure && /MR52/.test(r[3]!)).map((r) => r[7]);
    expect(address("ACP-1-01")).toEqual([]);
    expect(address("ACP-1-02")).toEqual(["1 (S1 ON)", "2 (S2 ON)"]);
    expect(panelNotes(two).join(" ")).toMatch(/subpanels only.*controller in ACP-1-01/);
    expect(panelNotes(one).join(" ")).toMatch(/also runs the subpanels in ACP-1-02/);
    const riser = buildRiserModel(doc as never);
    const bus = riser.backbones.find((b) => b.rs485);
    expect(bus?.rs485?.pairs).toEqual([["ACP-1-01", "ACP-1-02"]]);
    expect(job.findings.filter((f) => f.panel === "ACP-1-02")).toEqual([]);
  });

  it("puts the RS-485 run on the Cable Schedule and buys it", async () => {
    const rowsOf = (table: any) => (table.groups ?? [{ rows: table.rows }]).flatMap((g: any) => g.rows ?? []).map((r: any) => r.cells ?? r);
    const cable = rowsOf(await ok("schedule", "show", JOB, "cable"));
    const bus = cable.find((r: any) => Object.values(r).some((v) => /RS-485: ACP-1-01 to ACP-1-02/.test(String(v))));
    expect(bus).toBeTruthy();
    expect(Object.values(bus)).toContain("G1");
    const bom = rowsOf(await ok("schedule", "show", JOB, "bom"));
    const g1 = bom.find((r: any) => Object.values(r)[0] === "G1" || r.Code === "G1" || r["Cable"] === "G1");
    expect(g1).toBeTruthy();
    expect(JSON.stringify(g1)).toMatch(/Access Control/);
  });

  it("buys the second enclosure, and none makes it a full panel again", async () => {
    const bom = await ok("schedule", "show", JOB, "bom");
    const box = (bom.groups ?? [{ rows: bom.rows }]).flatMap((g: any) => g.rows ?? []).find((r: any) => r.cells?.["Part Number"] === "Trove2M2");
    expect(box?.cells?.Qty).toBe("2");
    await ok("panel", "set", JOB, "ACP-1-02", "--controller", "none");
    const two = panelJob(docOf()).builds.find((b) => b.panel.tag === "ACP-1-02")!;
    expect(two.controller).toBeUndefined();
    expect(buildRiserModel(docOf() as never).backbones.some((b) => b.rs485)).toBe(false);
  });
});
