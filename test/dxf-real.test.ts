import { describe, expect, it } from "vitest";
import { pathPoints, type DxfPath } from "../src/document/dxf-geom.ts";
import { readDxf } from "../src/document/dxf-read.ts";
import { plainMText } from "../src/document/dxf-text.ts";
import { feetInchesIn } from "../src/document/dxf-units.ts";
import { dxfPlacedNote } from "../src/sheet/dxf-plan.ts";

/*
 * Bugs found opening real DXF files (KAL-749): an AutoCAD 2004 house plan saved with
 * $INSUNITS millimeters but drawn in inches, stacked fractions run into the inches,
 * wrapped notes cut off the page, tables, multileaders and multilines left out, and
 * words in mirrored blocks drawn off their spot. Each case is trimmed to a few tags;
 * the multileader is one record of ACadSharp's sample_AC1015_ascii.dxf (MIT, Copyright
 * (c) 2021 Albert Domenech), its binary preview left out.
 */

const enc = (text: string): Uint8Array => new TextEncoder().encode(text);

function dxf(entities: (string | number)[], extra: { blocks?: (string | number)[]; header?: (string | number)[] } = {}): Uint8Array {
  const lines: (string | number)[] = [];
  if (extra.header) lines.push(0, "SECTION", 2, "HEADER", ...extra.header, 0, "ENDSEC");
  if (extra.blocks) lines.push(0, "SECTION", 2, "BLOCKS", ...extra.blocks, 0, "ENDSEC");
  lines.push(0, "SECTION", 2, "ENTITIES", ...entities, 0, "ENDSEC", 0, "EOF");
  return enc(lines.join("\n"));
}

const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
const hasPoint = (paths: readonly DxfPath[], x: number, y: number): boolean => paths.some((p) => pathPoints(p).some((q) => near(q.x, x) && near(q.y, y)));

/** A rotated dimension measuring `length` drawing units whose block shows `words`. */
function dimension(n: number, length: number, words: string): { block: (string | number)[]; entity: (string | number)[] } {
  return {
    block: [0, "BLOCK", 2, `*D${n}`, 10, 0, 20, 0, 0, "LINE", 10, 0, 20, n, 11, length, 21, n, 0, "MTEXT", 10, length / 2, 20, n, 40, 4, 1, words, 0, "ENDBLK"],
    entity: [0, "DIMENSION", 8, "DIMS", 2, `*D${n}`, 10, 0, 20, n, 70, 32, 42, length],
  };
}

