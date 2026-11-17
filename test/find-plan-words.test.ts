import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { findInProject } from "../src/sheet/find-search.ts";
import type { PlanTextBox } from "../src/document/plan-text.ts";

/** Find also reads the words on the plan PDF and the words typed on a Page (an idea from Open PDF Studio's search). */

function twoFloors() {
  let document = applyAction({ document: createProject({ name: "Maple" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 2 } });
  return document;
}

const word = (text: string, x0: number, own?: true): PlanTextBox => ({ text, x0, y0: 2, x1: x0 + 0.6, y1: 2.15, ...(own ? { own } : {}) });

describe("Find over plan words and Annotations", () => {
  it("finds a room printed on the plan, on each floor that prints it, in set order", () => {
    const document = twoFloors();
    const words = new Map([
      ["B1", [word("ELEC 104", 3), word("CORRIDOR", 5)]],
      ["B2", [word("ELEC 204", 3), word("STAIR", 5)]],
    ]);
    const hits = findInProject(document, "elec", 40, new Map(), words);
    expect(hits.map((hit) => (hit.kind === "plan" ? `${hit.sheetId} ${hit.text}` : hit.kind))).toEqual(["B1 ELEC 104", "B2 ELEC 204"]);
    const first = hits[0]!;
    expect(first.kind === "plan" && first.box).toEqual({ x0: 3, y0: 2, x1: 3.6, y1: 2.15 });
  });

  it("skips Plot's own printed words, and caps how many plan hits it lists", () => {
    const document = twoFloors();
    expect(findInProject(document, "101", 40, new Map(), new Map([["B1", [word("101", 3, true)]]]))).toEqual([]);
    const many = new Map([["B1", Array.from({ length: 60 }, (_, index) => word(`OFFICE ${index}`, index / 10))]]);
    expect(findInProject(document, "office", 40, new Map(), many)).toHaveLength(20);
  });

  it("finds words he typed on a Page, and ranks Devices and Annotations above plan words", () => {
    let document = twoFloors();
    document = applyAction({ document, action: { type: "drawText", sheetId: "B1", origin: { xIn: 4, yIn: 4 }, text: "Verify  ceiling height" } });
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3, yIn: 3 } });
    const words = new Map([["B1", [word("CEILING HEIGHT 9'-0\"", 3)]]]);
    const hits = findInProject(document, "ceiling", 40, new Map(), words);
    expect(hits.map((hit) => hit.kind)).toEqual(["annotation", "plan"]);
    expect(hits[0]!.kind === "annotation" && hits[0]!.text).toBe("Verify ceiling height");
  });
});
