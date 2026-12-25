// Layers piece 5: revision clouds, Wipeouts and pictures split off Annotations, each on its own Layer.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { parseShape } from "../src/document/shapes.ts";
import { defaultLayers, shapeLayerFor, LAYER_CLOUDS, LAYER_PICTURES, LAYER_SHAPES, LAYER_WIPEOUTS } from "../src/document/layers.ts";

const PNG = path.resolve("scripts/demo/demo-aerial.png");

describe("Clouds, Wipeouts and Pictures", () => {
  it("are built-in Layers", () => {
    const names = defaultLayers().map((l) => l.name);
    expect(names).toEqual(expect.arrayContaining(["Clouds", "Wipeouts", "Pictures"]));
  });

  it("pick a Shape's Layer by its kind", () => {
    const at = { xIn: 1, yIn: 1 };
    expect(shapeLayerFor({ geom: { kind: "cloud" } })).toBe(LAYER_CLOUDS);
    expect(shapeLayerFor({ geom: { kind: "image" } })).toBe(LAYER_PICTURES);
    expect(shapeLayerFor({ geom: { kind: "rectangle" }, wipeout: true })).toBe(LAYER_WIPEOUTS);
    expect(shapeLayerFor({ geom: { kind: "line" } })).toBe(LAYER_SHAPES);
    // An older job's cloud on Annotations opens on Clouds; one on his own Layer stays.
    const cloud = { id: "k", layerId: LAYER_SHAPES, stroke: {}, geom: { kind: "cloud", a: at, b: { xIn: 3, yIn: 3 } } };
    expect(parseShape(cloud).layerId).toBe(LAYER_CLOUDS);
    expect(parseShape({ ...cloud, layerId: "layer-mine" }).layerId).toBe("layer-mine");
  });
});

let root = "";
const JOB = "L5";
const file = () => path.join(root, JOB, `${JOB}.plt`);
const docOf = (): PlotDocument => parsePlot(readFileSync(file(), "utf8"));
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const shapesOnB01 = () => allSheets(docOf()).find((s) => s.shapes.length > 0)!.shapes;

describe("on a job", { timeout: 120000 }, () => {
  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-hf-layers5-"));
    await ok("job", "new", JOB, "--name", JOB);
    await ok("shape", "wipeout", JOB, "B01", "--box", "1,1,2,2");
  }, 120000);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("makes a Wipeout on Wipeouts", () => {
    expect(shapesOnB01().map((s) => s.layerId)).toEqual([LAYER_WIPEOUTS]);
  });

  it("places a picture on Pictures", async () => {
    await ok("shape", "picture", JOB, "B01", "--file", PNG, "--box", "5,5,2");
    expect(shapesOnB01().some((s) => s.geom.kind === "image" && s.layerId === LAYER_PICTURES)).toBe(true);
  });

  it("opens an older job's Wipeout on Wipeouts", () => {
    writeFileSync(file(), readFileSync(file(), "utf8").replaceAll(`"layerId":"${LAYER_WIPEOUTS}"`, `"layerId":"${LAYER_SHAPES}"`));
    expect(shapesOnB01().find((s) => s.wipeout)!.layerId).toBe(LAYER_WIPEOUTS);
  });
});
