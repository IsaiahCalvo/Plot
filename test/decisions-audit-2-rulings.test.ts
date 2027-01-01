import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { findHeightKind, jobMount, mountWords, withJobHeights } from "../src/document/mounting-heights.ts";
import { applyMountingHeightAction } from "../src/document/mounting-heights-actions.ts";
import { NET_W1, NET_W2, NET_W4 } from "../src/document/typical-gen/presets/net-ap.ts";
import { boundValue } from "../src/document/typical-gen/scene-bind.ts";
import { EDC_N12, EDC_N13, EDC_Q3, EDC_S1, SHORT_COPPER_POLE } from "../src/document/typical-gen/presets/camera-pole-ptz-lpr.ts";
import { LENS_X7 } from "../src/document/typical-gen/presets/lens-head.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { oneLine } from "../src/document/riser/riser-draw-links.ts";
import { riserSheets, schoolJob, withClosets } from "./riser-helpers.ts";
import { heightsList } from "../src/agent/commands-heights.ts";

/**
 * The coordinator's rulings of 2026-10-02 on the second decisions audit
 * (docs/ui/build-v4/DECISIONS-AUDIT-2.md, "Left open" and "Other things I
 * saw"): wall AP height per job, which poles get the NetWay, the real LENS
 * cabinet on the wall layouts, strobe and speaker runs on the riser, the
 * riser's top notes, and X7's barrel cord.
 */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const apOf = (spec: typeof NET_W2) => spec.parts.find((p) => p.kind === "accessPoint")!;

describe("wall AP height per job (ruling 1)", () => {
  it("lists the wall access point at 10 ft to its top by default", () => {
    const item = findHeightKind("wall access point")!;
    expect(item.kind).toBe("accessPoint");
    expect(mountWords(jobMount(undefined, "accessPoint")!, item.to)).toBe("120 in above the floor to its top");
    // The default matches what W2 draws: its top at 10'-0".
    expect(boundValue(NET_W2, "height:AP")).toBe(`10'-0"`);
  });

  it("moves W2 and W4's AP to the job's height, measured to its top; the ceiling AP stays put", () => {
    const heights = applyMountingHeightAction(undefined, { type: "setMountingHeight", kind: "accessPoint", heightIn: 132 });
    for (const spec of [NET_W2, NET_W4]) {
      const moved = withJobHeights(spec, heights);
      expect(apOf(moved).mount.heightIn).toBeCloseTo(132 - 8.66 / 2, 3);
      expect(boundValue(moved, "height:AP")).toBe(`11'-0"`);
    }
    expect(apOf(withJobHeights(NET_W1, heights)).mount).toEqual(apOf(NET_W1).mount);
  });

  it("shows in plot heights list with the Typicals that use it", () => {
    const doc = createProject({ name: "AP heights" });
    const row = (heightsList(doc) as { parts: { kind: string; height: string }[] }).parts.find((p) => p.kind === "accessPoint");
    expect(row?.height).toBe("120 in above the floor to its top");
  });
});

describe("pole cameras and the NetWay (ruling 2)", () => {
  it("short copper poles keep outdoor CAT6 in a NEMA box with surge, and say when the NetWay is needed", () => {
    for (const spec of [EDC_N12, EDC_Q3, EDC_S1]) {
      expect(spec.notes?.paragraphs).toContain(SHORT_COPPER_POLE);
      expect(spec.parts.some((p) => /NetWay/.test(p.keyText ?? ""))).toBe(false);
      expect(spec.parts.some((p) => /DTK-MRJPOE|Surge/i.test(`${p.keyText ?? ""} ${p.label}`))).toBe(true);
    }
    expect(SHORT_COPPER_POLE).toMatch(/295 ft/);
  });

  it("N13 is the NetWay pole: fiber or past 295 ft of copper; nothing says 328 ft", () => {
    expect(EDC_N13.parts.some((p) => /NetWaySP4BTWPX/.test(p.keyText ?? ""))).toBe(true);
    expect(EDC_N13.notes?.paragraphs.join(" ")).toMatch(/fiber, or by more than 295 ft of copper/);
    for (const spec of [EDC_N12, EDC_N13, EDC_Q3, EDC_S1]) expect(JSON.stringify(spec)).not.toMatch(/328 ft/);
  });
});

