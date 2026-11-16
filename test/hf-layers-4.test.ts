// Layers piece 4: home runs on their own Layer, apart from conduit and tray on Pathways.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { pathwayScene } from "../src/document/pathway-scene.ts";
import { parsePathway, pathwayLayerFor } from "../src/document/pathways.ts";
import { LAYER_HOME_RUNS, LAYER_PATHWAYS } from "../src/document/layers.ts";

describe("the Home runs Layer", () => {
  it("takes home runs, and leaves conduit on Pathways", () => {
    expect(pathwayLayerFor("homeRun")).toBe(LAYER_HOME_RUNS);
    expect(pathwayLayerFor("conduit")).toBe(LAYER_PATHWAYS);
  });

  it("moves an older job's home run off Pathways, and keeps one on his own Layer", () => {
    const points = [{ xIn: 1, yIn: 1 }, { xIn: 4, yIn: 1 }];
    expect(parsePathway({ id: "a", kind: "homeRun", layerId: LAYER_PATHWAYS, points })!.layerId).toBe(LAYER_HOME_RUNS);
    expect(parsePathway({ id: "b", kind: "conduit", layerId: LAYER_PATHWAYS, points })!.layerId).toBe(LAYER_PATHWAYS);
    expect(parsePathway({ id: "c", kind: "homeRun", layerId: "layer-mine", points })!.layerId).toBe("layer-mine");
  });
});

let root = "";
const JOB = "L4";
const file = () => path.join(root, JOB, `${JOB}.plt`);
const docOf = (): PlotDocument => parsePlot(readFileSync(file(), "utf8"));
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function refused(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} should refuse`);
  return reply.error;
}
const b01 = () => allSheets(docOf()).find((s) => (s.pathways ?? []).length > 0)!;
const hide = (layerId: string, hidden: boolean) => ok("act", JOB, "--action", JSON.stringify({ type: "setSheetLayerHidden", sheetId: b01().id, layerId, hidden }));

describe("on a job", { timeout: 120000 }, () => {
  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-hf-layers4-"));
    await ok("job", "new", JOB, "--name", JOB);
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "2,2 8,2");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "conduit", "--points", "2,5 8,5");
  }, 120000);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("draws each route on its kind's Layer, and hides them apart", async () => {
    expect(b01().pathways!.map((p) => p.layerId)).toEqual([LAYER_HOME_RUNS, LAYER_PATHWAYS]);
    const ids = () => pathwayScene(b01(), docOf().devices).map((d) => d.id);
    expect(ids()).toHaveLength(2);
    await hide(LAYER_HOME_RUNS, true);
    expect(ids()).toEqual([b01().pathways![1]!.id]);
    await hide(LAYER_HOME_RUNS, false);
    await hide(LAYER_PATHWAYS, true);
    expect(ids()).toEqual([b01().pathways![0]!.id]);
    await hide(LAYER_PATHWAYS, false);
  });

  it("a conduit made a home run moves to Home runs", async () => {
    await ok("pathway", "edit", JOB, "B01/2", "--kind", "homeRun");
    expect(b01().pathways!.map((p) => p.layerId)).toEqual([LAYER_HOME_RUNS, LAYER_HOME_RUNS]);
  });

  it("refuses to draw a home run while Home runs is locked", async () => {
    await ok("act", JOB, "--action", JSON.stringify({ type: "setSheetLayerLocked", sheetId: b01().id, layerId: LAYER_HOME_RUNS, locked: true }));
    expect(await refused("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "2,7 8,7")).toMatch(/Home runs Layer is locked/);
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "tray", "--points", "2,8 8,8");
  });

  it("opens an older job's home runs on Home runs", () => {
    const saved = readFileSync(file(), "utf8").replaceAll(`"layerId":"${LAYER_HOME_RUNS}"`, `"layerId":"${LAYER_PATHWAYS}"`);
    writeFileSync(file(), saved);
    expect(b01().pathways!.filter((p) => p.kind === "homeRun").every((p) => p.layerId === LAYER_HOME_RUNS)).toBe(true);
  });
});
