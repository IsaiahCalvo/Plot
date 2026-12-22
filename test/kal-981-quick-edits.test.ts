import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createHistory } from "../src/document/history.ts";
import { jobKey, keptList, sameJob } from "../src/document/job-key.ts";
import { settleTopStep, type LatePages } from "../src/document/late-pages.ts";
import { runsOverOn } from "../src/document/max-run.ts";
import { applyAction, applyActionHoldingPages, parsePlot, settleDragPages, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { overRunsOwed, renderPathwayLayerHtml, setOverRunsLate } from "../src/sheet/pathway-layer.ts";

/**
 * KAL-981: on a job of 1,825 Devices a click held the desk for 1.2 seconds and Undo for 1.5. Each cache is keyed on
 * the parts of the job, so an edit that hands back a new list of the same things works the whole set out again.
 */
const job = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));

describe("an edit that changes nothing in a list gives the same list back", () => {
  it("keeps a list whose items are the same, and takes a new one", () => {
    const a = [{}, {}];
    expect(keptList(a, [...a])).toBe(a);
    const longer = [...a, {}];
    expect(keptList(a, longer)).toBe(longer);
    const swapped = [a[1]!, a[0]!];
    expect(keptList(a, swapped)).toBe(swapped);
  });

  it("a pick is the same job to every cache", () => {
    const doc = job();
    const device = doc.devices.find((one) => one.placement.kind === "placed")!;
    const sheetId = device.placement.kind === "placed" ? device.placement.sheetId : "";
    const picked = applyAction({ document: doc, action: { type: "selectItems", sheetId, items: [{ kind: "device", id: device.id }] } });
    expect(picked.selection).not.toEqual(doc.selection);
    expect(sameJob(jobKey(doc), jobKey(picked))).toBe(true);
  });

  it("a move changes the Devices and nothing else", () => {
    const doc = job();
    const device = doc.devices.find((one) => one.placement.kind === "placed")!;
    const sheetId = device.placement.kind === "placed" ? device.placement.sheetId : "";
    const moved = applyActionHoldingPages({ document: doc, action: { type: "moveDevices", sheetId, deviceIds: [device.id], dxIn: 0.1, dyIn: 0 } });
    expect(moved.devices).not.toBe(doc.devices);
    expect(moved.groups).toBe(doc.groups);
    expect(moved.sections).toBe(doc.sections);
  });
});

describe("Undo to a step whose Pages are laid out", () => {
  it("owes nothing when the Pages came out as they were", () => {
    const doc = settleDragPages(job());
    const history = createHistory();
    history.reset(doc);
    const late: LatePages = new WeakMap([[doc, doc]]);
    settleTopStep(history, late, doc, doc, settleDragPages);
    expect(late.has(doc)).toBe(false);
  });
});

const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const LONG = [p(23.8, 13.97), p(23.8, 15.1), p(9, 15.1), p(9, 3.5), p(26, 3.5), p(26, 15), p(10, 15), p(10, 4), p(18.74, 4), p(18.74, 4.97)];
const SHORT = [p(23.8, 13.97), p(23.8, 15.1), p(18.74, 15.1), p(18.74, 4.97)];
const routed = (points: typeof LONG): PlotDocument =>
  applyAction({ document: job(), action: { type: "drawPathway", sheetId: "B1", id: "hr", kind: "homeRun", toLabel: "IDF-1", points } });
const plan = (doc: PlotDocument): Sheet => allSheets(doc).find((sheet) => sheet.id === "B1")!;

describe("the too-long marks while a quick edit's Pages are owed", () => {
  it("hold the last answer, then ask for a paint only when it changed", () => {
    const far = routed(LONG);
    const near = routed(SHORT);
    expect(runsOverOn(far, plan(far)).length).toBeGreaterThan(0);
    expect(runsOverOn(near, plan(near))).toHaveLength(0);
    const paint = (doc: PlotDocument): string => renderPathwayLayerHtml({ document: doc, sheet: plan(doc), pxPerIn: 96 });
    let late = false;
    setOverRunsLate(() => late);
    try {
      paint(near);
      late = true;
      const held = paint(far);
      late = false;
      expect(overRunsOwed(far, plan(far))).toBe(true);
      expect(overRunsOwed(far, plan(far))).toBe(false);
      const after = paint(far);
      expect(after).not.toBe(held);
      late = true;
      paint(far);
      late = false;
      expect(overRunsOwed(far, plan(far))).toBe(false);
    } finally {
      setOverRunsLate(() => false);
    }
  });
});
