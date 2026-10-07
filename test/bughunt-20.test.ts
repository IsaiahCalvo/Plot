// Bughunt 20: bughunt 19's left list, then a data center suite (docs/ui/build-v4/BUGHUNT-20.md).
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { DOOR_VERKADA_MANTRAP } from "../src/document/typical-gen/presets/door-verkada-mantrap.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import { powerBudget } from "../src/document/panel-layout/budget.ts";
import type { PanelHost } from "../src/document/panel-layout/doors.ts";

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
type Rows = { rows: { cells: Record<string, string> }[] };
const cells = async (job: string, table: string) => {
  const shown = (await ok("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};
const findings = (job: string) => panelJob(docOf(job) as unknown as PanelHost).findings;

/** A job with an AC42 in the MDF (and a second one when asked) and doors on floor 1. */
async function job(name: string, panels: number, doors: [string, string, number, string?][]): Promise<void> {
  await ok("job", "new", name, "--name", `${name} Test`);
  await ok("closet", "add", name, "--floor", "1", "--room", "105");
  for (let i = 1; i <= panels; i++) {
    await ok("device", "add", name, "--block", "ACP", "--sheet", "B01", "--at", `${4 + i * 6},15.6`, "--location", "MDF");
    await ok("panel", "set", name, `ACP-1-0${i}`, "--model", "AC42");
  }
  for (const [door, typical, x, panel] of doors) {
    await ok("device", "add", name, "--block", "CR", "--sheet", "B01", "--at", `${x},10`, "--door", door, "--typical", typical, ...(panel ? ["--panel", panel] : []));
  }
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh20-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 20: left from bughunt 19", { timeout: 240000 }, () => {
  it("powers an A10 door's motion sensor from its lock supply's AUX, so four man-trap doors fit an AC42 (Left 1)", async () => {
    const l2 = DOOR_VERKADA_MANTRAP.cables.find((c) => c.id === "L2")!;
    expect(l2.conductors.filter((k) => k.spare).map((k) => k.color)).toEqual(["Red", "Black"]);
    const e2 = DOOR_VERKADA_MANTRAP.cables.find((c) => c.id === "E2")!;
    expect([e2.home, e2.homeTerminals?.Red]).toEqual(["To Lock Power Supply", "AUX +"]);
    expect(checkCircuit(DOOR_VERKADA_MANTRAP).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    expect(generateTypical(DOOR_VERKADA_MANTRAP).report.conflicts ?? []).toEqual([]);
    await job("Four", 1, [["101A", "A10", 5], ["101B", "A10", 6], ["102A", "A10", 7], ["102B", "A10", 8]]);
    const panel = await ok("panel", "show", "Four", "ACP-1-01");
    expect(panel.findings).toEqual([]);
    expect(panel.budget.map((row: { supply: string }) => row.supply)).not.toContain("AC42 (Position A) 12 V AUX");
    // The lock supply carries the four strikes and the four sensors (65 mA each).
    const lps = powerBudget(panelJob(docOf("Four") as unknown as PanelHost).builds[0]!).find((row) => row.supply.startsWith("LPS1"))!;
    expect(lps.loads.filter((l) => l.kind === "rex").map((l) => l.mA)).toEqual([65, 65, 65, 65]);
  });

  it("still warns when four A6 doors overload the AC42's 12 V AUX, once", async () => {
    await job("FourA6", 1, [["101", "A6", 5], ["102", "A6", 6], ["103", "A6", 7], ["104", "A6", 8]]);
    const over = findings("FourA6").filter((f) => f.kind === "overload");
    expect(over).toHaveLength(1);
    expect(over[0]!.text).toContain("260 mA in all");
  });

  it("catches an AUX overload the wire trace misses: a sensor with no published draw", () => {
    const doc = docOf("FourA6");
    const build = panelJob(doc as unknown as PanelHost).builds[0]!;
    const blind = { ...build, landings: build.landings.map((l) => ({ ...l, door: { ...l.door, wiring: { ...l.door.wiring!, parts: l.door.wiring!.parts.map((p) => (p.kind === "rex" ? { ...p, drawMa: undefined } : p)) } } })) };
    const over = checkPanel(blind).filter((f) => f.kind === "overload");
    expect(over).toHaveLength(1);
    expect(over[0]!.text).toMatch(/^Overload: ACP-1-01 AC42 \(Position A\)'s 12V AUX output feeds 4 devices/);
  });

  it("lists the interlock contact on I01's Device List (Left 2)", async () => {
    const rows = await cells("Four", "access");
    expect(rows.find((r) => r["Point Name"] === "101A")!["Device List"]).toBe("CR(T1),DC(T1),DC2(T1),REX(T1),LU(T1)");
  });

  it("moves a man-trap pair to a panel with two free ports (Left 3)", async () => {
    await job("Split", 2, [["101", "A6", 5, "ACP-1-01"], ["102", "A6", 5, "ACP-1-01"], ["103", "A6", 5, "ACP-1-01"], ["110A", "A10", 9], ["110B", "A10", 9.5]]);
    const rows = await cells("Split", "access");
    const a = rows.find((r) => r["Point Name"] === "110A")!;
    expect(a.Notes).toBe("Man trap with door 110B: one opens only while the other is shut.");
    const show = await ok("panel", "show", "Split", "ACP-1-02");
    expect(show.landings.map((l: { door: string }) => l.door)).toEqual(["110A", "110B"]);
    expect(findings("Split").map((f) => f.text).join("\n")).not.toContain("Man trap split");
  });

  it("warns with Show me when no panel has room for the pair", async () => {
    await job("Full", 1, [["101", "A6", 5, "ACP-1-01"], ["102", "A6", 5, "ACP-1-01"], ["103", "A6", 5, "ACP-1-01"], ["110A", "A10", 9], ["110B", "A10", 9.5]]);
    const split = findings("Full").find((f) => f.text.startsWith("Man trap split"))!;
    expect(split.text).toBe("Man trap split: doors 110A and 110B must share a panel, and no panel has two free ports. Free a port on ACP-1-01, or add a controller.");
    expect(split.deviceId).toBe(docOf("Full").devices.find((d) => d.name === "CR-1-04")!.id);
  });
});
