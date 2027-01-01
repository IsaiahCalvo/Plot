import { PAGING_CABINET } from "../src/document/gear-model/school-heads.ts";
import { describe, expect, it } from "vitest";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { wallPrims } from "../src/document/wall-fields/draw-wall.ts";
import { bubbleTextOf, compactCableText } from "../src/document/tag-bubble.ts";
import { sheetBubbleIn } from "../src/document/print-devices.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { detailPages, needsFullSheet } from "../src/document/detail-sheets.ts";
import { detailItems } from "../src/document/detail-layout.ts";
import { onBoard, terminationRows } from "../src/document/panel-layout/terminals.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { opensStencil } from "../src/shell/stencil-open.ts";
import { coverageGapText } from "../src/document/range-checks.ts";
import { withClosets } from "./riser-helpers.ts";

/** Bughunt 2's left findings (docs/ui/build-v4/BUGHUNT-2.md, 12 to 17): one test each. */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const set = (doc: PlotDocument, tag: string, field: string, value: string): PlotDocument =>
  act(doc, { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: field as never, value } as PlotAction);

/** The plan school: MDF on floor 1 with the LENS, paging and clock head ends; IDF 2 upstairs with its own field Devices. */
function school(): PlotDocument {
  let doc = newProjectDocument({ name: "Plan School" });
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
  doc = withClosets(doc, [{ id: "mdf", name: "MDF", floor: 1 }, { id: "idf2", name: "IDF 2", floor: 2 }]);
  const plan = (f: number) => doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.kind === "plan" && s.buildingFloor === f)!.id;
  const drop = (floor: number, blockId: string, xIn: number, yIn: number) => (doc = act(doc, { type: "dropDevice", sheetId: plan(floor), blockId, xIn, yIn }));
  for (const blockId of ["block-lens-ip", "block-amp", "block-pa", "block-mc"]) drop(1, blockId, 20, 2 + doc.devices.length);
  for (let n = 0; n < 3; n += 1) drop(1, "block-st-i", 2 + n, 10);
  for (let n = 0; n < 2; n += 1) drop(2, "block-st-e", 2 + n, 10);
  drop(1, "block-ldb", 3, 12);
  drop(1, "block-ldb", 5, 12);
  for (let n = 0; n < 3; n += 1) drop(1, "block-spk", 2 + n, 14);
  for (let n = 0; n < 2; n += 1) drop(2, "block-spk", 2 + n, 14);
  return doc;
}

/** The school with every speaker in zone 1, which AMP-1-01 in the MDF feeds. */
function zonedSchool(): PlotDocument {
  let doc = set(school(), "AMP-1-01", "zone", "1");
  for (const d of doc.devices.filter((x) => x.name.startsWith("SPK"))) doc = set(doc, d.name, "zone", "1 Halls");
  return doc;
}

describe("the riser draws LENS, paging and clock head ends in their closet (finding 12)", () => {
  const model = buildRiserModel(school());
  const mdf = model.closets.find((c) => c.closet.name === "MDF")!;

  it("never draws them as field branches with no cable", () => {
    const tags = model.groups.flatMap((g) => g.tags.split(", "));
    for (const tag of ["LENS-1-01", "AMP-1-01", "PA-1-01", "MC-1-01"]) expect(tags).not.toContain(tag);
    expect(model.groups.filter((g) => g.missing).map((g) => g.label)).toEqual([]);
  });

  it("names the LENS cabinet the strobes land on, and lists the paging adapter and master clock in the MDF", () => {
    expect(mdf.direct?.map((d) => `${d.code} -> ${d.lines.join(" ")}`)).toEqual(["(3) S1 -> LENS IP LENS-1-01", "(3) U1 -> AMP-1-01"]);
    expect(mdf.headEnd.map((h) => h.name)).toEqual(["PA-1-01", "MC-1-01"]);
  });

  it("groups the buttons as lockdown buttons, on their own CAT6 runs", () => {
    const buttons = model.groups.find((g) => g.tags.startsWith("LDB"))!;
    expect(buttons.head).toBe("To Lockdown Buttons (Typ. of 2):");
    expect(buttons.codeText).toBe("A1 (Typ.)");
    expect(buttons.closetId).toBe("mdf");
  });
});

