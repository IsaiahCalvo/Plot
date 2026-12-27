import { describe, expect, it } from "vitest";
import { TEXT } from "../src/document/typical-gen/geometry.ts";
import { BUBBLE_WORD_STROKE_PT, bubbleDiameterIn, bubbleWordsOf, tagsOnPlan } from "../src/document/tag-bubble.ts";
import { northDegOf, planFurniture, titleBlockNorth } from "../src/document/plan-furniture.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { codeLabel } from "../src/document/riser/riser-box.ts";
import { detailColumnsOf, typicalsOnDetailSheet } from "../src/document/detail-sheets.ts";
import { wrap } from "../src/document/front-layout-kit.ts";
import { minusSign } from "../src/document/panel-layout/draw-wiring.ts";
import { FRONT_TITLES } from "../src/document/front-sheets.ts";
import { riserKindTitle } from "../src/document/riser/riser-pages.ts";
import { edcArt } from "../src/sheet/figures-edc.ts";
import { act as riserAct, schoolJob as riserJob, withClosets } from "./riser-helpers.ts";
import { wallColumnsOnSheet, wallSheetItems } from "../src/document/wall-fields/sheets.ts";
import { WALL_MAX_SCALE } from "../src/document/wall-fields/layout.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { panelPageDrawing, panelPages } from "../src/document/panel-layout/pages.ts";
import { schoolJob, act } from "./wall-fields-job.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

const library = builtinTypicalsLibrary();
const lib = (id: string) => library.typicals.find((t) => t.id === id)!;

/** Schneider fidelity, round 2 (docs/ui/build-v4/SCHNEIDER-FIDELITY.md, the ranked list). */

const g = (doc: ReturnType<typeof schoolJob>) => doc.sections.find((s) => s.letter === "G")!;

describe("wall layouts fill the Sheet", () => {
  it("give one closet a Sheet, its words near 9 pt, the wall as tall as the Sheet allows", () => {
    const doc = schoolJob({ floor2Cameras: 3 });
    const sheet = g(doc).sheets[1]!;
    expect(wallColumnsOnSheet(doc, sheet)).toHaveLength(2);
    const w = 32.6, h = 21.4;
    const drawn = wallSheetItems(doc, sheet, w, h).filter((i) => i.kind === "generated");
    const scale = drawn[0]!.kind === "generated" ? drawn[0]!.scale : 0;
    // Before: four columns at about 5 pt body words (scale near 1).
    expect(scale * TEXT.body).toBeGreaterThan(7.5);
    expect(scale).toBeLessThanOrEqual(WALL_MAX_SCALE + 1e-9);
    for (const item of drawn) {
      if (item.kind !== "generated") continue;
      const box = item.column.box;
      expect(item.x + box.w * item.scale).toBeLessThanOrEqual(w + 1e-6);
      expect(item.y + box.h * item.scale).toBeLessThanOrEqual(h + 1e-6);
    }
    const tallest = Math.max(...drawn.map((i) => (i.kind === "generated" ? i.y + i.column.box.h * i.scale : 0)));
    expect(tallest).toBeGreaterThan(h * 0.6);
  });
});

describe("panel layouts fill the Sheet", () => {
  it("draw the enclosure down the page, not in its top half", () => {
    let doc = act(newProjectDocument({ name: "Doors" }), { type: "copyLibraryTypical", typical: lib("lib-door-a1"), cableTypes: library.cableTypes, id: "t-a1" });
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    for (const [blockId, x] of [["block-cr", 4], ["block-cr", 6], ["block-cr", 7], ["block-acp", 8]] as const) doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn: x, yIn: 4 });
    doc = act(doc, { type: "setDeviceTypical", deviceIds: doc.devices.filter((d) => d.blockId === "block-cr").map((d) => d.id), value: { kind: "ref", typicalId: "t-a1" } });
    const job = panelJob(doc as never);
    const page = panelPages(job, () => "L01", 21.4).find((p) => p.kind === "type")!;
    const prims = panelPageDrawing(job, page, 32.6, 21.4, () => "L01").prims;
    const ys = prims.flatMap((p) => (p.t === "rect" ? [p.y + p.h] : []));
    expect(Math.max(...ys)).toBeGreaterThan(21.4 * 0.6);
    // Every word stays on the page.
    for (const p of prims) if (p.t === "text") expect(p.y).toBeLessThan(21.4);
  });
});

