import { describe, expect, it } from "vitest";
import { createHistory } from "../src/document/history.ts";
import { amendKeepingLate, settleTopStep, type LatePages } from "../src/document/late-pages.ts";
import { applyActionHoldingPages, settleDragPages, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";

/**
 * KAL-956: on a blank job, drop the first camera (Plot adds C01, G01 and O01),
 * Undo, Redo: the camera came back without its three Pages. The drop's Pages
 * are laid out at the save; before it, Plot wrote the step over on its own
 * (the tag bubbles it keeps clear) and the new step lost its owed-Pages mark.
 * This walks main.ts's order of writes with the model's own functions.
 */

const pageIds = (document: PlotDocument): string[] => document.sections.flatMap((section) => section.sheets.map((sheet) => sheet.id));

function dropFirstCamera(keepLate: boolean): { redone: PlotDocument; settledOnScreen: PlotDocument; blank: PlotDocument } {
  const blank = newProjectDocument({ name: "Redo pages" });
  const history = createHistory();
  history.reset(blank);
  const late: LatePages = new WeakMap();
  // The drop: a quick edit, its Pages held, its step marked as owing them (main.ts applyTracked).
  const dropped = applyActionHoldingPages({ document: blank, action: { type: "dropDevice", blockId: "block-c", sheetId: "B1", xIn: 5, yIn: 5 } });
  late.set(dropped, blank);
  history.checkpoint({ document: dropped, label: "Place Block C-1-01" });
  // Plot keeps the new tag bubble clear (keepTagSpotsNow): the job on screen and the step, written over.
  const onScreen = { ...dropped, devices: dropped.devices.map((device) => ({ ...device })) };
  const step = { ...dropped, devices: onScreen.devices };
  if (keepLate) amendKeepingLate(history, late, step);
  else history.amendCurrent(step);
  // The save lays the Pages out (settleLatePages).
  const settledOnScreen = settleDragPages(onScreen, blank);
  settleTopStep(history, late, onScreen, settledOnScreen, settleDragPages);
  history.undo();
  const redone = history.redo()!.document;
  return { redone, settledOnScreen, blank };
}

describe("Redo of a job's first camera brings its Pages back (KAL-956)", () => {
  it("lays out Pages for the first camera at the save", () => {
    const { settledOnScreen, blank } = dropFirstCamera(true);
    expect(pageIds(settledOnScreen).length).toBeGreaterThan(pageIds(blank).length);
  });

  it("keeps them on the undo step though Plot wrote the step over before the save", () => {
    const { redone, settledOnScreen } = dropFirstCamera(true);
    expect(pageIds(redone)).toEqual(pageIds(settledOnScreen));
  });

  it("lost them when the write over the step dropped its mark (the bug)", () => {
    const { redone, blank } = dropFirstCamera(false);
    expect(pageIds(redone)).toEqual(pageIds(blank));
  });

  it("marks the new step only when the old one owed Pages", () => {
    const blank = newProjectDocument({ name: "Plain" });
    const history = createHistory();
    history.reset(blank);
    const late: LatePages = new WeakMap();
    const next = { ...blank };
    amendKeepingLate(history, late, next);
    expect(history.current()).toBe(next);
    expect(late.has(next)).toBe(false);
  });
});
