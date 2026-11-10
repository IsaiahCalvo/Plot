import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { applyAction } from "../src/document/model.ts";
import { holdPaperTags, holdTagFit, paperTagsFor, tagFitOf } from "../src/document/print-devices.ts";
import { findSheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

/**
 * A nudge paints as a frame of a drag does (main.ts `nudgeFrame`): the ring size and the tag layout
 * stand as they did at the first press, and the paint at the rest works both out afresh. Counting
 * the crowd and laying the bubbles out were 9 ms of each press on a plan of 79 Devices (2026-11-10).
 */
const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
const sheetId = "B1";
const sheet = findSheet(school, sheetId)!;
const device = school.devices.find((item) => item.placement.kind === "placed" && item.placement.sheetId === sheetId)!;
const moved = applyAction({ document: school, action: { type: "moveDevices", sheetId, deviceIds: [device.id], dxIn: 0.0625, dyIn: 0 } });

afterEach(() => {
  holdTagFit(null);
  holdPaperTags(null);
});

describe("what a nudge's frame holds", () => {
  it("holds the ring size on Auto, and lets go", () => {
    const real = tagFitOf(school);
    const other = real === "compact" ? "regular" : "compact";
    holdTagFit(other);
    expect(tagFitOf(moved)).toBe(other);
    holdTagFit(null);
    expect(tagFitOf(moved)).toBe(tagFitOf({ ...moved, devices: [...moved.devices] }));
  });

  it("never holds a ring size he picked himself", () => {
    holdTagFit("compact");
    expect(tagFitOf({ ...school, tagFit: "regular" })).toBe("regular");
  });

  it("a held frame leaves no answer behind for the paint at the rest", () => {
    const real = tagFitOf(moved);
    const again = { ...moved, devices: [...moved.devices] };
    holdTagFit(real === "compact" ? "regular" : "compact");
    tagFitOf(again);
    holdTagFit(null);
    expect(tagFitOf(again)).toBe(real);
  });

  it("holds one Sheet's tag layout, so each tag rides with its Device", () => {
    const before = paperTagsFor(school, sheet);
    expect(before.size).toBeGreaterThan(0);
    holdPaperTags({ sheetId, tags: before });
    expect(paperTagsFor(moved, findSheet(moved, sheetId)!)).toBe(before);
    // Another Sheet is laid out as ever.
    const other = moved.sections.flatMap((section) => section.sheets).find((item) => item.kind === "plan" && item.id !== sheetId);
    if (other) expect(paperTagsFor(moved, other)).not.toBe(before);
    holdPaperTags(null);
    const fresh = paperTagsFor(moved, findSheet(moved, sheetId)!);
    expect(fresh).not.toBe(before);
    expect([...fresh.keys()].sort()).toEqual([...before.keys()].sort());
  });
});
