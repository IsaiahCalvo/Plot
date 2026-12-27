import { describe, expect, it } from "vitest";
import { barScaleRoom, planFurniture, stripNorthSvg, titleBlockNorth, viewNorthPrims } from "../src/document/plan-furniture.ts";
import { LAYER_PLAN_FURNITURE } from "../src/document/layers.ts";
import { pagePrintsOps } from "../src/document/print.ts";
import { viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { planToPaper, sheetViewports } from "../src/document/viewports.ts";
import { viewObstacles } from "../src/document/view-spot.ts";
import { NORTH_SPOT, STRIP_HEIGHT_IN, STRIP_INSET_Y_IN, STRIP_RIGHT_IN, TITLE_STRIP_BOXES } from "../src/sheet/title-block-layout.ts";
import { titleStripHtml } from "../src/sheet/title-block.ts";
import { act } from "./wall-fields-job.ts";

type Prims = NonNullable<ReturnType<typeof titleBlockNorth>>["prims"];

/** Which way the arrow points, in degrees clockwise from the top of the page. */
function bearing(prims: Prims): number {
  const ring = prims.find((p) => p.tag === "northRing");
  const dart = prims.find((p) => p.tag === "northArrow");
  if (ring?.t !== "circle" || dart?.t !== "poly") throw new Error("no arrow");
  const [x, y] = dart.pts[0]!;
  return ((Math.atan2(x - ring.cx, ring.cy - y) * 180) / Math.PI + 360) % 360;
}

// Isaiah, 2026-12-27: "we should put the north arrow in the title block on the right" (KAL-1019).
describe("the north arrow in the title block", () => {
  const job = () => act(newProjectDocument({ name: "North" }), { type: "createSheet", section: "B" });
  const plan = (doc: ReturnType<typeof job>): Sheet => doc.sections.find((s) => s.letter === "B")!.sheets[0]!;

  it("stands inside the blank box of the strip, off the drawing, at the same spot on the desk and on paper", () => {
    const sheet = plan(job());
    const { widthIn, heightIn } = sheet.template.paper;
    const north = titleBlockNorth(sheet)!;
    const view = viewportBoxInches(sheet);
    const blank = TITLE_STRIP_BOXES.blank;
    // The strip runs up the page: its x is measured from the bottom, its y from its left edge.
    const left = widthIn - STRIP_RIGHT_IN - STRIP_HEIGHT_IN;
    const bottom = heightIn - STRIP_INSET_Y_IN;
    const reach = 0.7;
    expect(north.x - reach).toBeGreaterThan(Math.max(left, view.x + view.w));
    expect(north.x + reach).toBeLessThan(left + STRIP_HEIGHT_IN);
    expect(north.y + reach).toBeLessThan(bottom - blank.x);
    expect(north.y - reach).toBeGreaterThan(bottom - blank.x - blank.w);
    expect(north.x).toBeCloseTo(left + NORTH_SPOT.y, 6);
    expect(north.y).toBeCloseTo(bottom - NORTH_SPOT.x, 6);
    expect(stripNorthSvg(sheet)).toContain(`rotate(90 ${NORTH_SPOT.x} ${NORTH_SPOT.y})`);
  });

  it("turns with the plan, and shows in the strip and in the PDF until it is hidden", () => {
    let doc = job();
    const id = plan(doc).id;
    const html = () => titleStripHtml({ sheet: plan(doc), document: doc });
    expect(bearing(titleBlockNorth(plan(doc))!.prims)).toBeCloseTo(0, 6);
    expect(html()).toContain("data-tb-north");
    const drawn = pagePrintsOps(doc, plan(doc)).length;
    doc = act(doc, { type: "setNorthArrow", sheetId: id, deg: 130 });
    expect(bearing(titleBlockNorth(plan(doc))!.prims)).toBeCloseTo(130, 6);
    for (const off of [{ hidden: true }, { unknown: true }, { onPlan: true }]) {
      const none = act(doc, { type: "setNorthArrow", sheetId: id, ...off });
      expect(titleBlockNorth(plan(none))).toBeNull();
      expect(titleStripHtml({ sheet: plan(none), document: none })).not.toContain("tb-north");
      expect(pagePrintsOps(none, plan(none)).length).toBeLessThan(drawn - 200);
    }
  });

  it("goes with its Layer, and never shows on a page that is not a floor plan", () => {
    const doc = job();
    const sheet = plan(doc);
    expect(titleBlockNorth({ ...sheet, layerStates: [{ layerId: LAYER_PLAN_FURNITURE, hidden: true, locked: false }] })).toBeNull();
    const cover = doc.sections.flatMap((s) => s.sheets).find((s) => s.kind !== "plan")!;
    expect(titleBlockNorth(cover)).toBeNull();
  });

  it("leaves the plan's corner to the key plan and the bar scale", () => {
    const doc = job();
    const sheet = plan(doc);
    const column = planFurniture(doc, sheet)!.column;
    expect(column.drawing.prims.some((p) => p.tag === "northArrow")).toBe(false);
    expect(column.box.x + column.box.w).toBeGreaterThan(viewportBoxInches(sheet).w - 0.4);
  });

  it("gives an added view its own small arrow only when the view is turned, pointing where north is in it", () => {
    let doc = job();
    const id = plan(doc).id;
    doc = act(doc, { type: "enlargedPlan", sheetId: id, op: "add", id: "v2", title: "MDF (120)", crop: { xIn: 8, yIn: 4, widthIn: 4, heightIn: 2 }, paperInPerWorldIn: 24 / 11 / 48 });
    const view = () => sheetViewports(plan(doc)).find((vp) => vp.id === "v2")!;
    expect(viewNorthPrims(plan(doc), view(), 0)).toEqual([]);
    doc = act(doc, { type: "enlargedPlan", sheetId: id, op: "rotate", id: "v2", rotationDeg: 90 });
    doc = act(doc, { type: "setNorthArrow", sheetId: id, deg: 20 });
    const a = planToPaper(view(), { xIn: 10, yIn: 5 });
    const b = planToPaper(view(), { xIn: 10 + Math.sin((20 * Math.PI) / 180), yIn: 5 - Math.cos((20 * Math.PI) / 180) });
    const want = ((Math.atan2(b.xIn - a.xIn, a.yIn - b.yIn) * 180) / Math.PI + 360) % 360;
    expect(bearing(viewNorthPrims(plan(doc), view(), 0))).toBeCloseTo(want, 6);
    doc = act(doc, { type: "setNorthArrow", sheetId: id, hidden: true });
    expect(viewNorthPrims(plan(doc), view(), 0)).toEqual([]);
  });
});

describe("the corner the north arrow left", () => {
  it("is kept for the bar scale before a scale is set, so the notes don't take it and then jump", () => {
    const base = act(newProjectDocument({ name: "Room" }), { type: "createSheet", section: "B" });
    const sheet = { ...base.sections.find((s) => s.letter === "B")!.sheets[0]!, notes: null } as Sheet;
    const room = barScaleRoom(sheet)!;
    const view = viewportBoxInches(sheet);
    expect(room.xIn + room.widthIn).toBeCloseTo(view.w - 0.3, 6);
    expect(viewObstacles(base, sheet)).toContainEqual({ box: { ...room, xIn: view.x + room.xIn, yIn: view.y + room.yIn }, amount: 1, hard: true });
    // No bar scale will print there: marked not to scale, moved to another corner, or its Layer off.
    expect(barScaleRoom({ ...sheet, notToScale: true })).toBeNull();
    expect(barScaleRoom({ ...sheet, north: { deg: 0, corner: "upper-left" } })).toBeNull();
    expect(barScaleRoom({ ...sheet, layerStates: [{ layerId: LAYER_PLAN_FURNITURE, hidden: true, locked: false }] })).toBeNull();
  });
});