/** Two floors with an MDF and an IDF; the LENS IP head end and strobes dropped from the LENS Blocks. */
function lensSchool(floor1Strobes: number, floor2Strobes: number, more: (doc: PlotDocument) => PlotDocument = (d) => d): PlotDocument {
  // A new job's Blocks carry their default Typicals and cables (S1 strobes, U1 speakers, A1 buttons).
  let doc = newProjectDocument({ name: "LENS School" });
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
  doc = withClosets(doc, [{ id: "mdf", name: "MDF", floor: 1 }, { id: "idf2", name: "IDF 2", floor: 2 }]);
  const [b1, b2] = [1, 2].map((f) => doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.kind === "plan" && s.buildingFloor === f)!.id);
  const drop = (sheetId: string, blockId: string, xIn: number, yIn: number) => (doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn, yIn }));
  drop(b1!, "block-lens-ip", 9, 9);
  drop(b1!, "block-ldb", 9, 3);
  drop(b2!, "block-ldb", 9, 3);
  for (let n = 0; n < floor1Strobes; n += 1) drop(b1!, "block-st-e", 2 + n * 0.5, 5);
  for (let n = 0; n < floor2Strobes; n += 1) drop(b2!, "block-st-i", 2 + n * 0.5, 5);
  return more(doc);
}
const planSheet = (doc: PlotDocument, floor: number) => doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.kind === "plan" && s.buildingFloor === floor)!.id;

const lensBoxes = (doc: PlotDocument) =>
  wallFieldPlan(doc).gear.map((g) => ({ closet: g.closet.name, boxes: g.wall.filter((i) => i.kind === "lensHead").map((i) => `${i.tag} ${i.partNumber}`) }));

describe("LENS on the wall layouts (ruling 3)", () => {
  it("draws the real LENS IP cabinet in one closet, and one EXP beside it when the strobes pass the head end", () => {
    // 12 RECT-37: two on the head end at 80%, ten on one expansion (lens-power.ts).
    const plan = lensBoxes(lensSchool(9, 3));
    expect(plan).toEqual([{ closet: "MDF", boxes: ["LENS-1-01 LENS IP", "EXP-1-01 LENSEXP-2"] }, { closet: "IDF 2", boxes: [] }]);
    const items = wallFieldPlan(lensSchool(9, 3)).gear.flatMap((g) => g.wall);
    expect(items.some((i) => /to be confirmed/i.test(i.description))).toBe(false);
    expect(items.find((i) => i.partNumber === "LENS IP")?.description).toBe("LENS IP Head End Cabinet (Altronix-Built)");
  });

  it("adds a second EXP, not a second LENS enclosure, for the 13th strobe", () => {
    expect(lensBoxes(lensSchool(10, 3))[0]!.boxes).toEqual(["LENS-1-01 LENS IP", "EXP-1-01 LENSEXP-2", "EXP-1-02 LENSEXP-2"]);
  });

  it("needs no EXP for two strobes, and uses an EXP placed on the plan by its own tag", () => {
    expect(lensBoxes(lensSchool(2, 0))[0]!.boxes).toEqual(["LENS-1-01 LENS IP"]);
    const placed = lensSchool(9, 3, (d) => act(d, { type: "dropDevice", sheetId: planSheet(d, 1), blockId: "block-exp", xIn: 10, yIn: 9 }));
    const tag = placed.devices.find((d) => d.blockId === "block-exp")!.name;
    expect(lensBoxes(placed)[0]!.boxes).toEqual(["LENS-1-01 LENS IP", `${tag} LENSEXP-2`]);
  });
});

