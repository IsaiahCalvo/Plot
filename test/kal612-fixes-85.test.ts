import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { budgetTable } from "../src/document/panel-layout/draw-tables.ts";
import { northDegOf } from "../src/document/plan-furniture.ts";

/**
 * Blind test set 5 job 02 round 7, South River ES wireless locks (KAL-612 fixes 85):
 * /mnt/project-files/blind-test-5/02-south-river-school-locks/plot-result-7/gaps.md. Hubs split over controllers by
 * where they hang, and a regroup offered before a new closet (EDC's design p.1 and p.2 closet boxes group each AC12's
 * hubs by place: "AC12 (3) GWE-14 -> 1 -> 2"); H01 names each board's hub; each hub on a bus the route takes measures
 * along it; a plan that shows its own north arrow prints one.
 */

type Row = Record<string, string>;
let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f85-"));
  setNightlyForRun(true);
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const reply = (...a: string[]): Promise<any> => runCommand(root, a) as Promise<any>;
const run = async (...a: string[]): Promise<any> => {
  const r = await reply(...a);
  if (!r.ok) throw new Error(`${a.join(" ")}: ${r.error}`);
  return r.result;
};
const rowsOf = (table: { groups: { rows: { cells: Row }[] }[] }): Row[] => table.groups.flatMap((g) => g.rows).map((row) => row.cells);
const cable = async (job: string) => rowsOf(await run("schedule", "show", job, "cable"));

/** A plan at 1" = 40'-0" with closet IDF at (cx, 5), M18 hubs, and the AC12s typed beside it. */
async function closetJob(job: string, cx: number, panels: number): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("sheet", "scale", job, "B01", "--scale", '1" = 40\'-0"');
  await run("block", "typical", job, "GW", "--typical", "M18");
  await run("closet", "add", job, "--floor", "1", "--name", "IDF");
  await run("closet", "spot", job, "IDF", "--sheet", "B01", "--at", `${cx},5`);
  for (let i = 0; i < panels; i += 1) await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", `${cx + 0.2},${5 + 0.4 * i}`, "--model", "AC12", "--location", "IDF");
}
/** Hubs added in this order take tags GW-1-01, GW-1-02 ...: west and east of the closet in turn. */
const hubsAt = async (job: string, xs: readonly number[]) => {
  for (const x of xs) await run("device", "add", job, "--block", "GW", "--sheet", "B01", "--at", `${x},5`, "--location", `Corridor by Rm ${x}`);
};
const WEST_EAST = [4, 27, 5, 28, 6, 29, 7, 30];
const WEST = ["GW-1-01", "GW-1-03", "GW-1-05", "GW-1-07"];
const EAST = ["GW-1-02", "GW-1-04", "GW-1-06", "GW-1-08"];

describe("panel list splits too many hubs by where they hang, not by tag (item 1)", () => {
  it("keeps one side's hubs and puts the other side's on a second controller", async () => {
    await closetJob("P", 17, 1);
    await hubsAt("P", WEST_EAST);
    const { findings } = await run("panel", "list", "P");
    const text = (findings as string[]).find((one) => /^Too many gateways: 8 /.test(one))!;
    expect(text).toMatch(/Split them by where they hang/);
    const kept = /Keep (.+?) on ACP-1-01; put (.+?) on a second controller\./.exec(text)!;
    const names = (words: string) => words.split(/, | and /).sort();
    expect([names(kept[1]!), names(kept[2]!)].sort()).toEqual([[...EAST].sort(), [...WEST].sort()].sort());
  }, 120_000);
});