describe("head-end gear on a plan", () => {
  it("prints its boxed symbol with no bubble, as Schneider's ACP and RACK boxes (SE-011 SEC-B06)", () => {
    const doc = schoolJob({ floor2Cameras: 3 });
    const acp = doc.devices.find((d) => d.blockId === "block-acp")!;
    expect(tagsOnPlan(doc, acp)).toBe(false);
    const sw2 = doc.devices.filter((d) => d.blockId === "block-sw")[1]!;
    expect(tagsOnPlan(doc, sw2)).toBe(false);
    // A field Device keeps its split bubble.
    const camera = doc.devices.find((d) => d.blockId === "block-c")!;
    expect(tagsOnPlan(doc, camera)).toBe(true);
    expect(JSON.stringify(bubbleWordsOf(doc, acp))).not.toContain("See");
  });

  it("prints the bubble once he sets its tag by hand (South Amboy's MDF, look pass 2)", () => {
    const doc = schoolJob({ floor2Cameras: 3 });
    const acp = doc.devices.find((d) => d.blockId === "block-acp")!;
    const moved = act(doc, { type: "setDeviceTag", deviceIds: [acp.id], at: { dxIn: 0.9, dyIn: 0.9 } });
    expect(tagsOnPlan(moved, moved.devices.find((d) => d.id === acp.id)!)).toBe(true);
  });
});

describe("head-end gear whose symbol carries no letters", () => {
  it("keeps a name bubble with no Typical and no cable: nothing else on the plan names it (CPC EXP-1-01, look pass 5)", () => {
    const base = schoolJob({ floor2Cameras: 3 });
    const sheetId = base.devices.find((d) => d.blockId === "block-acp")!.placement.kind === "placed" ? (base.devices.find((d) => d.blockId === "block-acp")!.placement as { sheetId: string }).sheetId : "B1";
    let doc = act(base, { type: "dropDevice", sheetId, blockId: "block-exp", xIn: 9, yIn: 9 });
    doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-amp", xIn: 10, yIn: 9 });
    const strip = (blockId: string) => {
      const device = doc.devices.find((d) => d.blockId === blockId)!;
      const { typical: _t, cable: _c, ...bare } = device as typeof device & { typical?: unknown; cable?: unknown };
      return bare as typeof device;
    };
    // The LENS cabinet is a picture: without a bubble it is an unnamed symbol.
    expect(tagsOnPlan(doc, strip("block-exp"))).toBe(true);
    // The amplifier's box says AMP: no bubble, as the ACP.
    expect(tagsOnPlan(doc, strip("block-amp"))).toBe(false);
  });
});

describe("plan sheet furniture", () => {
  const plans = () => act(newProjectDocument({ name: "Furniture" }), { type: "createSheet", section: "B" });
  const bSheets = (doc: ReturnType<typeof plans>) => doc.sections.find((s) => s.letter === "B")!.sheets;

  it("prints a north arrow that turns with the plan, and a key plan once a floor takes two Sheets", () => {
    let doc = plans();
    const [b1, b2] = bSheets(doc);
    // Two Sheets of floor 1: each gets a key plan with itself hatched.
    const first = planFurniture(doc, b1!)!;
    const tags = first.column.drawing.prims.map((p) => p.tag);
    // The arrow stands in the title block (KAL-1019), not over the drawing.
    expect(tags).not.toContain("northArrow");
    expect(titleBlockNorth(b1!)!.prims.map((p) => p.tag)).toContain("northArrow");
    expect(tags).toContain("keyHatch");
    expect(first.column.drawing.prims.flatMap((p) => (p.t === "text" && p.tag === "keyNumber" ? [p.s] : []))).toEqual(["B01", "B02"]);
    doc = act(doc, { type: "setSheetBuildingFloor", sheetId: b2!.id, buildingFloor: 2 });
    expect(planFurniture(doc, bSheets(doc)[0]!)).toBeNull();
    // Turned 90 degrees, the tip points right of the ring's center.
    doc = act(doc, { type: "setNorthArrow", sheetId: b1!.id, deg: 90 });
    const prims = titleBlockNorth(bSheets(doc)[0]!)!.prims;
    const ring = prims.find((p) => p.tag === "northRing")!;
    const dart = prims.find((p) => p.tag === "northArrow")!;
    if (ring.t !== "circle" || dart.t !== "poly") throw new Error("no arrow");
    expect(dart.pts[0]![0]).toBeGreaterThan(ring.cx + 0.3);
    doc = act(doc, { type: "setNorthArrow", sheetId: b1!.id, hidden: true });
    expect(titleBlockNorth(bSheets(doc)[0]!)).toBeNull();
    expect(planFurniture(doc, bSheets(doc)[0]!)).toBeNull();
    expect(northDegOf(bSheets(doc)[0]!)).toBeNull();
  });

  it("puts general notes in the upper right of the drawing area, as Schneider's plans carry them", () => {
    let doc = plans();
    // A new floor plan starts with them; deleted, `plot sheet notes` puts them back.
    expect(bSheets(doc)[0]!.notes!.notes).toHaveLength(3);
    doc = act(doc, { type: "removeNotes", sheetId: bSheets(doc)[0]!.id });
    expect(bSheets(doc)[0]!.notes).toBeNull();
    doc = act(doc, { type: "addGeneralNotes", sheetId: bSheets(doc)[0]!.id });
    const sheet = bSheets(doc)[0]!;
    const view = viewportBoxInches(sheet);
    expect(sheet.notes!.notes).toHaveLength(3);
    expect(sheet.notes!.yIn).toBeLessThan(view.y + 0.5);
    expect(sheet.notes!.xIn + sheet.notes!.widthIn).toBeGreaterThan(view.x + view.w - 0.5);
  });
});

