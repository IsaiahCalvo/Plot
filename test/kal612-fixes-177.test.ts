import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { closetPlanOf } from "../src/document/closets.ts";
import { closetsOf } from "../src/document/links/types.ts";
import { deviceRunOn, isClosedLoop, routeLengthIn, trunkBeyondIn, type Pathway } from "../src/document/pathways.ts";
import { overSection } from "../src/document/max-run.ts";
import { scaleOfLabel } from "../src/document/scale.ts";
import { isMainCloset } from "../src/document/site-split.ts";
import { campusPart } from "../src/document/riser/riser-pages.ts";

/**
 * KAL-612 fixes 177 (blind test set 11, job 02, Worcester's four schools): pages and pathways.
 * B2: a J-hook ring drawn as one closed route sent the runs near its start the long way round (one 644 ft).
 * B1: `riser backbone add` between Grafton Street School's two buildings said ok and added nothing, as the job's
 * sites were separate; the answer's Grafton closet map (p23) backs building 1's IDF up to building 2's MDF.
 */

const pt = (xIn: number, yIn: number) => ({ xIn, yIn });
const ring = [pt(0, 0), pt(10, 0), pt(10, 4), pt(0, 4), pt(0, 0)];

describe("B2: a closed J-hook loop takes the shorter way round", () => {
  it("measures a spot near the loop's start the short way, and an open route as before", () => {
    expect(isClosedLoop(ring)).toBe(true);
    // 1 in along the top from the start: 1 in back, not 27 in round the other way.
    expect(routeLengthIn(ring, pt(1, 0.5))).toBeCloseTo(0.5 + 1, 6);
    // 1 in up the left side before the end: 1 in on, as before.
    expect(routeLengthIn(ring, pt(0.5, 1))).toBeCloseTo(0.5 + 1, 6);
    // Halfway along the top: 10 in on either side of the 28 in ring; the far corner is 14 either way.
    expect(routeLengthIn(ring, pt(10, 4))).toBeCloseTo(14, 6);
    const open = ring.slice(0, 4);
    expect(isClosedLoop(open)).toBe(false);
    expect(routeLengthIn(open, pt(0.5, 3.5))).toBeCloseTo(0.5 + 0.5, 6);
    expect(routeLengthIn(open, pt(1, 0.5))).toBeCloseTo(0.5 + 23, 6);
  });

  it("gives the cable run its short length and draws the over-limit part on the short side", () => {
    const route: Pathway = { id: "r1", kind: "jHooks", points: ring, deviceIds: ["d1"], spacingFt: 5 } as unknown as Pathway;
    const sheet = { id: "B1", pathways: [route], viewport: { underlay: null, drawingScale: "1\" = 10'-0\"" } } as never;
    const device = { id: "d1", placement: { kind: "placed", sheetId: "B1", xIn: 1, yIn: 0.5, widthIn: 0.2, heightIn: 0.2 } } as never;
    const run = deviceRunOn(sheet, device);
    // 1.5 in of paper at the Sheet's scale, and 10 ft of slack: not the 27.5 in round the ring.
    const scale = scaleOfLabel("1\" = 10'-0\"")!;
    expect(run?.lengthFt).toBe(Math.ceil(1.5 / scale / 12 + 10 - 1e-9));
    // Past 16 ft (6 ft, 0.6 in, after slack): the part over the limit is the last 0.1 in back to the start, not the ring.
    const over = overSection(route, pt(1, 0.5), 16, 1 / 120);
    expect(over).toHaveLength(2);
    expect(over[0]!.xIn).toBeCloseTo(0.9, 6);
    expect(over.at(-1)).toEqual(pt(0, 0));
  });

  it("follows a closed trunk the short way from where a branch meets it", () => {
    const trunk = { id: "t", kind: "homeRun", points: ring, deviceIds: [] } as unknown as Pathway;
    const branch = { id: "b", kind: "homeRun", points: [pt(-3, 1), pt(0, 1)], deviceIds: [] } as unknown as Pathway;
    expect(trunkBeyondIn([trunk, branch], branch)).toBeCloseTo(1, 6);
  });
});

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const closet = (name: string, building: string): PlotAction => ({ type: "addCloset", closet: { buildingFloor: 1, name, room: "", building } }) as PlotAction;

describe("B1: a backbone he adds between two buildings on separate sites", () => {
  it("stays, takes the building's first closet off main, and only those buildings draw on the campus page", async () => {
    const { buildRiserModel } = await import("../src/document/riser/riser-model.ts");
    let doc = act(newProjectDocument({ name: "Four Schools" }), closet("MDF", "School A"), { type: "setSeparateSites", on: true } as PlotAction);
    doc = act(doc, closet("MDF", "Bldg 2"), closet("IDF 1", "Bldg 1"), closet("MDF", "School C"));
    expect(closetPlanOf(doc).backbones).toHaveLength(0);
    const id = (name: string, building: string) => closetsOf(doc).find((item) => item.name === name && item.building === building)!.id;
    doc = act(doc, { type: "addBackbone", fromClosetId: id("IDF 1", "Bldg 1"), toClosetId: id("MDF", "Bldg 2") } as PlotAction);
    // A later step that touches the closets keeps it too.
    doc = act(doc, closet("IDF 2", "School C"));
    doc = parsePlot(serializePlot(doc));
    const backbones = closetPlanOf(doc).backbones;
    expect(backbones.some((item) => item.fromClosetId === id("IDF 1", "Bldg 1") && item.toClosetId === id("MDF", "Bldg 2"))).toBe(true);
    // Plot's own picks still never cross: School C's IDF 2 backs up to its own MDF.
    expect(backbones.find((item) => item.fromClosetId === id("IDF 2", "School C"))?.toClosetId).toBe(id("MDF", "School C"));
    const plan = closetPlanOf(doc);
    const main = (name: string, building: string) => isMainCloset(doc as never, plan, { id: id(name, building), building });
    expect([main("MDF", "School A"), main("MDF", "Bldg 2"), main("IDF 1", "Bldg 1"), main("MDF", "School C")]).toEqual([true, true, false, true]);
    const model = buildRiserModel(doc as never);
    expect(model.closets.filter((info) => info.main).map((info) => `${info.closet.name}, ${info.closet.building}`).sort()).toEqual(["MDF, Bldg 2", "MDF, School A", "MDF, School C"]);
    expect(campusPart(model).buildings.map((building) => building.name).sort()).toEqual(["Bldg 1", "Bldg 2"]);
  });
});