describe("job check offers a regroup by place before a new closet (item 1)", () => {
  beforeAll(async () => {
    await closetJob("R", 17, 2);
    await hubsAt("R", WEST_EAST);
    await run("panel", "assign", "R", "GW-1-01", "GW-1-02", "GW-1-03", "GW-1-04", "--panel", "ACP-1-01");
    await run("panel", "assign", "R", "GW-1-05", "GW-1-06", "GW-1-07", "GW-1-08", "--panel", "ACP-1-02");
    await run("pathway", "add", "R", "--sheet", "B01", "--kind", "jHooks", "--points", "3,5.2 31,5.2");
  }, 180_000);

  it("names each controller's hubs by side, with the commands, ahead of any closet line", async () => {
    const hint: string = (await run("job", "check", "R")).checks.gatewayCloset?.hint ?? "";
    expect(hint).toMatch(/^Regroup the hubs in IDF by where they hang along the drawn route, and every chain stays under 500 ft/);
    expect(hint).not.toMatch(/closet add/);
    const takes = [...hint.matchAll(/(ACP-1-0\d) takes ([^;.]+)/g)].map((m) => [m[1], m[2]!.split(/, | and /).sort()]);
    expect(takes.map((one) => one[1])).toEqual(expect.arrayContaining([[...WEST].sort(), [...EAST].sort()]));
    const commands = [...hint.matchAll(/plot panel assign "R" ([^,]+?) --panel (ACP-1-0\d)/g)];
    expect(commands.length).toBe(2);
    for (const one of commands) await run("panel", "assign", "R", ...one[1]!.split(" "), "--panel", one[2]!);
    expect((await run("job", "check", "R")).checks.gatewayCloset?.hint).toBeUndefined();
  }, 240_000);
});

describe("H01 names the hub each board powers on a page for several panels (item 2)", () => {
  it("prints the hub's tag beside 1 hub", async () => {
    const builds = panelJob(openJob(root, "R").document as never).builds;
    const rows = budgetTable(builds[0]!, builds).rows.filter((row) => /\(Position A\)/.test(row[0]!));
    expect(rows.length).toBe(2);
    for (const row of rows) expect(row[2]).toMatch(/^1 hub \(GW-1-0\d\)$/);
    const firsts = builds.map((build) => build.landings.find((l) => l.pimBus === 1)!.door.name).sort();
    expect(rows.map((row) => /\((GW-1-0\d)\)/.exec(row[2]!)![1]).sort()).toEqual(firsts);
  }, 120_000);
});

describe("each hub on a bus the route takes measures along it (item 4)", () => {
  it("a first hub reads along the drawn route though its AC12 hangs off the route's end", async () => {
    await closetJob("H", 2, 1);
    await hubsAt("H", [8, 13, 18]);
    // The route stops 1.3 in short of the AC12, as South River's MDF route stopped 0.9 in short of ACP-2-04.
    await run("pathway", "add", "H", "--sheet", "B01", "--kind", "jHooks", "--points", "20,5.2 3.5,5.2");
    const rows = await cable("H");
    const first = rows.filter((row) => row.From === "GW-1-01");
    expect(first.length).toBeGreaterThan(0);
    for (const row of first) expect(row.Pathway).toBe("Estimate: along the drawn route to the closet");
    for (const row of rows.filter((one) => /^GW-1-0[23]$/.test(one.From ?? ""))) expect(row.Pathway).not.toMatch(/no route drawn/);
  }, 120_000);
});

describe("a plan that shows its own north arrow prints one (item 5)", () => {
  it("--on-plan hides Plot's arrow, is kept, and --deg ends it; --deg hints at it on a plan", async () => {
    await run("job", "new", "N", "--name", "N");
    await run("sheet", "plan", "N", "B01", "--file", path.resolve("test/fixtures/titled-plan.jpg"), "--fit");
    await run("sheet", "scale", "N", "B01", "--from", "2,2", "--to", "12,2", "--length", "400'");
    const turned = await run("sheet", "north", "N", "B01", "--deg", "30");
    expect(turned.hint).toMatch(/If the plan already shows its own north arrow, run plot sheet north "N" B01 --on-plan/);
    await run("sheet", "north", "N", "B01", "--on-plan");
    const sheet = () => openJob(root, "N").document.sections.find((s) => s.letter === "B")!.sheets[0]!;
    expect(sheet().north).toMatchObject({ hidden: true, onPlan: true });
    expect(northDegOf(sheet())).toBeNull();
    const plans = (await run("job", "check", "N")).checks.plans;
    expect(JSON.stringify(plans)).not.toMatch(/north arrow/);
    expect((await run("sheet", "north", "N", "B01", "--deg", "30")).hint).toBeDefined();
    expect(sheet().north).toEqual({ deg: 30 });
  }, 180_000);
});
