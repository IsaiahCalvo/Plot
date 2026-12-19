import { describe, expect, it } from "vitest";
import {
  CAMERA_N1,
  DOOR_A1,
  DOOR_STRIKE,
  drawingToSvg,
  findCollisions,
  generateTypical,
  withDoorSize,
  withWiegandReader,
  type Drawing,
  type Prim,
  type TypicalSpec,
} from "../src/document/typical-gen/index.ts";
import { planWiring } from "../src/document/typical-gen/wiring-layout.ts";
import { SE } from "../src/document/typical-gen/se011.ts";

/** Isaiah's 2026-10-01 review round: collisions, label boxes, captions, camera art, door size, L4. */

const PT = 1 / 72;
const GENERIC_N1: TypicalSpec = { ...CAMERA_N1, scene: undefined };
const TYPICALS: [string, TypicalSpec][] = [
  ["A1", DOOR_A1],
  ["A1 Wiegand", withWiegandReader(DOOR_A1)],
  ["A1 42 x 96", withDoorSize(DOOR_A1, 42, 96, 120)],
  ["N1", CAMERA_N1],
  ["A5", DOOR_STRIKE],
];

describe("collision checker", () => {
  it.each(TYPICALS)("%s: no text on text or lines, no label box on a boundary or wire, no wire on wire", (_, spec) => {
    expect(findCollisions(generateTypical(spec).drawing)).toEqual([]);
  });

  const page = (prims: Prim[]): Drawing => ({ width: 3, height: 3, prims });
  it("catches words on a line, words on words, a label box on the dashed box, and wires on top of each other", () => {
    const words: Prim = { t: "text", x: 1, y: 1, s: "Card Reader", size: 6 };
    expect(findCollisions(page([words, { t: "line", x1: 1.1, y1: 0.9, x2: 1.1, y2: 1.2, w: 0.25 }]))[0]?.kind).toBe("text/line");
    expect(findCollisions(page([words, { ...words, x: 1.05 }]))[0]?.kind).toBe("text/text");
    const label: Prim = { t: "rect", x: 1, y: 0.5, w: 6.75 * PT, h: 45 * PT, sw: 0.25, fill: "#fff", tag: "labelBox" };
    const jb: Prim = { t: "rect", x: 0.5, y: 0.5 + 45 * PT, w: 2, h: 1, sw: 0.25, dash: [1.75, 1.25] };
    expect(findCollisions(page([label, jb])).map((c) => c.kind)).toContain("label/boundary");
    const a: Prim = { t: "line", x1: 2, y1: 0, x2: 2, y2: 1, w: 0.25, tag: "net:L1#0" };
    const b: Prim = { t: "line", x1: 2, y1: 0.5, x2: 2, y2: 1.5, w: 0.25, tag: "net:L3#0" };
    expect(findCollisions(page([a, b])).map((c) => c.kind)).toContain("wire/wire");
  });
});

describe("cable label boxes", () => {
  // N1 through the generic generator (its sheet is a lifted scene now; 550 Madison and Galaxy still draw this way).
  it.each([["A1", DOOR_A1], ["N1", GENERIC_N1]] as const)("%s: every box is the same size and 4.5 pt or more above the junction box", (_, spec) => {
    const t = generateTypical(spec);
    const boxes = t.drawing.prims.filter((p) => p.tag === "labelBox");
    const jb = t.drawing.prims.find((p) => p.tag === "junctionBox");
    if (jb?.t !== "rect") throw new Error("no junction box");
    const heights = new Set<string>();
    for (const b of boxes) {
      if (b.t !== "path" && b.t !== "rect") throw new Error(b.t);
      const ys = b.t === "rect" ? [b.y, b.y + b.h] : b.segs.flatMap((s) => (s.length > 2 ? [s[2] as number] : []));
      heights.add(((Math.max(...ys) - Math.min(...ys)) / PT).toFixed(2));
      expect(jb.y - Math.max(...ys)).toBeGreaterThanOrEqual(4.5 * PT - 1e-6);
    }
    expect(boxes.length).toBe(spec.cables.filter((c) => c.label).length);
    expect([...heights]).toEqual([spec === GENERIC_N1 ? "36.00" : "40.50"]);
  });
});

describe("elevations", () => {
  it("captions read Entry (Unsecured Side) and Exit (Secured Side), each on one line", () => {
    const caps = generateTypical(DOOR_A1).drawing.prims.filter((p) => p.tag === "caption" && p.t === "text" && /Side/.test(p.s));
    expect(caps.map((p) => (p.t === "text" ? p.s : ""))).toEqual(["Entry (Unsecured Side)", "Exit (Secured Side)"]);
  });

  it.each([[36, 84], [42, 96]])("a %i x %i in door draws the leaf 72 pt tall and the 42 in reader dimension", (w, h) => {
    const t = generateTypical(withDoorSize(DOOR_A1, w, h));
    const floor = t.drawing.prims.find((p) => p.tag === "floor");
    if (floor?.t !== "line") throw new Error("floor");
    const leaf = t.drawing.prims.find((p) => p.t === "poly" && Math.abs(Math.max(...p.pts.map((q) => q[1])) - floor.y1) < 1e-6 && Math.abs(Math.max(...p.pts.map((q) => q[0])) - Math.min(...p.pts.map((q) => q[0])) - w * (72 * PT) / h) < 1e-6);
    if (leaf?.t !== "poly") throw new Error("leaf");
    expect((Math.max(...leaf.pts.map((q) => q[1])) - Math.min(...leaf.pts.map((q) => q[1]))) / PT).toBeCloseTo(72, 6);
    expect(t.drawing.prims.some((p) => p.t === "text" && p.tag === "dimension" && p.s === '42"')).toBe(true);
  });
});

describe("lock cable L4", () => {
  it("comes down 2.25 pt left of its first hinge pin, where SE-011 draws it; L2 drops straight", () => {
    const plan = planWiring(DOOR_A1, 0.45);
    const pth = plan.strips[0]!;
    const assign = plan.stripPins.get("PTH")!;
    expect(plan.columns.get("L4")! - pth.pins.get(assign.get("L4#0")!)!).toBeCloseTo(-SE.stripLead, 9);
  });
});

describe("camera art", () => {
  it.each(TYPICALS)("%s: the output has no raster picture", (_, spec) => {
    const svg = drawingToSvg(generateTypical(spec).drawing);
    expect(svg).not.toMatch(/<image\b/);
    expect(svg).not.toMatch(/data:image\/(png|jpe?g|gif|webp)/);
  });
});