describe("speaker lines run to the AMP that feeds their zone (finding 13)", () => {
  // Amplifiers and telephone interfaces only: the PA paging cabinet hangs on the wall too since decisions audit 3, but it is no amplifier.
  const amps = (doc: PlotDocument) => Object.fromEntries(wallFieldPlan(doc).gear.map((g) => [g.closet.name, g.wall.filter((i) => i.kind === "pagingHead" && i.id !== PAGING_CABINET.id).map((i) => i.tag)]));
  const u1 = (doc: PlotDocument) => Object.fromEntries(wallFieldPlan(doc).gear.map((g) => [g.closet.name, g.runs.find((r) => r.code === "U1")?.count ?? 0]));

  it("gives IDF 2 no amplifier when the MDF's AMP-1-01 feeds its speakers", () => {
    const doc = zonedSchool();
    // The AMP is a Nyquist NQ-A4060-G2 (V18, ruling 2026-10-03): no UTI1 telephone interface beside it (decisions audit 3).
    // AMP-1-01 rides in the MDF head end's spare space, as the BOM buys it (Saddle River gap 13): no cabinet of its own.
    expect(amps(doc)).toEqual({ MDF: [], "IDF 2": [] });
    // The two IDF 2 speakers come to the MDF. The head end's own 70 V lines are its speakers' lines, never counted twice (bughunt 19).
    // They loop on their zone's line, so one line comes into the MDF for the zone (look pass 11, Fort Lee G01:
    // the wall counted one U1 per speaker where the riser and the Bill of Materials count one per zone).
    // The zone is on two floors, so it brings a line into each: the riser and the Cable Schedule say two (KAL-1016).
    expect(u1(doc)).toEqual({ MDF: 2, "IDF 2": 0 });
    expect(cableRunsOf(doc as never).filter((r) => r.code === "U1" && r.to.startsWith("AMP-1-01"))).toHaveLength(2);
    const head = wallFieldPlan(doc).gear[0]!.wall.find((i) => i.id === PAGING_CABINET.id)!;
    expect(head.description).toContain("with amplifier AMP-1-01 (NQ-A4060-G2) in its spare space");
    const fed = new Set(doc.devices.filter((d) => d.fields?.zone && d.name.startsWith("SPK")).map((d) => d.name));
    expect(head.lands.filter((l) => fed.has(l.tag))).toHaveLength(5);
  });

  it("still adds a closet amplifier for speakers no AMP feeds", () => {
    expect(amps(school())["IDF 2"]).toEqual(["UTI-2-01", "AMP-2-01"]);
  });

  it("points the IDF's speaker feed at the AMP in the MDF on the riser", () => {
    const idf = buildRiserModel(zonedSchool()).closets.find((c) => c.closet.name === "IDF 2")!;
    expect(idf.direct?.map((d) => `${d.code} -> ${d.lines.join(" ")}`)).toContain("(1) U1 -> To AMP-1-01 (MDF)"); // one looped line for the zone's two speakers up here, not a home run each
  });
});

/** One plan Sheet: a Verkada A6 door (reader), an ACP, and an A9 intercom door when asked. */
function doorJob(intercom: boolean): PlotDocument {
  let doc = newProjectDocument({ name: "Doors" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  const drop = (blockId: string, xIn: number, yIn: number) => (doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn, yIn }));
  drop("block-cr", 4, 4);
  drop("block-cr", 6, 4);
  drop("block-acp", 8, 4);
  if (intercom) drop("block-ic", 12, 4);
  return doc;
}

describe("a long cable list keeps the bubbles their normal size (finding 14)", () => {
  it("prints A9's intercom as A1,L, its door parts as the composite", () => {
    const doc = doorJob(true);
    const ic = doc.devices.find((d) => d.name.startsWith("IC"))!;
    expect(bubbleTextOf(doc, ic).cable).toBe("A1,L");
    const placed = (d: PlotDocument) => d.devices.filter((x) => x.placement.kind === "placed");
    // The Sheet's size is what most tags need (Schneider fidelity, round 3), so one more tag may move it a hair, never by the list.
    expect(sheetBubbleIn(doc, placed(doc))!).toBeLessThanOrEqual(sheetBubbleIn(doorJob(false), placed(doorJob(false)))! * 1.05);
  });
  it("leaves three codes or fewer as they are, and counts the rest of a long list", () => {
    const types = builtinTypicalsLibrary().cableTypes;
    expect(compactCableText("A1,U1,U3", types)).toBe("A1,U1,U3");
    expect(compactCableText("L,D1,E1", types)).toBe("L,D1,E1");
    expect(compactCableText("N1,A1,A4,U1", types)).toBe("N1+3");
  });
});

