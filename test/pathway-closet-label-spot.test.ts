import { describe, expect, it } from "vitest";
import { pathwayScene } from "../src/document/pathway-scene.ts";
import { editPathwayOn } from "../src/document/pathway-actions.ts";
import { parsePathway } from "../src/document/pathways.ts";
import type { PlanTextBox } from "../src/document/plan-text.ts";

/**
 * A home run's closet label (TO LENS-1-01) printed on the architect's room name and could not be moved,
 * only taken off with --to none (Rutgers Prep B01, look pass 26, fault 16). It now keeps off the plan's
 * own words, and he can put it where he wants.
 */

const run = (extra: Record<string, unknown> = {}) => ({ id: "p1", kind: "homeRun", layerId: "pathways", points: [{ xIn: 1, yIn: 5 }, { xIn: 6, yIn: 5 }], toLabel: "LENS-1-01", deviceIds: [], ...extra });
const sheetWith = (pathways: unknown[]) => ({ id: "B1", layerStates: [], viewport: {}, template: { paper: { widthIn: 17, heightIn: 11 } }, pathways, shapes: [] }) as never;

const labelBox = (sheet: never, planText: PlanTextBox[] = []) => {
  const label = pathwayScene(sheet, [], undefined, planText)[0]!.labels[0]!;
  return { x0: label.xIn, y1: label.yIn, label };
};

describe("a home run's closet label", () => {
  it("steps off the architect's room name", () => {
    const sheet = sheetWith([run()]);
    const plain = labelBox(sheet).label;
    // A room name right where Plot would put the words.
    const name: PlanTextBox = { text: "SENIOR LOUNGE", x0: plain.xIn - 0.1, y0: plain.yIn - 0.15, x1: plain.xIn + 1.2, y1: plain.yIn + 0.05 };
    const moved = labelBox(sheet, [name]).label;
    expect(moved.text).toBe("TO LENS-1-01");
    expect(moved.xIn !== plain.xIn || moved.yIn !== plain.yIn).toBe(true);
    // Plot's own words (a door number) do not push it: tags keep off those, not the label.
    expect(labelBox(sheet, [{ ...name, own: true }]).label).toEqual(plain);
  });

  it("prints where he put it, its words' middle on the spot", () => {
    const sheet = sheetWith([run({ labelAt: { xIn: 3, yIn: 7 } })]);
    const { label } = labelBox(sheet);
    expect(label.text).toBe("TO LENS-1-01");
    expect(label.xIn).toBeLessThan(3);
    expect(label.yIn).toBeGreaterThan(7);
    expect(label.yIn - 7).toBeLessThan(0.1);
  });

  it("keeps a hand-set label on a run that rides another's trunk or repeats its closet", () => {
    const trunk = run();
    const twin = run({ id: "p2", points: [{ xIn: 1, yIn: 5.02 }, { xIn: 6, yIn: 5.02 }], labelAt: { xIn: 3, yIn: 8 } });
    const drawings = pathwayScene(sheetWith([trunk, twin]), []);
    expect(drawings[1]!.labels).toHaveLength(1);
    expect(drawings[1]!.labels[0]!.yIn).toBeGreaterThan(8);
  });

  it("is stored, cleared with auto, and dropped with the closet words", () => {
    const sheet = sheetWith([run()]);
    const set = editPathwayOn(sheet, [], { type: "editPathway", sheetId: "B1", pathwayId: "p1", patch: { labelAt: { xIn: 3, yIn: 7 } } });
    expect(set.pathways![0]!.labelAt).toEqual({ xIn: 3, yIn: 7 });
    const back = editPathwayOn(set, [], { type: "editPathway", sheetId: "B1", pathwayId: "p1", patch: { labelAt: null } });
    expect(back.pathways![0]!.labelAt).toBeUndefined();
    const off = editPathwayOn(set, [], { type: "editPathway", sheetId: "B1", pathwayId: "p1", patch: { toLabel: "" } });
    expect(off.pathways![0]!.labelAt).toBeUndefined();
    expect(parsePathway({ ...run(), labelAt: { xIn: 3, yIn: 7 } })!.labelAt).toEqual({ xIn: 3, yIn: 7 });
    expect(parsePathway({ ...run(), toLabel: undefined, labelAt: { xIn: 3, yIn: 7 } })!.labelAt).toBeUndefined();
  });
});
