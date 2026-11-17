import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pathPoints, type DxfPath } from "../src/document/dxf-geom.ts";
import { readDxf } from "../src/document/dxf-read.ts";
import { DXF_NOT_DXF, DXF_SAVE_AS_DXF } from "../src/document/dxf-tags.ts";
import { plainMText } from "../src/document/dxf-text.ts";

const ROOM = new Uint8Array(readFileSync("test/fixtures/dxf/room-feet.dxf"));
const enc = (text: string): Uint8Array => new TextEncoder().encode(text);

/** A DXF of tag pairs, with an ENTITIES section and optional BLOCKS and HEADER. */
function dxf(entities: (string | number)[], extra: { blocks?: (string | number)[]; header?: (string | number)[] } = {}): Uint8Array {
  const lines: (string | number)[] = [];
  if (extra.header) lines.push(0, "SECTION", 2, "HEADER", ...extra.header, 0, "ENDSEC");
  if (extra.blocks) lines.push(0, "SECTION", 2, "BLOCKS", ...extra.blocks, 0, "ENDSEC");
  lines.push(0, "SECTION", 2, "ENTITIES", ...entities, 0, "ENDSEC", 0, "EOF");
  return enc(lines.join("\n"));
}

const LINE = (x0: number, y0: number, x1: number, y1: number, layer = "0"): (string | number)[] => [0, "LINE", 8, layer, 10, x0, 20, y0, 11, x1, 21, y1];
const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
const hasPoint = (paths: readonly DxfPath[], x: number, y: number): boolean => paths.some((p) => pathPoints(p).some((q) => near(q.x, x) && near(q.y, y)));

