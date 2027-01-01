import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, snapPoint } from "../src/document/index.ts";
import { cycleSnap } from "../src/document/snap.ts";

/**
 * AutoCAD's Tab at a point prompt steps through the snaps in reach
 * (docs/research/autocad-zoom-select-draw.md, OSNAP: "Tab cycles candidates
 * when several snaps" are under the aperture). Plot's best snap comes first;
 * Tab takes the next; a new spot starts over at the best.
 */
function shortLine() {
  const doc = applyAction({ document: createProject({ name: "Snaps" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return findSheet(applyAction({ document: doc, action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 2.08, yIn: 2 } } }), "B1")!;
}

describe("Tab cycles the snaps in reach", () => {
  it("steps from the best snap to the next, and back round", () => {
    const sheet = shortLine();
    const at = { xIn: 2.03, yIn: 2.001 };
    const first = snapPoint({ cursor: at, sheet, devices: [], zoom: 1 })!;
    expect(first).not.toBeNull();
    expect(cycleSnap()).toBe(true);
    const second = snapPoint({ cursor: at, sheet, devices: [], zoom: 1 })!;
    expect(second.point).not.toEqual(first.point);
    // The same spot keeps the choice, so the click lands where Tab put it.
    expect(snapPoint({ cursor: at, sheet, devices: [], zoom: 1 })!.point).toEqual(second.point);
  });

  it("starts over at the best snap at a new spot, and Tab does nothing with one snap in reach", () => {
    const sheet = shortLine();
    snapPoint({ cursor: { xIn: 2.03, yIn: 2.001 }, sheet, devices: [], zoom: 1 });
    cycleSnap();
    const far = { xIn: 9, yIn: 9 };
    expect(snapPoint({ cursor: far, sheet, devices: [], zoom: 1 })).toBeNull();
    expect(cycleSnap()).toBe(false);
    const best = snapPoint({ cursor: { xIn: 2.03, yIn: 2.001 }, sheet, devices: [], zoom: 1 })!;
    expect(best.kind).toBe("endpoint");
  });
});
