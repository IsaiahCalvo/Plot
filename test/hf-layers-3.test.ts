// Layers piece 3: Device tags on a display-only Tags Layer. Off, the symbols print and their names do not.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { defaultLayers, isDisplayOnlyLayer, isLayerHidden, LAYER_TAGS } from "../src/document/layers.ts";

let root = "";
const JOB = "L3";
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
/** The tags the printed B01 shows, read back off the PDF. */
async function printedTags(name: string): Promise<string[]> {
  await ok("sheet", "print", JOB, "B01", "--draft", "--out", name);
  const found = await ok("plan", "text", path.join(root, JOB, name), "--find", "^C-1-0");
  return JSON.stringify(found).match(/C-1-0\d/g) ?? [];
}

describe("the Tags Layer", { timeout: 180000 }, () => {
  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-hf-layers3-"));
    await ok("job", "new", JOB, "--name", JOB);
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--at", "9,5");
  }, 120000);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("is built in, display only and shown", () => {
    expect(defaultLayers().find((l) => l.id === LAYER_TAGS)?.name).toBe("Tags");
    expect(isDisplayOnlyLayer(LAYER_TAGS)).toBe(true);
    expect(isLayerHidden([], LAYER_TAGS)).toBe(false);
  });

  it("prints the tags while it shows, and none once hidden on the Sheet", async () => {
    expect(new Set(await printedTags("on.pdf"))).toEqual(new Set(["C-1-01", "C-1-02"]));
    const sheetId = (docOf().devices[0]!.placement as { sheetId: string }).sheetId;
    await ok("act", JOB, "--action", JSON.stringify({ type: "setSheetLayerHidden", sheetId, layerId: LAYER_TAGS, hidden: true }));
    expect(await printedTags("off.pdf")).toEqual([]);
    // The cameras are still there and still print their symbols: only the names went.
    expect(docOf().devices).toHaveLength(2);
  });
});
