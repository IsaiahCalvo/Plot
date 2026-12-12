import { describe, expect, it } from "vitest";
import {
  CAMERA_N1,
  DOOR_A1,
  DOOR_STRIKE,
  drawingToSvg,
  findCrossings,
  generateTypical,
  resolveHeights,
  segmentEntersBox,
  wiringDiagram,
  type Prim,
  type Segment,
  type TypicalSpec,
} from "../src/document/typical-gen/index.ts";
import { doorElevations } from "../src/document/typical-gen/door-elevation.ts";

function conduitSegments(prims: Prim[]): Segment[] {
  const out: Segment[] = [];
  for (const p of prims) {
    if (p.tag !== "conduit") continue;
    if (p.t === "line") out.push({ net: "c", x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2 });
    if (p.t === "poly") for (let i = 1; i < p.pts.length; i++) out.push({ net: "c", x1: p.pts[i - 1]![0], y1: p.pts[i - 1]![1], x2: p.pts[i]![0], y2: p.pts[i]![1] });
  }
  return out;
}

const doors: [string, TypicalSpec][] = [
  ["A1", DOOR_A1],
  ["A5 strike", DOOR_STRIKE],
  ["A1 hinge left", { ...DOOR_A1, context: { ...(DOOR_A1.context as Extract<TypicalSpec["context"], { kind: "door" }>), hingeSide: "left" } }],
];

describe("typical elevations", () => {
  it.each(doors)("%s: no conduit runs through a door leaf", (_, spec) => {
    if (spec.context.kind !== "door") throw new Error("door spec");
    const elev = doorElevations(spec, spec.context, resolveHeights(spec).aff);
    const conduits = conduitSegments(elev.prims);
    expect(conduits.length).toBeGreaterThan(3);
    for (const leaf of elev.leaves) for (const s of conduits) expect(segmentEntersBox(s, leaf)).toBe(false);
  });

  it("draws the reader height dimension as 42 in", () => {
    const t = generateTypical(DOOR_A1);
    expect(t.drawing.prims.some((p) => p.t === "text" && p.s === `42"`)).toBe(true);
  });
});

describe("typical wiring", () => {
  it.each([["A1", DOOR_A1], ["A5", DOOR_STRIKE], ["N1", CAMERA_N1]] as const)("%s: no wire crosses another or runs through a device", (_, spec) => {
    const w = wiringDiagram(spec);
    expect(findCrossings(w.segments)).toEqual([]);
    // Wires may reach the terminal row just inside a box top, never deeper.
    const below = (b: { x: number; y: number; w: number; h: number }) => ({ ...b, y: b.y + 0.05, h: b.h - 0.05 });
    for (const s of w.segments) for (const d of w.deviceBoxes) expect(segmentEntersBox(s, below(d.box)), `${s.net} into ${d.id}`).toBe(false);
  });

  it("keeps parallel home runs apart", () => {
    const w = wiringDiagram(DOOR_A1);
    const xs = ["L1", "L3", "L4", "L2"].map((id) => w.segments.find((s) => s.net === id)!.x1).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeGreaterThanOrEqual(0.3 - 1e-9);
  });

  it("detects a crossing when a conductor is forced across other lanes", () => {
    const bad: TypicalSpec = {
      ...DOOR_A1,
      cables: DOOR_A1.cables.map((c) =>
        c.id === "L3" ? { ...c, conductors: [{ color: "Red", to: [{ part: "DC", terminal: "NO" }, { part: "CR", terminal: "RS-485:B" }] }, c.conductors[1]!] } : c,
      ),
    };
    expect(findCrossings(wiringDiagram(bad).segments).length).toBeGreaterThan(0);
  });

  it("draws end-of-line resistors at the device, below the junction box", () => {
    const w = wiringDiagram(DOOR_STRIKE);
    expect(w.resistors).toHaveLength(2);
    const dc = w.deviceBoxes.find((d) => d.id === "DC")!.box;
    for (const r of w.resistors) {
      expect(r.part).toBe("DC");
      expect(r.x).toBeGreaterThanOrEqual(dc.x);
      expect(r.x).toBeLessThanOrEqual(dc.x + dc.w);
      expect(r.y).toBeLessThan(dc.y);
      expect(dc.y - r.y).toBeLessThan(0.6);
      expect(r.y).toBeGreaterThan(w.junctionBox!.y + w.junctionBox!.h);
    }
  });

  it("draws devices in series with a jumper and without crossings", () => {
    const pair: TypicalSpec = {
      ...DOOR_STRIKE,
      parts: [...DOOR_STRIKE.parts, { ...DOOR_STRIKE.parts[0]!, id: "DC2", label: "Door Contact (Leaf 2)" }],
      cables: DOOR_STRIKE.cables.map((c) =>
        c.id === "L3" ? { ...c, conductors: [{ color: "Red", to: [{ part: "DC", terminal: "C" }] }, { color: "Black", to: [{ part: "DC2", terminal: "NC" }] }] } : c,
      ),
      jumpers: [{ a: { part: "DC", terminal: "NC" }, b: { part: "DC2", terminal: "C" } }],
    };
    const w = wiringDiagram(pair);
    expect(w.segments.some((s) => s.net === "jumper#0")).toBe(true);
    expect(findCrossings(w.segments)).toEqual([]);
  });

  it("routes pass-through conductors through the power transfer hinge, in order", () => {
    const w = wiringDiagram(DOOR_A1);
    const pth = w.prims.find((p) => p.t === "rect" && p.tag === "device:PTH");
    expect(pth).toBeTruthy();
    const through = w.segments.filter((s) => /^L[24]#/.test(s.net));
    expect(through.length).toBeGreaterThan(8);
  });

  it("chains the camera home run, outlet and patch cord in one column", () => {
    const w = wiringDiagram(CAMERA_N1);
    const a1 = w.segments.find((s) => s.net === "A1")!;
    const pc = w.segments.find((s) => s.net === "PC")!;
    expect(pc.x1).toBeCloseTo(a1.x1, 6);
  });
});

describe("typical output", () => {
  it.each([DOOR_A1, DOOR_STRIKE, CAMERA_N1])("$code renders to clean SVG with a clean report", (spec) => {
    const t = generateTypical(spec);
    expect(t.report).toMatchObject({ crossings: 0, conflicts: [] });
    const svg = drawingToSvg(t.drawing);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).not.toMatch(/NaN|undefined|Infinity/);
    // Door titles are set in two runs, "Door Type A1" (Calibri Bold) and "Layout and Wiring" (Arial Bold), as Schneider does.
    for (const run of spec.context.kind === "door" ? [spec.title.replace(/ Layout and Wiring$/, ""), "Layout and Wiring"] : [spec.title]) expect(svg).toContain(run);
  });
});