describe("DXF reader on real files", () => {
  it("takes the unit the dimensions show over a wrong $INSUNITS", () => {
    const dims = [dimension(1, 696, "58'-0\""), dimension(2, 37, "3'-1\""), dimension(3, 126.5, "10'-6\\S1/2;\"")];
    const header = [9, "$INSUNITS", 70, 4, 9, "$MEASUREMENT", 70, 1];
    const plan = readDxf(dxf(dims.flatMap((d) => d.entity), { header, blocks: dims.flatMap((d) => d.block) }));
    expect(plan.units).toMatchObject({ name: "inches", inchesPerUnit: 1, guessed: false, fromDimensions: true });
    expect(dxfPlacedNote("plan.dxf", { units: plan.units, capped: false, farOff: 0 })).toBe("Plot read plan.dxf in inches, as its dimensions show.");
    // Metric words, or too few dimensions, leave the header's unit alone.
    const metric = [dimension(1, 696, "696"), dimension(2, 37, "37"), dimension(3, 120, "120")];
    expect(readDxf(dxf(metric.flatMap((d) => d.entity), { header, blocks: metric.flatMap((d) => d.block) })).units.name).toBe("millimeters");
    expect(readDxf(dxf(dims[0]!.entity, { header, blocks: dims[0]!.block })).units.name).toBe("millimeters");
  });

  it("reads architectural units with no $INSUNITS as inches, not a guess", () => {
    const line = [0, "LINE", 10, 0, 20, 0, 11, 10, 21, 0];
    expect(readDxf(dxf(line, { header: [9, "$DIMLUNIT", 70, 4] })).units).toMatchObject({ name: "inches", guessed: false });
    expect(readDxf(dxf(line, { header: [9, "$LUNITS", 70, 2] })).units.guessed).toBe(true);
  });

  it("reads feet and inches the way dimensions print them", () => {
    expect(feetInchesIn("58'-0\"")).toBe(696);
    expect(feetInchesIn("6'-10 1/2\"")).toBe(82.5);
    expect(feetInchesIn("37\" CLR")).toBe(37);
    expect(feetInchesIn("12'")).toBe(144);
    expect(feetInchesIn("1200")).toBeNull();
    expect(plainMText("6'-10\\S1/2;\"")).toEqual(["6'-10 1/2\""]);
    expect(plainMText("{\\H0.7x;\\S3/4;}\"")).toEqual(["3/4\""]);
  });

  it("keeps every line of a wrapped note on the page", () => {
    const words = "Lorem ipsum dolor sit amet ".repeat(12);
    const plan = readDxf(dxf([0, "MTEXT", 10, 0, 20, 100, 40, 2, 41, 40, 71, 1, 1, words]));
    // 324 letters at about 1.67 units each wrap into 14 or more lines of 40 units.
    expect(plan.extents.minY).toBeLessThan(100 - 13 * 2 * (5 / 3));
  });

  it("draws a table's cells, a multileader and a multiline", () => {
    const table = [0, "ACAD_TABLE", 8, "0", 100, "AcDbBlockReference", 2, "*T1", 10, 100, 20, 50, 100, "AcDbTable", 10, 7, 20, 7, 41, 3, 91, 1, 92, 1];
    const blocks = [0, "BLOCK", 2, "*T1", 10, 0, 20, 0, 0, "LINE", 10, 0, 20, 0, 11, 30, 21, 0, 0, "ENDBLK"];
    const mleader = [0, "MULTILEADER", 8, "0", 100, "AcDbMLeader", 300, "CONTEXT_DATA{", 40, 1, 10, 327.42, 20, -434.01, 41, 4, 140, 4, 174, 1, 175, 1, 290, 1,
      304, "MULTILEADER\\PTEST\\P123", 12, 329.42, 22, -431.97, 13, 1, 23, 0, 43, 0, 45, 1, 171, 1, 296, 0, 302, "LEADER{", 290, 1, 291, 1, 10, 319.42, 20, -434.01,
      11, 1, 21, 0, 40, 8, 304, "LEADER_LINE{", 10, 229.42, 20, -524.01, 305, "}", 303, "}", 301, "}", 170, 1, 291, 1, 41, 8, 42, 4, 172, 2, 173, 1, 95, 1];
    const mline = [0, "MLINE", 8, "0", 100, "AcDbMline", 2, "STANDARD", 40, 1, 70, 1, 71, 1, 72, 2, 73, 2, 10, 0, 20, 0,
      11, 0, 21, 0, 12, 1, 22, 0, 13, 0, 23, 1, 74, 2, 41, 0.5, 41, 0, 75, 0, 74, 2, 41, -0.5, 41, 0, 75, 0,
      11, 10, 21, 0, 12, 1, 22, 0, 13, 0, 23, 1, 74, 2, 41, 0.5, 41, 0, 75, 0, 74, 2, 41, -0.5, 41, 0, 75, 0];
    const plan = readDxf(dxf([...table, ...mleader, ...mline], { blocks }));
    expect(hasPoint(plan.paths, 100, 50) && hasPoint(plan.paths, 130, 50)).toBe(true);
    // The leader runs from its arrowhead to the landing, then the 8-unit dogleg toward the words.
    expect(plan.paths.some((p) => near(p.from.x, 229.42) && p.segs.some((s) => near(s.to.x, 319.42) && near(s.to.y, -434.01)))).toBe(true);
    expect(hasPoint(plan.paths, 327.42, -434.01)).toBe(true);
    expect(plan.texts.find((t) => t.lines[0] === "MULTILEADER")).toMatchObject({ lines: ["MULTILEADER", "TEST", "123"], at: { x: 329.42, y: -431.97 }, height: 4, h: "left", v: "top" });
    // The multiline's two elements, half a unit each side of its run.
    expect(hasPoint(plan.paths, 0, 0.5) && hasPoint(plan.paths, 10, 0.5) && hasPoint(plan.paths, 0, -0.5) && hasPoint(plan.paths, 10, -0.5)).toBe(true);
  });

  it("draws words in a mirrored block readable, over the spot the mirrored words cover", () => {
    const blocks = [0, "BLOCK", 2, "TAG", 10, 0, 20, 0, 0, "TEXT", 10, 0, 20, 0, 40, 1, 1, "C-1", 0, "ENDBLK"];
    const flipped = (sx: number, sy: number) => readDxf(dxf([0, "INSERT", 2, "TAG", 10, 5, 20, 5, 41, sx, 42, sy], { blocks })).texts[0]!;
    // Flipped top to bottom: same run, hung below the baseline.
    expect(flipped(1, -1)).toMatchObject({ rotation: 0, h: "left", v: "top" });
    // Flipped side to side: upright, run back from the anchor.
    const side = flipped(-1, 1);
    expect(Math.abs(side.rotation)).toBeLessThan(1e-9);
    expect(side).toMatchObject({ h: "right", v: "baseline" });
    // A TEXT saved backward (flag 2) runs back from its anchor too.
    expect(readDxf(dxf([0, "TEXT", 10, 0, 20, 0, 40, 1, 71, 2, 1, "B"])).texts[0]).toMatchObject({ h: "right", rotation: 0 });
  });
});
