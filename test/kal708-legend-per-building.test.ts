import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { frontItems } from "../src/document/front-layout.ts";
import type { FrontItem } from "../src/document/front-layout-kit.ts";

/**
 * KAL-708 item 2, blind test 04 (Amity): EDC prints each school's own counts (Bethany's LENS legend "Indoor Strobe,
 * Quantity: 6"; Orange's exterior page "Outdoor Strobe, Quantity: 2"), where Plot's Legend summed the job
 * ("Speaker 24"). A job of two or more Buildings now gets a Qty column for each, headed by its name.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-708-legend-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const docOf = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
type Text = Extract<FrontItem, { kind: "text" }>;
const legendTexts = (doc: PlotDocument): Text[] => frontItems(doc, allSheets(doc).find((sheet) => sheet.kind === "legend")!).filter((item): item is Text => item.kind === "text");
/** The counts printed on the row whose name starts with `name`, left to right. A name of two lines has its counts between them. */
const rowCounts = (texts: Text[], name: string): string[] => {
  const label = texts.find((item) => item.text.startsWith(name))!;
  return texts.filter((item) => Math.abs(item.y - label.y) < 0.2 && /^\d+$/.test(item.text)).sort((a, b) => a.x - b.x).map((item) => item.text);
};

describe("the Legend counts each Building apart", () => {
  it("prints a Qty column per Building, in Sheet order, and one Qty for a job of one Building", { timeout: 120_000 }, async () => {
    await ok("job", "new", "A", "--name", "A");
    await ok("sheet", "add", "A", "--section", "B", "--floor", "1");
    await ok("device", "add", "A", "--block", "SPK", "--sheet", "B01", "--at", "5,5", "--at", "6,5", "--at", "7,5");
    await ok("device", "add", "A", "--block", "SPK", "--sheet", "B02", "--at", "5,5");
    let texts = legendTexts(docOf("A"));
    expect(texts.some((item) => item.text === "Qty")).toBe(true);
    // #707 prints SPK as the ceiling speaker (#843).
    expect(rowCounts(texts, "Ceiling speaker, interior (S86T725PG8WVR)")).toEqual(["4"]);

    await ok("sheet", "building", "A", "B01", "--building", "Bethany Campus");
    await ok("sheet", "building", "A", "B02", "--building", "Orange Campus");
    texts = legendTexts(docOf("A"));
    expect(texts.some((item) => item.text === "Qty")).toBe(false);
    const bethany = texts.find((item) => item.text === "Bethany Campus" && item.bold)!;
    const orange = texts.find((item) => item.text === "Orange Campus" && item.bold)!;
    expect(bethany.x).toBeLessThan(orange.x);
    expect(rowCounts(texts, "Ceiling speaker, interior")).toEqual(["3", "1"]);
  });

  it("counts an existing Device on its own line in its own Building", { timeout: 120_000 }, async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("sheet", "add", "B", "--section", "B", "--floor", "2");
    await ok("sheet", "building", "B", "B01", "--building", "North");
    await ok("sheet", "building", "B", "B02", "--building", "South");
    await ok("device", "add", "B", "--block", "SPK", "--sheet", "B01", "--at", "5,5", "--at", "6,5");
    await ok("device", "add", "B", "--block", "SPK", "--sheet", "B02", "--at", "5,5", "--at", "6,5");
    await ok("device", "status", "B", "SPK-2-01", "existing");
    const texts = legendTexts(docOf("B"));
    // #707 prints SPK as the ceiling speaker (#843).
    expect(rowCounts(texts, "Ceiling speaker, interior (S86T725PG8WVR), existing")).toEqual(["1"]);
    const plain = texts.filter((item) => item.text === "Ceiling speaker, interior (S86T725PG8WVR)");
    expect(plain.length).toBeGreaterThan(0);
    expect(rowCounts(texts, plain[0]!.text)).toEqual(["2", "1"]);
  });
});
