import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { parsePlot } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { AT_THE_RADIO, cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { deviceHomeFeet } from "../src/document/set-schedules/route-estimate.ts";
import { turnstileBank } from "../src/document/set-schedules/turnstile-runs.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * Tester report #649 (Grok, Dec 1): the job's cable settings (closet slack, Device slack, ceiling height) reached only
 * home runs to a closet. A chained gateway's leg, a far radio's run to its PoE adapter and a turnstile's cable to the
 * desk kept Plot's old 10 ft of slack. Now every run Plot measures takes them.
 */

type Spot = readonly [number, number];
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

/** An ACP and two Schlage PIM400-485 gateways (M4) chained on its bus, 8 in apart at 1" = 40'. */
function gatewayJob(): PlotDocument {
  const lib = builtinTypicalsLibrary();
  let doc = newProjectDocument({ name: "Wireless" });
  const sheet = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  const drop = (block: string, [x, y]: Spot, code?: string) => {
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: sheet, blockId: block, xIn: x, yIn: y } });
    if (!code) return;
    const id = doc.devices.at(-1)!.id;
    const typicalId = `job-${code}`;
    if (!doc.typicals.some((t) => t.id === typicalId)) doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: lib.typicals.find((t) => typicalCode(t) === code)!, cableTypes: lib.cableTypes, id: typicalId } });
    doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [id], value: { kind: "ref", typicalId } } });
  };
  drop("block-acp", [1, 1]);
  drop("block-gw", [3, 4], "M4");
  drop("block-cr", [2.4, 5], "C1");
  drop("block-gw", [11, 4], "M4");
  drop("block-cr", [10.4, 5], "C1");
  return applyAction({ document: doc, action: { type: "setDrawingScale", sheetId: sheet, label: '1" = 40\'-0"' } as never });
}

const legOf = (doc: PlotDocument) => cableRunsOf(doc as never).find((run) => run.device === "GW-1-02")!;
const withSettings = (doc: PlotDocument, cableAllowances: PlotDocument["cableAllowances"]): PlotDocument => ({ ...doc, cableAllowances });

describe("a chained gateway's leg takes the job's settings", () => {
  const doc = gatewayJob();
  const before = legOf(doc);

  it("measures the leg with Plot's 10 ft of slack when nothing is set", () => {
    expect(before.pathway).toBe("Estimate: no route drawn, chained from GW-1-01");
    expect(before.feet).toBe(160);
  });

  it("grows by 15 ft with 25 ft of closet slack, shrinks by 10 ft with none", () => {
    expect(legOf(withSettings(doc, { closetSlackFt: 25 })).feet).toBe(175);
    expect(legOf(withSettings(doc, { closetSlackFt: 0 })).feet).toBe(150);
  });

  it("adds the drop from the ceiling to the gateway's Mount Height, in 5 ft steps", () => {
    const high = applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === "GW-1-02")!.id, field: "mountHeight" as never, value: "9 ft" } });
    expect(legOf(withSettings(high, { ceilingFt: 12 })).feet).toBe(165);
    expect(legOf(withSettings(high, { ceilingFt: 12, deviceSlackFt: 1 })).length).toBe("165 ft");
    expect(legOf(withSettings(high, { ceilingFt: 12, deviceSlackFt: 3 })).length).toBe("170 ft");
  });
});

describe("a run from one Device to another climbs to the higher of the ceiling and the two mounts", () => {
  const mounted = (cam: string, radio: string): PlotDocument => {
    let doc = gatewayJob();
    for (const [tag, value] of [["GW-1-01", radio], ["GW-1-02", cam]] as const) doc = applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: "mountHeight" as never, value } });
    return doc;
  };
  const feet = (doc: PlotDocument) => deviceHomeFeet(doc as never, doc.devices.find((d) => d.name === "GW-1-02")!, doc.devices.find((d) => d.name === "GW-1-01")!)!.feet;

  it("keeps the 10 ft climb from 18 ft to 28 ft under a 12 ft ceiling (Codex on PR 663)", () => {
    const doc = mounted("18 ft", "28 ft");
    expect(feet(withSettings(doc, { ceilingFt: 12 }))).toBe(feet(doc));
  });

  it("adds the drop at both ends of two Devices at 8 ft under a 10 ft ceiling", () => {
    const doc = mounted("8 ft", "8 ft");
    // 2 ft down at each end: 4 ft, one 5 ft step.
    expect(feet(withSettings(doc, { ceilingFt: 10 }))).toBe(feet(doc)! + 5);
  });
});

describe("a far radio and a turnstile's desk cable take the job's settings", { timeout: 300_000 }, () => {
  const JOB = "Site";
  let root = "";
  const ok = async (...argv: string[]): Promise<any> => {
    const reply = await runCommand(root, argv);
    if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
    return reply.result;
  };
  const doc = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
  const radio = () => cableRunsOf(doc() as never).find((run) => run.device === "PTP-1-02")!;
  const desk = () => {
    const plot = doc();
    return turnstileBank(plot as never, () => []).rows.filter((row) => /^TSC/.test(row.cells[0]!)).map((row) => row.cells[9]);
  };

  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-t649-"));
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--printed", `1" = 20'-0"`, "--scale", `1" = 60'-0"`);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "DVR-1");
    await ok("closet", "spot", JOB, "DVR-1", "--sheet", "B01", "--at", "3,3");
    await ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "4,3", "--at", "25,18");
    await ok("block", "add", JOB, "--name", "Turnstile", "--figure", "cardReader", "--category", "Doors", "--prefix", "TS", "--typical", "T1");
    await ok("block", "add", JOB, "--name", "Desk", "--figure", "deskStation", "--category", "Access Control", "--prefix", "DS");
    await ok("device", "add", JOB, "--block", "Turnstile", "--sheet", "B01", "--at", "10,10", "--at", "10.5,10", "--location", "Lobby");
    await ok("device", "add", JOB, "--block", "Desk", "--sheet", "B01", "--at", "12,10", "--location", "Lobby Desk");
  }, 300_000);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("moves both with the closet slack and back again", async () => {
    const far = radio();
    expect(far.pathway).toBe(AT_THE_RADIO);
    const lanes = desk();
    expect(lanes.length).toBe(2);
    const feet = (cell: string | undefined) => Number.parseInt(cell ?? "", 10);

    await ok("schedule", "allowances", JOB, "--closet-slack", "25");
    expect(radio().feet).toBe(far.feet! + 15);
    expect(desk().map(feet)).toEqual(lanes.map((cell) => feet(cell) + 15));

    await ok("schedule", "allowances", JOB, "--closet-slack", "default");
    expect(radio().feet).toBe(far.feet);
    expect(desk()).toEqual(lanes);
  });
});