describe("V17 gets a Sheet of its own, the full width (finding 15)", () => {
  const typicals = builtinTypicalsLibrary().typicals;
  const byId = (id: string) => typicals.find((t) => t.id === id)!;
  it("cuts V17 onto its own page, and narrow paging details share a Sheet only while their words hold 4.5 pt", () => {
    const [v10, v11, v17] = [byId("lib-av-v10"), byId("lib-av-v11"), byId("lib-av-v17")];
    expect(needsFullSheet(v17, 2)).toBe(true);
    expect(needsFullSheet(v10, 2)).toBe(false);
    // V10 and V11 side by side printed 4.36 pt body words on 11x17, under the 4.5 pt floor: each takes a Sheet (Nov 10).
    expect(detailPages([v10, v11, v17], 2).map((page) => page.map((t) => t.id))).toEqual([["lib-av-v10"], ["lib-av-v11"], ["lib-av-v17"]]);
  });
  it("prints V17 across the whole Sheet at the size other details print", () => {
    const scale = (id: string, columns: number) => detailItems({ typicals: [byId(id)], cableTypes: [], columns, w: 33, h: 21 }).find((i) => i.kind === "generated")!;
    const v17 = scale("lib-av-v17", 1);
    const v10 = scale("lib-av-v10", 2);
    expect(v17.kind === "generated" && v10.kind === "generated" && v17.scale / v10.scale).toBeGreaterThan(0.85);
  });
});

describe("the UTI's tag prints clear of the boxes (finding 16)", () => {
  it("sets every short box's words where no other box is", () => {
    const gear = wallFieldPlan(school()).gear.find((g) => g.closet.name === "IDF 2")!;
    const prims = wallPrims(gear, () => undefined);
    const boxes = prims.flatMap((p) => (p.t === "rect" && /^gear:/.test(p.tag ?? "") ? [p] : []));
    const words = prims.flatMap((p) => (p.t === "text" && p.tag === "gearWords" ? [p] : []));
    const uti = words.find((w) => /^UTI-/.test(w.s))!;
    expect(uti).toBeDefined();
    for (const w of words) {
      const inside = boxes.filter((b) => w.x > b.x - 1e-6 && w.x < b.x + b.w && w.y > b.y && w.y - 0.07 < b.y + b.h);
      // A word inside a box is that box's own words; a short box's words sit in no box at all.
      expect(inside.length, w.s).toBeLessThanOrEqual(1);
    }
    const utiBox = boxes.find((b) => b.tag === "gear:head:UTI-2-01")!;
    const others = boxes.filter((b) => b !== utiBox);
    expect(others.some((b) => uti.x >= b.x && uti.x <= b.x + b.w && uti.y >= b.y && uti.y - 0.07 <= b.y + b.h)).toBe(false);
  });
});

describe("Verkada terminations name the board's own terminal (finding 17)", () => {
  it("prints 12V+ (AUX) on an AC43, never the AC12's header", () => {
    const build = panelJob(doorJob(false)).builds[0]!;
    const landing = build.landings.find((l) => l.board)!;
    expect(landing.board!.product.model).toBe("AC43");
    const panel = terminationRows(landing).map((r) => r.panel);
    expect(panel.some((p) => /AC12/.test(p))).toBe(false);
    expect(panel).toContain("12V+ (AUX)");
  });
  it("names each board's REX supply", () => {
    expect(onBoard("12V+ (AUX; AC12: 12V Out +)", "AC12")).toBe("12V Out +");
    expect(onBoard("12V- (AUX; AC12: 12V Out -)", "AC62")).toBe("12V- (AUX1)");
    expect(onBoard("12V+ (AUX; AC12: 12V Out +)", undefined)).toBe("12V+ (AUX; AC12: 12V Out +)");
  });
});

describe("the Blocks open only on plan Sheets (finding 17)", () => {
  it("opens on a new plan Sheet, not on a wall or panel layout", () => {
    const doc = newProjectDocument({ name: "Blocks" });
    const plan = doc.sections.find((s) => s.letter === "B")!.sheets[0]!;
    expect(opensStencil(doc, plan)).toBe(true);
    expect(opensStencil(doc, { ...plan, id: "G1", kind: "detail" })).toBe(false);
    expect(opensStencil(doc, { ...plan, id: "C1", kind: "riser" })).toBe(false);
  });
});

describe("the coverage line names whose reach it is (finding 17)", () => {
  it("says the gateway's reach in plain words", () => {
    const text = coverageGapText({ kind: "lockOut", lock: "CR-1-02", gateway: "WAP-1-01", feet: 78, reachFt: 60 });
    expect(text).toBe("Lock CR-1-02 is 78 ft from its nearest gateway, WAP-1-01, which reaches only 60 ft.");
  });
});
