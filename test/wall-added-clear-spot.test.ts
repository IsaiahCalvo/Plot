import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { addableGear } from "../src/document/wall-fields/catalog.ts";
import { packWall, type Placed } from "../src/document/wall-fields/draw-wall.ts";
import type { ClosetGear } from "../src/document/wall-fields/gear.ts";
import { findBox, offsetActions } from "../src/document/wall-fields/gear-actions.ts";
import { addBoxActions } from "../src/document/wall-fields/gear-add.ts";

const run = (document: PlotDocument, actions: readonly PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const mdf = (doc: PlotDocument): ClosetGear => wallFieldPlan(doc).gear.find((one) => one.closet.key === "closet-mdf")!;
const placed = (doc: PlotDocument): Placed[] => packWall(mdf(doc).wall).placed;
const at = (doc: PlotDocument, key: string): Placed => placed(doc).find((p) => p.item.key === key)!;
const apart = (a: Placed, b: Placed): boolean => a.x + a.item.size.w <= b.x || b.x + b.item.size.w <= a.x || a.y + a.item.size.h <= b.y || b.y + b.item.size.h <= a.y;
const clear = (doc: PlotDocument, key: string): boolean => placed(doc).filter((p) => p.item.key !== key).every((p) => apart(p, at(doc, key)));

// Riser walk, 2026-10-21: a box added from the Equipment table landed on a box he had moved there.
describe("a box added to a wall layout", () => {
  const base = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  const eq = addableGear().find((one) => one.units === undefined)!;
  const addedKey = (doc: PlotDocument): string => placed(doc).find((p) => p.item.added)!.item.key;

  it("lands where Plot packs it when that spot is clear, as one step with no offset", () => {
    const actions = addBoxActions(base, mdf(base), eq.id);
    expect(actions).toHaveLength(1);
    const doc = run(base, actions);
    expect(clear(doc, addedKey(doc))).toBe(true);
  });

  it("takes the next clear spot when a box he moved sits on Plot's spot, and stays put when a box is dragged over it later", () => {
    // Where Plot would pack the new box.
    const probe = run(base, addBoxActions(base, mdf(base), eq.id));
    const home = at(probe, addedKey(probe));
    // He first drags another wall box onto that spot.
    const other = placed(base).find((p) => p.item.kind !== "rack" && p.item.tag)!;
    let doc = run(base, offsetActions(mdf(base), findBox(mdf(base), other.item.tag), { dxIn: home.x - other.x, dyIn: home.y - other.y }));
    doc = run(doc, addBoxActions(doc, mdf(doc), eq.id));
    const key = addedKey(doc);
    expect([at(doc, other.item.key).x, at(doc, other.item.key).y]).toEqual([home.x, home.y]);
    expect(clear(doc, key)).toBe(true);
    const settled = at(doc, key);
    // A box dragged over the new one later leaves it where it is, as a Visio drop leaves other shapes.
    const mover = at(doc, other.item.key);
    doc = run(doc, offsetActions(mdf(doc), findBox(mdf(doc), other.item.tag), { dxIn: mover.x - other.x + settled.x - mover.x, dyIn: mover.y - other.y + settled.y - mover.y }));
    expect([at(doc, key).x, at(doc, key).y]).toEqual([settled.x, settled.y]);
  });
});