describe("strobe and speaker runs on the riser (ruling 4)", () => {
  const withSpeakers = (doc: PlotDocument) => {
    for (let n = 0; n < 2; n += 1) doc = act(doc, { type: "dropDevice", sheetId: planSheet(doc, 2), blockId: "block-spk", xIn: 6 + n, yIn: 6 });
    return doc;
  };

  it("sends S1 to the LENS cabinet and U1 to the amplifier, never into the patch panel", () => {
    const doc = lensSchool(3, 2, withSpeakers);
    const model = buildRiserModel(doc);
    const direct = (name: string) => model.closets.find((c) => c.closet.name === name)?.direct?.map((d) => `${d.code} -> ${d.lines.join(" ")}`);
    expect(direct("MDF")).toEqual(["(3) S1 -> LENS IP LENS-1-01"]);
    expect(direct("IDF 2")).toEqual(["(2) S1 -> To LENS IP (MDF)", "(2) U1 -> AMP"]);
    const texts = riserSheets(doc).flatMap((sheet) => riserItemsForSheet(doc, sheet)).flatMap((i) => (i.kind === "text" ? [i.text] : []));
    expect(texts.filter((t) => /^[SU]\d+H? Patch$/.test(t))).toEqual([]);
    expect(texts).toContain("A1 Patch");
    expect(texts).toContain("AMP");
  });

  it("sets two notes that meet at the top edge on one line each, so they never overlap", () => {
    expect(oneLine(["To 5th Floor", "(See C03", "for Continuation)"])).toBe("To 5th Floor (See C03)");
    expect(oneLine(["To IDF G, 1st Floor, Gym (See C04)"])).toBe("To IDF G, 1st Floor, Gym (See C04)");
    // The audit's school: seven floors over two riser Sheets, and a Gym with its own closet.
    let doc = schoolJob(7, { cameras: 4, doors: 2 });
    doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 1 });
    doc = act(doc, { type: "setSheetBuilding", sheetId: "B8", building: "Gym" });
    doc = act(doc, { type: "dropDevice", sheetId: "B8", blockId: "block-c", xIn: 3, yIn: 3 });
    doc = withClosets(doc, [1, 2, 3, 4, 5, 6, 7].map((f) => ({ id: `c${f}`, name: f === 1 ? "MDF" : `IDF ${f}`, floor: f })));
    doc = withClosets(doc, [{ id: "gym", name: "IDF G", floor: 1, building: "Gym" }]);
    const pages = riserSheets(doc).map((sheet) => riserItemsForSheet(doc, sheet).flatMap((i) => (i.kind === "text" ? [i.text] : [])));
    const both = pages.find((texts) => texts.some((t) => /^To IDF G/.test(t)) && texts.some((t) => /^To \d+(st|nd|rd|th) Floor/.test(t)));
    expect(both).toBeDefined();
    expect(both!.some((t) => /^To \d+(st|nd|rd|th) Floor \(See C\d+\)$/.test(t))).toBe(true);
    expect(both).not.toContain("for Continuation)");
  });
});

describe("X7's barrel cord (ruling 5)", () => {
  it("runs the 12 VDC cord down onto the fuse block's V4+ terminal", () => {
    const prims = generateTypical(LENS_X7).drawing.prims;
    const cord = prims.flatMap((p) => (p.t === "line" && p.tag?.startsWith("net:DCP") ? [p] : []));
    const v4 = prims.flatMap((p) => (p.t === "text" && p.s === "V4+" ? [p] : []))[0];
    expect(cord.length).toBeGreaterThan(0);
    expect(v4).toBeDefined();
    const low = (l: (typeof cord)[number]) => Math.max(l.y1, l.y2);
    const bottom = cord.reduce((m, l) => (low(l) > low(m) ? l : m));
    // It ends on the terminal: over V4+'s name, as low as the E1 conductors that land on the dialer's J1.
    expect(Math.abs(bottom.x2 - v4!.x)).toBeLessThan(0.15);
    const e1 = prims.flatMap((p) => (p.t === "line" && p.tag?.startsWith("fan:TRG") ? [Math.max(p.y1, p.y2)] : []));
    expect(low(bottom)).toBeGreaterThanOrEqual(Math.max(...e1) - 0.01);
  });
});