describe("DXF reader", () => {
  it("reads the room: walls, a bulged partition, the door arc, two desks, and words", () => {
    const plan = readDxf(ROOM);
    expect(plan.units).toMatchObject({ code: 2, name: "feet", inchesPerUnit: 12, guessed: false });
    // 2 LINEs + 1 polyline + the partition + the door arc and leaf + 2 shapes in each desk.
    expect(plan.paths).toHaveLength(10);
    expect(plan.extents).toEqual({ minX: 0, minY: 0, maxX: 30, maxY: 20 });
    // The partition: line, a half circle in two curves, line.
    const partition = plan.paths.find((p) => near(p.from.x, 12) && near(p.from.y, 0))!;
    expect(partition.segs.map((s) => (s.c1 ? "c" : "l")).join("")).toBe("lccl");
    expect(partition.segs[2]!.to).toEqual({ x: 12.5, y: 8 });
    // The second desk is turned 90 degrees at half size: its far corner lands at (24, 12).
    expect(hasPoint(plan.paths, 24, 12)).toBe(true);
    expect(hasPoint(plan.paths, 7, 14)).toBe(true);
    expect(plan.texts.map((t) => t.lines.join("|"))).toEqual(["OFFICE 101", "CONF|ROOM 102"]);
    expect(plan.texts[1]).toMatchObject({ h: "center", v: "middle" });
  });

  it("leaves out frozen and off layers, a frozen line inside a block, and paper space", () => {
    const plan = readDxf(ROOM);
    const far = plan.paths.flatMap(pathPoints).filter((p) => Math.abs(p.x) > 40 || Math.abs(p.y) > 40);
    expect(far).toEqual([]);
    // The desk's diagonal sits on the frozen layer.
    expect(plan.paths.some((p) => near(p.from.x, 3) && near(p.from.y, 12) && p.segs.length === 1)).toBe(false);
  });

  it("takes inches when the file gives no units, millimeters when it says metric", () => {
    expect(readDxf(dxf(LINE(0, 0, 10, 0))).units).toMatchObject({ name: "inches", guessed: true });
    expect(readDxf(dxf(LINE(0, 0, 10, 0), { header: [9, "$MEASUREMENT", 70, 1] })).units).toMatchObject({ name: "millimeters", guessed: true });
    expect(readDxf(dxf(LINE(0, 0, 10, 0), { header: [9, "$INSUNITS", 70, 6] })).units.inchesPerUnit).toBeCloseTo(39.37, 2);
  });

  it("draws a mirrored block, a MINSERT grid, nested blocks and a block that names itself", () => {
    const blocks = [0, "BLOCK", 2, "TICK", 10, 0, 20, 0, ...LINE(0, 0, 1, 0), 0, "ENDBLK", 0, "BLOCK", 2, "PAIR", 10, 0, 20, 0, 0, "INSERT", 2, "TICK", 10, 0, 20, 5, 0, "INSERT", 2, "PAIR", 10, 9, 20, 9, 0, "ENDBLK"];
    const plan = readDxf(dxf([0, "INSERT", 2, "TICK", 10, 10, 20, 0, 41, -1, 0, "INSERT", 2, "TICK", 10, 0, 20, 20, 70, 3, 71, 2, 44, 2, 45, 3, 0, "INSERT", 2, "PAIR", 10, 100, 20, 0], { blocks }));
    expect(hasPoint(plan.paths, 9, 0)).toBe(true);
    // 3 columns 2 apart, 2 rows 3 apart.
    for (const [x, y] of [[0, 20], [4, 20], [4, 23], [5, 23]]) expect(hasPoint(plan.paths, x!, y!)).toBe(true);
    expect(hasPoint(plan.paths, 100, 5)).toBe(true);
    expect(plan.paths).toHaveLength(1 + 6 + 1);
  });

  it("reads POLYLINE vertices, an ellipse, a spline, a solid, a hatch outline and an extrusion-flipped arc", () => {
    const plan = readDxf(dxf([
      0, "POLYLINE", 66, 1, 70, 1, 0, "VERTEX", 10, 0, 20, 0, 0, "VERTEX", 10, 4, 20, 0, 0, "VERTEX", 10, 4, 20, 4, 0, "SEQEND",
      0, "ELLIPSE", 10, 10, 20, 0, 11, 2, 21, 0, 40, 0.5, 41, 0, 42, Math.PI * 2,
      0, "SPLINE", 71, 3, 72, 8, 73, 4, 40, 0, 40, 0, 40, 0, 40, 0, 40, 1, 40, 1, 40, 1, 40, 1, 10, 0, 20, 10, 10, 1, 20, 12, 10, 3, 20, 12, 10, 4, 20, 10,
      0, "SOLID", 10, 20, 20, 0, 11, 21, 21, 0, 12, 20, 22, 1, 13, 21, 23, 1,
      0, "HATCH", 91, 1, 92, 2, 72, 0, 73, 1, 93, 3, 10, 30, 20, 0, 10, 31, 20, 0, 10, 31, 20, 1, 97, 0,
      0, "ARC", 10, 5, 20, 30, 40, 1, 50, 0, 51, 90, 230, -1,
    ]));
    expect(plan.paths).toHaveLength(6);
    expect(plan.paths[0]!.closed).toBe(true);
    expect(hasPoint(plan.paths, 10, 1)).toBe(true); // the ellipse's top: minor axis 1
    expect(hasPoint(plan.paths, 4, 10)).toBe(true); // the spline ends on its last control point
    expect(hasPoint(plan.paths, 21, 1)).toBe(true);
    expect(hasPoint(plan.paths, 31, 1)).toBe(true);
    // Under extrusion (0, 0, -1) the arc's centre is at x -5 and it runs from 90 to 180 degrees.
    expect(hasPoint(plan.paths, -5, 31)).toBe(true);
    expect(hasPoint(plan.paths, -6, 30)).toBe(true);
  });

  it("strips MTEXT formatting and TEXT codes", () => {
    expect(plainMText("{\\fArial|b1;Room}\\P\\H2.5x;12\\~ft \\S1/2; %%c")).toEqual(["Room", "12\u00a0ft 1/2 \u00d8"]);
  });

  it("stops at the cap and says so", () => {
    const many = Array.from({ length: 50 }, (_, i) => LINE(i, 0, i, 10)).flat();
    const plan = readDxf(dxf(many), { maxPieces: 20 });
    expect(plan.capped).toBe(true);
    expect(plan.pieces).toBe(20);
  });

  it("leaves out a stray line far off the plan", () => {
    const room = Array.from({ length: 40 }, (_, i) => LINE(i, 0, i, 10)).flat();
    const plan = readDxf(dxf([...room, ...LINE(90000, 90000, 90001, 90000)]));
    expect(plan.farOff).toBe(1);
    expect(plan.extents.maxX).toBe(39);
  });

  it("refuses a DWG, a broken binary DXF, an empty DXF and one with only paper space", () => {
    expect(() => readDxf(enc("AutoCAD Binary DXF\r\n\x1a\0rest"))).toThrow(DXF_NOT_DXF);
    expect(() => readDxf(enc("AC1032\0\0\0garbage"))).toThrow(DXF_SAVE_AS_DXF);
    expect(() => readDxf(enc("\n\n  \n"))).toThrow(/empty/);
    expect(() => readDxf(enc("PK\u0003\u0004 a zip"))).toThrow(DXF_NOT_DXF);
    expect(() => readDxf(dxf([0, "LINE", 67, 1, 10, 0, 20, 0, 11, 5, 21, 0]))).toThrow(/nothing in model space/);
    expect(() => readDxf(dxf([0, "LINE", 8, "X", 10, 0, 20, 0, 11, 5, 21, 0, 60, 1]))).toThrow(/nothing Plot can draw/);
  });
});
