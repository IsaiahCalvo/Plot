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
import { cablesInSet } from "../src/document/front-data.ts";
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
    expect(rows.find((r) => r["Point Name"] === "101A")!["Block List"]).toBe("CR(T1),DC(T1),DC2(T1),REX(T1),LU(T1)");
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

describe("bughunt 20: a colocation suite", { timeout: 300000 }, () => {
  const JOB = "Colo";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", "Colo Suite");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Level P1 Plan", "--floor", "P1");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF A", "--room", "110");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF B", "--room", "150");
    await ok("closet", "spot", JOB, "MDF A", "--sheet", "B01", "--at", "3,14");
    await ok("closet", "spot", JOB, "MDF B", "--sheet", "B01", "--at", "20,14");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "3,13", "--location", "MDF A");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,13", "--location", "MDF B");
    await ok("panel", "set", JOB, "ACP-1-02", "--model", "AC42");
    for (const [door, x] of [["120", 14], ["150", 15], ["C1", 16], ["C2", 17]] as const) {
      await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${x},10`, "--door", door, "--panel", "ACP-1-02");
    }
    await ok("device", "add", JOB, "--block", "Verkada CD53", "--sheet", "B01", "--at", "8,6", "--location", "Cold Aisle 1");
    await ok("closet", "land-all", JOB);
    await ok("device", "set", JOB, "ACP-1-02", "--closet", "MDF B");
    // Bughunt 22: ACP-1-02 sits by the MDF B tag, so it already homes and lands there; this Land all may find nothing left.
    await runCommand(root, ["closet", "land-all", JOB]);
    await ok("riser", "backbone", "edit", JOB, "--from", "MDF B", "--cables", "N1, (2)A1");
    await ok("riser", "backbone", "add", JOB, "--from", "MDF B", "--to", "MDF A", "--cables", "N1, (2)A1");
  }, 300000);

  it("tells you to make a full AC42 an AC43, not to use a reader port it has none of", () => {
    const over = findings(JOB).find((f) => f.kind === "overload")!;
    expect(over.text).toContain("Set the panel's Model to AC43: each motion sensor then takes 12 V from its own reader port.");
    expect(over.text).not.toContain("unused reader port");
  });

  it("re-lands a panel sent to another closet on that closet's switch", async () => {
    const issued = await ok("job", "issue", JOB);
    expect(issued.warnings.join("\n")).not.toContain("Wrong closet");
    const rows = await cells(JOB, "patching");
    expect(rows.find((r) => r.Tag === "ACP-1-02")!.Switch).toBe("SW-MDF B");
  });

  it("blames the missing scale, not the closet tags, for blank cable lengths", async () => {
    const issued = await ok("job", "issue", JOB);
    const words = issued.warnings.find((w: string) => w.includes("print no length"))!;
    expect(words).toContain("B01 has no Drawing Scale, so Plot can't measure them. Place a floor plan on B01 and set its scale.");
    expect(words).not.toContain("no tag for");
  });

  it("buys the backbones' cables and lists their codes on the Legend", async () => {
    const bom = await cells(JOB, "bom");
    const n1 = bom.find((r) => r.Item === "N1")!;
    expect([n1.Qty, n1.Where]).toEqual(["2", "2 runs (2 on backbones)"]);
    // The two landed panels' own network drops count too, as they did before they were landed (Nov 9 walk).
    expect(bom.find((r) => r.Item === "A1")!.Where).toBe("7 runs (4 on backbones)");
    expect(cablesInSet(docOf(JOB)).map((type) => type.code)).toContain("N1");
  });

  it("warns when a man-trap door has no partner on its panel, and when a Model is unknown", async () => {
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,2", "--door", "100A", "--typical", "A10");
    // panel set refuses an unknown Model (KAL-624); one typed in the schedule still warns.
    await ok("device", "set", JOB, "ACP-1-01", "--model", "AC99");
    const words = findings(JOB);
    const alone = words.find((f) => f.text.startsWith("Man trap alone"))!;
    expect(alone.text).toBe("Man trap alone: door 100A is the only man-trap door (Type A10) on ACP-1-01, so no door interlocks it. Land the other vestibule door on ACP-1-01 too, or give 100A another Type.");
    expect(alone.deviceId).toBeTruthy();
    expect(words.find((f) => f.text.startsWith("Model unknown"))!.text).toBe("Model unknown: Plot doesn't know AC99, so it draws a Verkada AC12 instead. Fix ACP-1-01's Model, or clear it to let Plot pick.");
  });
});
