import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { preparePlotForSave } from "../src/document/files.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { closetsOf, equipmentOf, runsOf } from "../src/document/links/types.ts";
import { landAllPlan } from "../src/document/land-all.ts";
import { applyLinkAction } from "../src/document/links/actions.ts";
import { stackItem, stackSlots, surgeInLine } from "../src/document/riser/riser-bands.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import type { WallFieldHost } from "../src/document/wall-fields/closets.ts";
import { enclosurePrims } from "../src/document/wall-fields/draw-enclosure.ts";
import { whereWords } from "../src/document/set-schedules/bom.ts";
import { allSheets } from "../src/document/sheet.ts";
import { pathwayScene } from "../src/document/pathway-scene.ts";
import { pt11Of } from "../src/document/paper-tokens.ts";
import { shapePrintPaths } from "../src/document/print-shape-geometry.ts";

/** UI audit 18: round 17's Left list (docs/ui/audit-ui/ROUND-18.md). */

let root = "";
const JOB = "School";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const job = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-audit-18-"));
  const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  mkdirSync(path.join(root, JOB), { recursive: true });
  writeFileSync(path.join(root, JOB, `${JOB}.plt`), JSON.stringify(preparePlotForSave(doc)));
  await ok("closet", "add", JOB, "--floor", "1", "--name", "ENC-1", "--room", "Pole P1", "--building", "Parking Lot", "--kind", "pole");
  await ok("device", "set", JOB, "C-1-21", "C-1-22", "--closet", "ENC-1, Parking Lot");
}, 240000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("UI audit 18: round 17's Left list", { timeout: 120000 }, () => {
  it("warns at Issue when a drawn home run ends at another closet than the cable lands in", () => {
    const doc = job();
    const run = cableRunsOf(doc as never).find((item) => item.device === "C-1-22")!;
    expect(run.pathway).toMatch(/\(not counted\)$/);
    const words = issueWarnings(doc).find((line) => line.includes("C-01-22"));
    expect(words).toBe("Cable C-01-22 on B02 rides a home run to MDF, but it lands in ENC-1 (Pole P1), and no plan shows both closets. The Cable Schedule counts only the home run's feet. Draw its home run to ENC-1, or send it to MDF.");
  });

  it("gives no such warning on the sample as it ships", () => {
    const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    expect(issueWarnings(doc).join("\n")).not.toMatch(/rides a home run to/);
  });

  it("draws a pole box's surge protector in line before the switch", () => {
    const pole = ["SW (NetWay)", "Surge (DTK-MRJPOE)"].map(stackItem);
    expect(surgeInLine(pole)).toEqual([1, 0]);
    const [sw, surge] = stackSlots(pole);
    expect(surge).toEqual({ dx: 0, dy: 0 });
    expect(sw!.dx).toBeGreaterThan(pole[1]!.w);
    expect(sw!.dy + pole[0]!.h / 2).toBeCloseTo(surge!.dy + pole[1]!.h / 2);
    const room = ["PP (C6)", "SW (By Others)"].map(stackItem);
    expect(surgeInLine(room)).toBeNull();
    expect(stackSlots(room).map((slot) => slot.dx)).toEqual([0, 0]);
  });

  it("draws the pole's PoE ports on Section G, each camera's surge patched up to its port", () => {
    const gear = wallFieldPlan(job() as unknown as WallFieldHost).gear.find((item) => item.closet.enclosure === "pole")!;
    const prims = enclosurePrims(gear, () => undefined);
    const ports = prims.filter((prim) => prim.t === "rect" && prim.tag === "port");
    expect(ports).toHaveLength(4);
    const words = prims.flatMap((prim) => (prim.t === "text" ? [prim.s] : []));
    expect(words).toEqual(expect.arrayContaining(["PoE 1", "C-1-21", "PoE 2", "C-1-22", "PoE 4"]));
    const patches = prims.filter((prim) => prim.t === "poly" && prim.tag === "patch");
    expect(patches).toHaveLength(2);
    // Each patch runs straight up from its surge protector to its port.
    for (const patch of patches) if (patch.t === "poly") expect(patch.pts[0]![0]).toBeCloseTo(patch.pts.at(-1)![0]);
  });

  it("names a closet once in a Head End row's Where", () => {
    expect(whereWords(["SP-1 in ENC-1 (Pole P1)", "SP-2 in ENC-1 (Pole P1)"])).toBe("SP-1, SP-2 in ENC-1 (Pole P1)");
    expect(whereWords(["SW-1 in MDF", "SW-2 in IDF 1"])).toBe("SW-1 in MDF; SW-2 in IDF 1");
    expect(whereWords(["ACP-1-01", "ACP-1-02"])).toBe("ACP-1-01, ACP-1-02");
  });

  it("prints a home run's TO MDF at the plan note size, and a callout's head at the default arrow size", () => {
    const doc = job();
    const b02 = allSheets(doc).find((sheet) => sheet.id === "B2")!;
    const labels = pathwayScene(b02, doc.devices).flatMap((drawing) => drawing.labels);
    const to = labels.find((label) => label.text === "TO MDF")!;
    expect(pt11Of(to.sizePt)).toBeCloseTo(6.29);
    const callout = b02.shapes.find((shape) => shape.geom.kind === "callout")!;
    const [, head] = shapePrintPaths(callout);
    const xs = [head!.start, ...head!.segments.map((segment) => segment.to)].map((point) => point.xIn);
    // A solid head as wide as the default arrow (0.18 in on the canvas), not three times it.
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(0.2);
  });

  it("makes a Switch Device placed in a pole its four-port NetWay at Land all", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "ENC-2", "--room", "Pole P2", "--building", "Parking Lot", "--kind", "pole");
    await ok("device", "add", JOB, "--block", "Switch", "--sheet", "B02", "--at", "24,8", "--closet", "ENC-2, Parking Lot");
    for (const at of ["25,6", "26,6", "27,6", "28,6", "29,6"]) await ok("device", "add", JOB, "--block", "CD63", "--sheet", "B02", "--at", at, "--typical", "N12", "--closet", "ENC-2, Parking Lot");
    // Take the pole's switches off and leave its cables waiting, as a job built before the pole was a pole would be.
    let doc = job();
    const closet = closetsOf(doc).find((item) => item.name === "ENC-2")!;
    const gone = new Set(equipmentOf(doc).filter((item) => item.closetId === closet.id).map((item) => item.id));
    doc = { ...doc, equipment: equipmentOf(doc).filter((item) => !gone.has(item.id)), cableRuns: runsOf(doc).map((run) => (run.b.kind === "port" && gone.has(run.b.equipmentId) ? { ...run, b: { kind: "open" as const } } : run)) } as PlotDocument;
    const plan = landAllPlan(doc as never, closet)!;
    expect(plan.count).toBe(5);
    doc = { ...doc, ...applyLinkAction(doc as never, plan.action) } as PlotDocument;
    const device = doc.devices.find((item) => item.homeClosetId === closet.id && item.name.startsWith("SW-"))!;
    const switches = equipmentOf(doc).filter((item) => item.closetId === closet.id).map((item) => [item.name, item.portCount, item.model, item.deviceId === device.id]);
    expect(switches).toEqual([[device.name, 4, "NetWaySP4BTWPX", true], [`${device.name}-2`, 4, "NetWaySP4BTWPX", false]]);
  });
});
