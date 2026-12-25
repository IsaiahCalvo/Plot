import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { jobKey, sameJob } from "../src/document/job-key.ts";
import { isPlaceKey, placeFreeOverrides, riserClosetPlaceKey, riserLabelKey, riserWordsKey, sameButPlaces, type Overrides } from "../src/document/overrides.ts";
import { gearKey } from "../src/document/wall-fields/gear-overrides.ts";
import { wallFieldWants } from "../src/document/wall-fields/sheets.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";

/**
 * An arrow nudge of a box on a wall layout laid the Enclosure Schedule and every panel page out again:
 * 280 ms a press on Cape May PD's G02, and five quick presses queued for 2.7 s (hand walk 2026-11-10).
 * Where a box or a riser label sits changes that one drawing and nothing else.
 */

const at = (value: unknown) => ({ value, by: "desk" as const, at: "2026-11-10T00:00:00.000Z" });

describe("hand values that only place a thing", () => {
  it("are a wall box's offset and a riser label's or closet's spot, and no other", () => {
    expect(isPlaceKey(gearKey("closet-mdf", "acp:ACP-1-01", "offset"))).toBe(true);
    expect(isPlaceKey(riserLabelKey("g1"))).toBe(true);
    expect(isPlaceKey(riserClosetPlaceKey("c1"))).toBe(true);
    expect(isPlaceKey(gearKey("closet-mdf", "acp:ACP-1-01", "hidden"))).toBe(false);
    expect(isPlaceKey(gearKey("closet-mdf", "acp:ACP-1-01", "model"))).toBe(false);
    expect(isPlaceKey(riserWordsKey("g1"))).toBe(false);
    expect(isPlaceKey("legend/symbol/b1/hidden")).toBe(false);
  });

  it("leave the same list behind, move after move", () => {
    const hidden = at(true);
    const one: Overrides = { [gearKey("c", "ups", "hidden")]: hidden, [gearKey("c", "pdu", "offset")]: at({ dxIn: 1, dyIn: 0 }) };
    const two: Overrides = { [gearKey("c", "ups", "hidden")]: hidden, [gearKey("c", "pdu", "offset")]: at({ dxIn: 2, dyIn: 0 }) };
    const three: Overrides = { [gearKey("c", "ups", "hidden")]: hidden };
    expect(placeFreeOverrides(one)).toBe(placeFreeOverrides(two));
    expect(placeFreeOverrides(three)).toBe(placeFreeOverrides(one));
    expect(sameButPlaces(one, two)).toBe(true);
    // The first move of all: none before, only a place after.
    expect(placeFreeOverrides({ [riserLabelKey("g")]: at({ dxIn: 1, dyIn: 1 }) })).toBeUndefined();
    expect(sameButPlaces(undefined, { [riserLabelKey("g")]: at({ dxIn: 1, dyIn: 1 }) })).toBe(true);
    // A box hidden is another list.
    expect(sameButPlaces(three, { ...three, [gearKey("c", "pdu", "hidden")]: at(true) })).toBe(false);
    expect(sameButPlaces(three, undefined)).toBe(false);
  });
});

describe("a box moved on a wall layout", () => {
  let doc: PlotDocument;
  beforeAll(() => {
    doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  }, 60000);

  it("keeps the job's Sheets, pages and panel work as they were", () => {
    const key = gearKey("closet-mdf", "acp:LPS-1-01", "offset");
    const moved = applyAction({ document: doc, action: { type: "setOverride", key, value: { dxIn: 6, dyIn: 0 } } });
    expect(moved.overrides?.[key]?.value).toEqual({ dxIn: 6, dyIn: 0 });
    expect(moved.sections).toBe(doc.sections);
    expect(sameJob(jobKey(moved), jobKey(doc))).toBe(true);
    expect(wallFieldWants(moved)).toBe(wallFieldWants(doc));
    expect(panelJob(moved)).toBe(panelJob(doc));
    const again = applyAction({ document: moved, action: { type: "setOverride", key, value: { dxIn: 12, dyIn: 0 } } });
    expect(again.sections).toBe(doc.sections);
    expect(sameJob(jobKey(again), jobKey(moved))).toBe(true);
  });

  it("still lays the pages out again when a box is hidden", () => {
    const hidden = applyAction({ document: doc, action: { type: "setOverride", key: gearKey("closet-mdf", "acp:LPS-1-01", "hidden"), value: true } });
    expect(sameJob(jobKey(hidden), jobKey(doc))).toBe(false);
  });
});
