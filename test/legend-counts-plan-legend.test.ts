// Round 3 look gaps 2 and 6 (Nov 9 audit): the Legend counts each symbol, existing work reads apart
// in gray, a new job draws Schneider's black Line set, and a plan can carry its own legend box.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { legendSymbolRows, sheetSymbolRows } from "../src/document/front-data.ts";
import { legendLines } from "../src/document/front-layout-legend.ts";
import { frontItems } from "../src/document/front-layout.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { planLegend } from "../src/document/plan-legend.ts";
import { isLayerHidden, LAYER_PLAN_LEGEND } from "../src/document/layers.ts";
import { figureOperators, screenedGray } from "../src/document/print-figures.ts";

let root = "";
const JOB = "Counts";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
const sheet = (doc: PlotDocument, number: string) => allSheets(doc).find((one) => drawingNumber(one.id) === number)!;

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-legend-counts-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor", "--floor", "2");
  await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,8", "--at", "12,8", "--at", "14,8", "--at", "16,8");
  await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "10,8");
  await ok("device", "status", JOB, "C-1-01", "C-1-02", "C-1-03", "existing");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("legend counts and the plan legend", { timeout: 120000 }, () => {
  it("starts a new job in the Line set, and the command switches it", async () => {
    expect(docOf().lineSymbols).toBe(true);
    expect(await ok("job", "symbols", JOB)).toEqual({ set: "line", ink: "color" });
    await ok("job", "symbols", JOB, "--set", "color");
    expect(docOf().lineSymbols).toBeUndefined();
    await ok("undo", JOB);
    expect(docOf().lineSymbols).toBe(true);
  });

  it("counts each symbol and sets existing Devices on their own row", () => {
    const doc = docOf();
    const rows = legendSymbolRows(doc).rows.filter((row) => /^camera/.test(row.figure));
    expect(rows.reduce((sum, row) => sum + row.placed, 0)).toBe(5);
    const lines = legendLines(rows);
    const existing = lines.filter((line) => line.status === "existing");
    expect(existing).toHaveLength(1);
    expect(existing[0]!.placed).toBe(3);
    expect(existing[0]!.name).toMatch(/, existing$/);
    expect(existing[0]!.look).toEqual({ screen: true });
    expect(lines.filter((line) => !line.status).reduce((sum, line) => sum + line.placed, 0)).toBe(2);
  });

  it("prints the counts on the Legend page under Qty", () => {
    const doc = docOf();
    const legend = allSheets(doc).find((one) => one.kind === "legend")!;
    const items = frontItems(doc, legend);
    const words = items.flatMap((item) => (item.kind === "text" ? [item] : []));
    expect(words.some((item) => item.text === "Qty" && item.bold && item.anchor === "end")).toBe(true);
    const row = words.find((item) => /camera.*, existing$/i.test(item.text))!;
    const qty = words.find((item) => item.anchor === "end" && Math.abs(item.y - row.y) < 1e-6 && item.text !== "Qty")!;
    expect(qty.text).toBe("3");
    const gray = items.filter((item) => item.kind === "figure" && item.look?.screen);
    expect(gray).toHaveLength(1);
  });

  it("screens existing symbols in gray, never in their own color", () => {
    expect(screenedGray("#5098f0")).toMatch(/^#([0-9a-f]{2})\1\1$/);
    const ops = figureOperators("speaker", 1, 1, 0.25, 0.25, "own", 0, "edc", { screen: true });
    const fills = [...ops.matchAll(/([\d.]+) ([\d.]+) ([\d.]+) rg/g)].map((m) => [Number(m[1]), Number(m[2]), Number(m[3])]);
    expect(fills.length).toBeGreaterThan(0);
    for (const [r, g, b] of fills) expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!)).toBeLessThan(0.01);
    const own = figureOperators("speaker", 1, 1, 0.25, 0.25, "own", 0, "edc");
    expect(own).not.toBe(ops);
  });

  it("keeps the plan legend off until its Layer shows, then lists that Sheet alone", async () => {
    let doc = docOf();
    expect(isLayerHidden(sheet(doc, "B01").layerStates, LAYER_PLAN_LEGEND)).toBe(true);
    expect(planLegend(doc, sheet(doc, "B01"))).toBeNull();
    await ok("sheet", "layer", JOB, "B01", "Plan legend", "--show");
    doc = docOf();
    const legend = planLegend(doc, sheet(doc, "B01"))!;
    expect(sheetSymbolRows(doc, sheet(doc, "B01").id).rows.reduce((sum, row) => sum + row.placed, 0)).toBe(4);
    const words = legend.items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toContain("LEGEND");
    // B01 holds one new camera and three existing; B02's camera is not counted here.
    expect(words.filter((word) => /^\d+$/.test(word)).map(Number).sort()).toEqual([1, 3]);
    expect(legend.box.x).toBeGreaterThan(0);
    expect(planLegend(doc, sheet(doc, "B02"))).toBeNull();
  });

  it("slides the plan legend off a Device that sits in its corner", async () => {
    let doc = docOf();
    const first = planLegend(doc, sheet(doc, "B01"))!.box;
    // A camera in the middle of where the box sat.
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", `${first.x + first.w / 2},${first.y + first.h / 2}`);
    doc = docOf();
    const moved = planLegend(doc, sheet(doc, "B01"))!.box;
    expect(moved.x !== first.x || moved.y !== first.y).toBe(true);
    for (const device of doc.devices) {
      const p = device.placement;
      if (p.kind !== "placed" || p.sheetId !== sheet(doc, "B01").id) continue;
      const inside = p.xIn > moved.x && p.xIn < moved.x + moved.w && p.yIn > moved.y && p.yIn < moved.y + moved.h;
      expect(inside).toBe(false);
    }
    await ok("undo", JOB);
  });

  it("gives a symbol a white casing that hugs its ink, never a square plate", () => {
    const casing = figureOperators("speaker", 1, 1, 0.375, 0.375, "own", 0, "line", {}, 0.03);
    expect(casing).toContain("1 1 1 rg");
    expect(casing).not.toMatch(/ re\b/);
    // The casing follows the symbol's own paths.
    const own = figureOperators("speaker", 1, 1, 0.375, 0.375, "own", 0, "line");
    const paths = (ops: string) => ops.split("\n").filter((line) => / [BfS]$/.test(line)).map((line) => line.replace(/ [BfS]$/, ""));
    expect(paths(casing)).toEqual(paths(own));
  });

  it("prints the plan legend on the issued page", async () => {
    const out = path.join(root, "b01.pdf");
    await ok("page", "render", JOB, "B01", "--pdf", out);
    const read = await ok("plan", "text", out, "--find", "LEGEND|Qty");
    expect(JSON.stringify(read)).toContain("LEGEND");
    expect(JSON.stringify(read)).toContain("Qty");
  });
});
