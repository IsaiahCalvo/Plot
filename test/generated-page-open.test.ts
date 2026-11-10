import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { isRiserSheet, riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { buildDiagramModel } from "../src/document/system-page/diagram-model.ts";
import { diagramItemsForSheet, isSystemDiagramSheet } from "../src/document/system-page/diagram-sheets.ts";
import { renderRiserSheetSvg } from "../src/sheet/riser-sheet-view.ts";
import { diagramOpenFor } from "../src/sheet/system-diagram-open.ts";

/**
 * The lead engineer's walk of the test site (Nov 10 2026): on the riser a floor's name opened nothing on a
 * double-click, and the System Diagram answered no double-click at all. Every printed thing on a page Plot draws
 * opens what sets it, or says where it comes from.
 */

let demo: PlotDocument;
let sheets: Sheet[];
beforeAll(() => {
  demo = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  sheets = demo.sections.flatMap((section) => section.sheets);
}, 120_000);

describe("a floor's name on the riser says which floor it is", () => {
  it("carries building and floor, and the desk writes them on the words", () => {
    const riser = sheets.find(isRiserSheet);
    const items = riserItemsForSheet(demo as never, riser!);
    const floors = items.filter((item) => item.kind === "text" && item.floor !== undefined);
    expect(floors.length).toBeGreaterThan(0);
    for (const item of floors) expect(item.kind === "text" && item.floor).toMatch(/^.*\|-?\d+$/);
    expect(renderRiserSheetSvg({ document: demo, sheet: riser! } as never)).toContain("data-riser-floor=");
  });
});

describe("every thing on the System Diagram answers a double-click", () => {
  it("opens or explains each group the page draws", () => {
    const diagram = sheets.find(isSystemDiagramSheet);
    const groups = new Set(diagramItemsForSheet(demo as never, diagram!).map((item) => item.group));
    expect(groups.size).toBeGreaterThan(2);
    for (const group of groups) {
      const opened = diagramOpenFor(demo as never, group);
      expect(opened, group).not.toBeNull();
      expect(opened!.say.length, group).toBeGreaterThan(10);
    }
  });

  it("takes a group of Devices to the plan that holds most of them", () => {
    const model = buildDiagramModel(demo as never);
    const node = [...model.above, ...model.below].find((one) => one.deviceIds.length > 1)!;
    const opened = diagramOpenFor(demo as never, node.key)!;
    expect(opened.say).toMatch(new RegExp(`^${node.name}: \\d+ Devices on B\\d+`));
    expect(opened.open).toBeTypeOf("function");
  });

  it("answers nothing for a group the page does not draw", () => {
    expect(diagramOpenFor(demo as never, "no-such-group")).toBeNull();
  });
});
