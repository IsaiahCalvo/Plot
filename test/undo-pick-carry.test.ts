import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { applyAction, createProject, type PlotDocument } from "../src/document/index.ts";
import { applyActionHoldingPages } from "../src/document/model.ts";

/**
 * Undo and redo carry the pick over to the job the step brings back. That pick changes no page, so
 * it is written with the pages held. Worked in full it asked afresh where the Board Schedule
 * prints: Ctrl+Z of a nudge took 113 to 221 ms on a job of 143 Devices, and 46 to 69 ms held
 * (2026-11-10).
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const now = new Date("2026-11-10T00:00:00Z");

function job(): PlotDocument {
  const steps: Action[] = [
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "dropDevice", sheetId: S, blockId: "block-cr", xIn: 10, yIn: 5 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 12, yIn: 6 },
    { type: "dropDevice", sheetId: S, blockId: "block-cr", xIn: 14, yIn: 7 },
  ];
  return steps.reduce((document, action) => applyAction({ document, action, now }), createProject({ name: "Carry", now }));
}

describe("the pick an undo carries over", () => {
  it("is the same job written with the pages held as written in full", () => {
    const doc = job();
    const items = doc.devices.slice(0, 2).map((device) => ({ kind: "device" as const, id: device.id }));
    for (const action of [{ type: "selectItems", sheetId: S, items }, { type: "clearSelection" }] as Action[]) {
      const full = applyAction({ document: doc, action, now });
      const held = applyActionHoldingPages({ document: doc, action, now });
      expect(JSON.stringify(held)).toBe(JSON.stringify(full));
    }
  });

  it("is written with the pages held", () => {
    const main = readFileSync("src/main.ts", "utf8");
    const body = main.slice(main.indexOf("function carrySelection("), main.indexOf("function typeIntoField("));
    expect(body).not.toContain("applyAction({");
    // Five writes: the pick kept or revived, the pick cleared, (PR #303) the pick an undone Duplicate goes back to, and (PR #378) the wall box an undone Delete picks again.
    expect(body.match(/pick\(\{ document: after/g)).toHaveLength(5);
  });

  it("a step that takes him to another Sheet drops the old pick the saved job carries", () => {
    const main = readFileSync("src/main.ts", "utf8");
    const body = main.slice(main.indexOf("function carrySelection("), main.indexOf("function typeIntoField("));
    expect(body).toContain('if (lost || after.selection.kind !== "none") return pick({ document: after, action: { type: "clearSelection" } });');
  });
});