describe("the riser", () => {
  it("leaves wireless clocks off, and sets every cable callout in bold", () => {
    let doc = riserJob(1, { cameras: 2, doors: 0 });
    doc = withClosets(doc, [{ id: "mdf", name: "MDF", floor: 1, room: "120" }]);
    doc = riserAct(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-cw", xIn: 9, yIn: 3 });
    doc = riserAct(doc, { type: "setDeviceCable", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "none" } });
    const model = buildRiserModel(doc as never);
    expect(model.groups.map((g) => g.codeText).join(" ")).not.toMatch(/No cable/);
    expect(model.groups.some((g) => g.deviceIds.includes(doc.devices.at(-1)!.id))).toBe(false);
    const label = codeLabel({ x: (v: number) => v, pt: (v: number) => v } as never, 0, 0, "A1 (Typ.)", "left", { kind: "closet", id: "mdf" } as never);
    expect(label.some((item) => "bold" in item && item.bold === true)).toBe(true);
  });
});

describe("detail sheets", () => {
  it("give the last page of a kind its width: one detail is centered, not in the first of three columns", () => {
    let doc = newProjectDocument({ name: "Doors" });
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    ["lib-door-a1", "lib-door-a2", "lib-door-a5"].forEach((id, k) => {
      doc = act(doc, { type: "copyLibraryTypical", typical: lib(id), cableTypes: library.cableTypes, id: `t-${k}` });
      doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-cr", xIn: 3 + k, yIn: 4 });
      doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: `t-${k}` } });
    });
    const sheets = doc.sections.find((s) => s.letter === "L")!.sheets.filter((s) => s.kind === "detail");
    // A1 and A2 share L01 at Schneider's 5.04 pt; a third would print under it, so A5 starts L02 (UI audit 21).
    expect(sheets.map((s) => typicalsOnDetailSheet(doc as never, s).length)).toEqual([2, 1]);
    expect(detailColumnsOf(doc as never, sheets[0]!)).toBe(2);
    expect(detailColumnsOf(doc as never, sheets[1]!)).toBe(1);
  });
});

describe("the Legend", () => {
  it("runs a long part number on to the next line whole, never 2413009...", () => {
    const lines = wrap("24130091000", 0.5, 12);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join("")).toBe("24130091000");
    expect(lines.join(" ")).not.toMatch(/\.\.\./);
  });

  it("boxes the switch as SW, not IDF (a room, not the gear)", () => {
    expect(edcArt("switch", false, "")).toBe(edcArt("switch", false, "SW"));
    expect(edcArt("switch", false, "")).not.toBe(edcArt("switch", false, "IDF"));
  });
});

describe("small words", () => {
  it("print a terminal's minus as one sign, never a hyphen beside an en dash", () => {
    expect(minusSign("Reader 1 D0/DAT/TR-")).toBe("Reader 1 D0/DAT/TR–");
    expect(minusSign("Card Reader Power –")).toBe("Card Reader Power –");
    expect(minusSign("LPS1-1-01 Output 1 NO")).toBe("LPS1-1-01 Output 1 NO");
  });

  it("title the cover and the riser as SE-011 does", () => {
    expect(FRONT_TITLES.cover).toBe("Cover Page");
    expect(riserKindTitle({ hidden: [] })).toBe("Security Systems Riser");
  });
});

describe("bubble words", () => {
  it("print about a quarter of the circle, in a medium weight", () => {
    expect(BUBBLE_WORD_STROKE_PT).toBeGreaterThan(0);
    const d = bubbleDiameterIn(9) * 72;
    // Schneider's B02: 6.29 pt words in a 27 pt ring, 23 percent; Plot's floor is 6.19 in 27.5 (UI audit 21).
    expect(9 / d).toBeGreaterThanOrEqual(0.22);
    expect(9 / d).toBeLessThanOrEqual(0.25);
  });
});
