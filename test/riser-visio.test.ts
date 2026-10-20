import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import type { RiserItem } from "../src/document/riser/riser-items.ts";
import { riserLabelWords } from "../src/document/overrides.ts";
import { overridesOnSheet } from "../src/document/overrides-list.ts";
import { labelBoxes, riserGroupSvg } from "../src/sheet/riser-sheet-view.ts";
import { showOnCss } from "../src/shell/show-on.ts";

/**
 * Risers edit like Visio (docs/research, Microsoft's Visio keyboard page and
 * maxGraph's SelectionHandler): a label's words are typed over in place, its
 * branch stays glued while it moves, and a pick never reshapes the words.
 */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const c1 = (doc: PlotDocument): Sheet => doc.sections.flatMap((s) => s.sheets).find((one) => one.id === "C1")!;
const items = (doc: PlotDocument): RiserItem[] => riserItemsForSheet(doc, c1(doc));
const groupKey = (doc: PlotDocument): string => buildRiserModel(doc as unknown as RiserHost).groups.find((one) => items(doc).some((item) => item.kind === "text" && item.label === one.key))!.key;
const words = (doc: PlotDocument, key: string): string[] => items(doc).flatMap((item) => (item.kind === "text" && item.label === key ? [item.text] : []));
const own = (list: RiserItem[], key: string): RiserItem[] => list.filter((item) => item.trace?.kind === "group" && item.trace.key === key);

describe("riser labels typed over in place (Visio: double-click, F2 or Enter edits a shape's text)", { timeout: 60_000 }, () => {
  it("draws his words with his line breaks, and keeps them through a reload", () => {
    const doc = sample();
    const key = groupKey(doc);
    const next = act(doc, { type: "setRiserLabelWords", key, words: "Cameras, east wing\n  C-1-05 to C-1-20 " } as PlotAction);
    expect(words(next, key)).toEqual(["Cameras, east wing", "C-1-05 to C-1-20"]);
    expect(riserLabelWords(parsePlot(serializePlot(next)))[key]).toBe("Cameras, east wing\nC-1-05 to C-1-20");
    expect(overridesOnSheet(next, c1(next)).map((row) => row.words)).toEqual([expect.stringMatching(/^Retyped label/)]);
  });

  it("clears his words when he types Plot's own back, and on Reset", () => {
    const doc = sample();
    const key = groupKey(doc);
    const plot = words(doc, key).join("\n");
    const typed = act(doc, { type: "setRiserLabelWords", key, words: "Cameras" } as PlotAction);
    expect(riserLabelWords(act(typed, { type: "setRiserLabelWords", key, words: plot } as PlotAction))[key]).toBeUndefined();
    expect(riserLabelWords(act(typed, { type: "resetRiserLabels" } as PlotAction))[key]).toBeUndefined();
    expect(words(act(typed, { type: "resetRiserLabels" } as PlotAction), key)).toEqual(words(doc, key));
  });
});

describe("a dragged riser label keeps its branch glued (Visio and draw.io connectors)", { timeout: 60_000 }, () => {
  it("moves the label's text block by the drag and redraws only its own group", () => {
    const doc = sample();
    const key = groupKey(doc);
    const moved = act(doc, { type: "moveRiserLabel", key, dxIn: -0.4, dyIn: 0.3 } as PlotAction);
    const a = labelBoxes(items(doc)).get(key)!;
    const b = labelBoxes(items(moved)).get(key)!;
    expect(b.x - a.x).toBeCloseTo(-0.4, 3);
    expect(b.y - a.y).toBeCloseTo(0.3, 3);
    // Every other group draws exactly as before: the live redraw swaps one group only.
    const others = (list: RiserItem[]) => list.filter((item) => !(item.trace?.kind === "group" && item.trace.key === key));
    expect(others(items(moved))).toEqual(others(items(doc)));
    // The branch moved with it: its run starts at a new spot, and a leader now reaches down to the words.
    expect(own(items(moved), key)).not.toEqual(own(items(doc), key));
    expect(own(items(moved), key).filter((item) => item.kind === "line").length).toBeGreaterThan(own(items(doc), key).filter((item) => item.kind === "line").length);
  });

  it("draws one group with its grab box over the words", () => {
    const doc = sample();
    const key = groupKey(doc);
    const svg = riserGroupSvg(items(doc), key);
    expect(svg).toContain(`class="rs-label-box" data-riser-group="${key}" data-riser-label="${key}"`);
    expect(svg.match(/<text [^>]*data-riser-label=/g)?.length).toBe(words(doc, key).length);
  });

  it("outlines a picked label with a dashed box and never makes its words bold", () => {
    const doc = sample();
    const key = groupKey(doc);
    const group = buildRiserModel(doc as unknown as RiserHost).groups.find((one) => one.key === key)!;
    const css = showOnCss(doc, group.deviceIds);
    expect(css).toMatch(/rect\.rs-label-box.*stroke-dasharray/);
    expect(css.split("\n").find((line) => line.startsWith(".riser-sheet text"))).not.toContain("font-weight");
  });
});
