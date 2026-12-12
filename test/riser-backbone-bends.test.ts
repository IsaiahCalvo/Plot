import { describe, expect, it } from "vitest";
import { roundTurns } from "../src/document/riser/riser-draw-backbones.ts";
import { line, type RiserTrace } from "../src/document/riser/riser-items.ts";

const one: RiserTrace = { kind: "backbone", id: "b1" };
const two: RiserTrace = { kind: "backbone", id: "b2" };

describe("a backbone turns its corners on a bend, as Schneider's riser trunks do", () => {
  it("a stub into the end of its lane joins it as one rounded path", () => {
    const items = [line(0, 0, 1, 0, 0.25, one), line(1, 0, 1, 2, 0.25, one)];
    const out = roundTurns(items, 0.1);
    expect(out).toHaveLength(1);
    const path = out[0]!;
    expect(path.kind).toBe("path");
    if (path.kind !== "path") return;
    expect(path.segments.some((seg) => seg.kind === "C")).toBe(true);
    expect(path.segments.at(-1)).toMatchObject({ kind: "L", x: 1, y: 2 });
  });

  it("a whole run (down a lane, along the foot, up the next lane) is one path", () => {
    const items = [line(0, 0, 1, 0, 0.25, one), line(1, 0, 1, 2, 0.25, one), line(1, 2, 5, 2, 0.25, one), line(5, 2, 5, 1, 0.25, one), line(5, 1, 4, 1, 0.25, one)];
    const out = roundTurns(items, 0.1);
    expect(out).toHaveLength(1);
    expect(out[0]!.kind === "path" && out[0]!.segments.filter((seg) => seg.kind === "C")).toHaveLength(4);
  });

  it("a T, where the lane runs on past a stub, stays square", () => {
    const items = [line(0, 1, 1, 1, 0.25, one), line(1, 0, 1, 2, 0.25, one)];
    expect(roundTurns(items, 0.1)).toEqual(items);
  });

  it("two backbones that meet end to end stay apart, so each still hovers as itself", () => {
    const items = [line(0, 0, 1, 0, 0.25, one), line(1, 0, 1, 2, 0.25, two)];
    expect(roundTurns(items, 0.1)).toEqual(items);
  });

  it("two backbones that share a stretch out of one closet both turn the shared corner (Davion's MDF, Nov 10)", () => {
    const items = [line(0, 0, 1, 0, 0.25, one), line(1, 0, 1, 2, 0.25, one), line(1, 2, 3, 2, 0.25, one), line(0, 0, 1, 0, 0.25, two), line(1, 0, 1, 2, 0.25, two), line(1, 2, 6, 2, 0.25, two)];
    const out = roundTurns(items, 0.1);
    expect(out.map((item) => item.kind)).toEqual(["path", "path"]);
    expect(out.map((item) => item.trace)).toEqual([one, two]);
    for (const item of out) expect(item.kind === "path" && item.segments.filter((seg) => seg.kind === "C")).toHaveLength(2);
  });

  it("only backbones: a field run or a box edge is left alone", () => {
    const items = [line(0, 0, 1, 0, 0.25), line(1, 0, 1, 2, 0.25)];
    expect(roundTurns(items, 0.1)).toEqual(items);
  });
});

describe("backbones on a riser page draw whole (lead's look pass ten, Nov 10)", async () => {
  const { riserSheets, schoolJob, withClosets } = await import("./riser-helpers.ts");
  const { riserItemsForSheet } = await import("../src/document/riser/riser-sheets.ts");
  // The MDF on the 1st floor; two IDFs side by side on the 2nd, the second in the next column.
  const doc = withClosets(schoolJob(2, { cameras: 4, doors: 0 }), [{ id: "c0", name: "MDF", floor: 1 }, { id: "c1", name: "IDF 1", floor: 2 }, { id: "c2", name: "IDF 2", floor: 2 }]);
  const items = riserItemsForSheet(doc as never, riserSheets(doc)[0]!);
  const back = items.filter((item) => item.trace?.kind === "backbone");
  const ids = [...new Set(back.map((item) => (item.trace?.kind === "backbone" ? item.trace.id : "")))];

  it("the job has a backbone from each IDF to the MDF", () => {
    expect(ids).toHaveLength(2);
  });

  it("a run between two columns on two floors ends at no break mark (Watchung's IDF 10)", () => {
    const slashes = back.filter((item) => item.kind === "line" && Math.abs(item.x1 - item.x2) > 1e-6 && Math.abs(item.y1 - item.y2) > 1e-6);
    expect(slashes).toEqual([]);
  });

  it("each backbone that shares the MDF's stub leaves it on a bend of its own (Davion's stray tick)", () => {
    const mdf = items.find((item) => item.kind === "box" && item.dash && item.trace?.kind === "closet" && item.trace.id === "c0");
    expect(mdf?.kind).toBe("box");
    if (mdf?.kind !== "box") return;
    for (const id of ids) {
      const mine = back.filter((item) => item.kind === "path" && item.trace?.kind === "backbone" && item.trace.id === id);
      const fromMdf = mine.some((item) => item.kind === "path" && [item.segments[0]!, item.segments.at(-1)!].some((seg) => Math.abs(seg.x - (mdf.x + mdf.w)) < 1e-6) && item.segments.some((seg) => seg.kind === "C"));
      expect(fromMdf).toBe(true);
    }
  });
});
