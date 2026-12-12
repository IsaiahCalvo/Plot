import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { cameraCounts } from "../src/document/camera-counts.ts";
import { planBoxes, removedTags } from "../src/document/plan-boxes.ts";
import { tagsOnPlan } from "../src/document/tag-bubble.ts";
import { isLayerHidden, LAYER_CAMERA_COUNTS, LAYER_REMOVED_TAGS } from "../src/document/layers.ts";

/**
 * KAL-685: EDC's Visio camera plans (Bellmawr, design pages 1, 2 and 4) carry a count of the page's cameras,
 * "Proposed Camera Hardware" with "(8) Existing Verkada Cams" above it, and a Removed box with the old tag of
 * each camera kept as existing (INT-14 on page 1; INT-4 and EXT-11 on page 4). That camera prints no tag.
 */

let root = "";
const JOB = "Boxes";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
const b01 = (doc: PlotDocument) => allSheets(doc).find((one) => drawingNumber(one.id) === "B01")!;
const device = (doc: PlotDocument, name: string) => doc.devices.find((one) => one.name === name)!;

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-plan-boxes-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B01", "--at", "6,6", "--at", "8,6", "--at", "10,6");
  await ok("device", "add", JOB, "--block", "CB53", "--sheet", "B01", "--at", "6,9", "--at", "8,9");
  await ok("device", "add", JOB, "--block", "CH53", "--sheet", "B01", "--at", "10,9");
  await ok("device", "add", JOB, "--block", "CF83", "--sheet", "B01", "--at", "12,9");
  await ok("device", "add", JOB, "--block", "CB62-TE", "--sheet", "B01", "--at", "14,9");
  await ok("device", "set", JOB, "C-1-01", "--tag", "INT-14");
  await ok("device", "set", JOB, "C-1-04", "--tag", "EXT-11");
  await ok("device", "status", JOB, "INT-14", "EXT-11", "existing");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a camera set to Existing gives up its tag to the Removed box", { timeout: 120000 }, () => {
  it("keeps the old tag on the Device and prints none beside it", () => {
    const doc = docOf();
    for (const name of ["INT-14", "EXT-11"]) {
      expect(device(doc, name).removedTag).toBe(name);
      expect(tagsOnPlan(doc, device(doc, name))).toBe(false);
    }
    expect(tagsOnPlan(doc, device(doc, "C-1-02"))).toBe(true);
  });

  it("lists the old tags on their page, yellow inside and pink outside, under a bold Removed", () => {
    const doc = docOf();
    expect(removedTags(doc, b01(doc))).toEqual([{ tag: "EXT-11", outdoor: true }, { tag: "INT-14", outdoor: false }]);
    expect(isLayerHidden(b01(doc).layerStates, LAYER_REMOVED_TAGS)).toBe(false);
    const removed = planBoxes(doc, b01(doc)).find((one) => one.layerId === LAYER_REMOVED_TAGS)!;
    const words = removed.items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toEqual(["Removed", "EXT-11", "INT-14"]);
    const fills = removed.items.flatMap((item) => (item.kind === "ring" && item.fill ? [item.fill.color] : []));
    expect(fills).toEqual(["#ff8a8a", "#ffff00"]);
  });

  it("gives the tag back when the camera is new again", async () => {
    await ok("device", "status", JOB, "INT-14", "new");
    const doc = docOf();
    expect(device(doc, "INT-14").removedTag).toBeUndefined();
    expect(tagsOnPlan(doc, device(doc, "INT-14"))).toBe(true);
    await ok("undo", JOB);
    expect(device(docOf(), "INT-14").removedTag).toBe("INT-14");
  });
});

describe("the camera count box", { timeout: 120000 }, () => {
  it("counts each kind as EDC's sets word it, inside first, existing above", () => {
    const doc = docOf();
    const counts = cameraCounts(doc, b01(doc))!;
    expect(counts.existing).toEqual({ label: "Existing Verkada Cams", count: 2 });
    expect(counts.proposed.map((row) => `(${row.count}) ${row.label}`)).toEqual([
      "(2) Internal 5MP",
      // Each new camera on a new cable is a Cat6 run; one on an existing Cable Type is not.
      "(2) Internal Cat6 Runs",
      "(1) External 5MP X 4 Multi",
      "(1) External 5MP",
      // CB62-TE: Verkada's 6 is the 4K sensor, TE the zoom.
      "(1) External 8MP/4K Zoom",
      "(1) External 12.5MP FE",
      "(4) External Cat6 Runs",
    ]);
  });

  it("counts no Cat6 run for a camera on cable the job reuses", async () => {
    const doc = docOf();
    const cable = device(doc, "C-1-02").cable;
    const typeId = cable?.kind === "list" ? cable.items[0]!.cableTypeId : "";
    const code = doc.cableTypes!.find((type) => type.id === typeId)!.code;
    await ok("cable", "edit", JOB, code, "--existing", "yes");
    const after = docOf();
    const rows = cameraCounts(after, b01(after))!.proposed.map((row) => row.label);
    expect(rows).toContain("Internal 5MP");
    expect(rows).not.toContain("Internal Cat6 Runs");
    await ok("undo", JOB);
  });

  it("stays off until its Layer shows, then sits on the right, clear of the Removed box", async () => {
    let doc = docOf();
    expect(isLayerHidden(b01(doc).layerStates, LAYER_CAMERA_COUNTS)).toBe(true);
    expect(planBoxes(doc, b01(doc)).map((one) => one.layerId)).toEqual([LAYER_REMOVED_TAGS]);
    await ok("sheet", "layer", JOB, "B01", "Camera counts", "--show");
    doc = docOf();
    const boxes = planBoxes(doc, b01(doc));
    const counts = boxes.find((one) => one.layerId === LAYER_CAMERA_COUNTS)!;
    const removed = boxes.find((one) => one.layerId === LAYER_REMOVED_TAGS)!;
    const words = counts.items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words.slice(0, 3)).toEqual(["(2) Existing Verkada Cams", "Proposed Camera Hardware", "(2) Internal 5MP"]);
    expect(counts.box.x).toBeGreaterThan(removed.box.x + removed.box.w);
  });

  it("prints both boxes in the plan's PDF", async () => {
    await ok("sheet", "print", JOB, "B01", "--draft", "--out", "b01.pdf");
    const pdf = readFileSync(path.join(root, JOB, "b01.pdf")).toString("latin1");
    expect(pdf).toContain("Camera counts");
    expect(pdf).toContain("Removed tags");
  });
});
