// Layers piece 2: data outlets, solar, radios and sensors get their own Layers; an old job's move on open; the
// Page card counts only what shows.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { pageSources } from "../src/document/page-sources.ts";
import { layerIdForCategory, withCategoryLayers, LAYER_DATA, LAYER_EXISTING, LAYER_RADIOS, LAYER_SENSORS, LAYER_SHAPES, LAYER_SOLAR, LAYER_WAPS } from "../src/document/layers.ts";

describe("Layers for every Device Category", () => {
  it("puts data outlets, solar, radios and sensors on their own Layers", () => {
    expect(layerIdForCategory("data")).toBe(LAYER_DATA);
    expect(layerIdForCategory("solar")).toBe(LAYER_SOLAR);
    expect(layerIdForCategory("radios")).toBe(LAYER_RADIOS);
    expect(layerIdForCategory("sensors")).toBe(LAYER_SENSORS);
  });

  it("moves an old job's Device off Annotations, and leaves one he moved by hand", () => {
    const blocks = [{ id: "block-do", categoryId: "data" }, { id: "block-x", categoryId: null }];
    const devices = [
      { id: "a", blockId: "block-do", layerId: LAYER_SHAPES },
      { id: "b", blockId: "block-do", layerId: LAYER_WAPS },
      { id: "c", blockId: "block-x", layerId: LAYER_SHAPES },
    ];
    expect(withCategoryLayers(devices, blocks).map((d) => d.layerId)).toEqual([LAYER_DATA, LAYER_WAPS, LAYER_SHAPES]);
    const settled = [{ id: "a", blockId: "block-do", layerId: LAYER_DATA }];
    expect(withCategoryLayers(settled, blocks)).toBe(settled);
  });
});

let root = "";
const JOB = "L2";
const file = () => path.join(root, JOB, `${JOB}.plt`);
const docOf = (): PlotDocument => parsePlot(readFileSync(file(), "utf8"));
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

describe("on a job", { timeout: 120000 }, () => {
  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-hf-layers2-"));
    await ok("job", "new", JOB, "--name", JOB);
    await ok("device", "add", JOB, "--block", "Data outlet", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "8,5", "--at", "10,5");
    await ok("device", "status", JOB, "C-1-02", "existing");
  }, 120000);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("drops a new data outlet on Data outlets, and opens an old one there", () => {
    expect(docOf().devices.find((d) => d.blockId === "block-do")!.layerId).toBe(LAYER_DATA);
    const raw = JSON.parse(readFileSync(file(), "utf8"));
    const saved = JSON.stringify(raw).replaceAll(`"layerId":"${LAYER_DATA}"`, `"layerId":"${LAYER_SHAPES}"`);
    writeFileSync(file(), saved);
    expect(readFileSync(file(), "utf8")).toContain(LAYER_SHAPES);
    expect(docOf().devices.find((d) => d.blockId === "block-do")!.layerId).toBe(LAYER_DATA);
  });

  it("says how many Blocks on the Page are hidden", async () => {
    const doc = docOf();
    const sheet = allSheets(doc).find((s) => s.id === (doc.devices[0]!.placement as { sheetId: string }).sheetId)!;
    const words = () => pageSources(docOf(), allSheets(docOf()).find((s) => s.id === sheet.id)!).from.find((row) => row.label === "Blocks")!.words;
    expect(words()).toBe("3 on this Page");
    await ok("act", JOB, "--action", JSON.stringify({ type: "setSheetLayerHidden", sheetId: sheet.id, layerId: LAYER_EXISTING, hidden: true }));
    expect(words()).toBe("3 on this Page, 1 hidden");
  });
});
