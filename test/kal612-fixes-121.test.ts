import { describe, expect, it } from "vitest";
import { CORRIDOR_STUB_FT, corridorCounts, countedTag } from "../src/document/corridor-cameras.ts";
import type { MeasuredCorridor } from "../src/document/corridor-walk.ts";
import { notRoomNames } from "../src/document/plan-word-notes.ts";
import { sharedOffset } from "../src/agent/corridor-twins.ts";
import type { ConePoint } from "../src/document/view-cone-geometry.ts";

/**
 * Blind test set 7 round 3, group 121 (KAL-612 fixes 121): corridor camera counts. A corridor counts heads that look
 * down it (jobs 03 and 04: dual heads along, multisensors where corridors meet), a stub off another corridor takes no
 * count of its own, a callout's title or a note about another floor is no corridor (job 02), and a corridor drawn on both
 * halves of a floor counts once (job 01). This file holds the rules; kal612-fixes-121-cli.test.ts runs them end to end.
 */

/** 1/8" = 1'-0": paper inches for each foot. */
const PER_FT = 0.125;
const p = (xIn: number, yIn: number): ConePoint => ({ xIn, yIn });
const run = (path: ConePoint[], widthFt = 8): MeasuredCorridor => {
  const lengthFt = Math.round(path.slice(1).reduce((sum, q, i) => sum + Math.hypot(q.xIn - path[i]!.xIn, q.yIn - path[i]!.yIn), 0) / PER_FT);
  return { at: path[Math.floor(path.length / 2)]!, run: { path, lengthFt, widthFt } };
};
/** A 200 ft corridor along y 10.5, and a 60 ft stem running south off it at x 17.5. */
const main = run([p(5, 10.5), p(17.5, 10.5), p(30, 10.5)]);
const stem = run([p(17.5, 11.25), p(17.5, 18.75)]);
const cam = (name: string, x: number, y: number) => ({ device: { id: name, name } as never, p: p(x, y) });
/** A head's view: a wedge from the camera `len` inches toward `deg` (0 east, 90 south), 60° wide. */
const wedge = (x: number, y: number, deg: number, len = 6): ConePoint[] => {
  const at = (d: number) => p(x + Math.cos((d * Math.PI) / 180) * len, y + Math.sin((d * Math.PI) / 180) * len);
  return [p(x, y), at(deg - 30), at(deg), at(deg + 30)];
};
const spot = (name: string, cone: ConePoint[][]) => ({ device: { id: name, name }, cone }) as never;

describe("a corridor counts the heads that look down it (items 1, 4 and 5)", () => {
  it("counts a dual head along the corridor as two domes, whatever its aim", () => {
    const along = corridorCounts([main], [cam("C-1", 10, 10.5)], [spot("C-1", [wedge(10, 10.5, 0), wedge(10, 10.5, 180)])], PER_FT, PER_FT);
    expect(along[0]).toMatchObject({ heads: 2, size: { longFt: 200 } });
    const across = corridorCounts([main], [cam("C-1", 10, 10.5)], [spot("C-1", [wedge(10, 10.5, 90), wedge(10, 10.5, 270)])], PER_FT, PER_FT);
    expect(across[0]!.heads).toBe(2);
    expect(countedTag(along[0]!.cameras[0]!)).toBe("C-1 (2 heads)");
  });

  it("counts a dome hung in the corridor once, and one in a room past it not at all", () => {
    const counts = corridorCounts([main], [cam("C-1", 12, 10.5), cam("C-2", 12, 13)], [spot("C-2", [wedge(12, 13, 270)])], PER_FT, PER_FT);
    expect(counts[0]!.heads).toBe(1);
    expect(counts[0]!.cameras.map((one) => one.device.name)).toEqual(["C-1"]);
  });

  it("counts each head of a multisensor where corridors meet for the corridor it faces", () => {
    const heads = [wedge(17.5, 10.5, 0), wedge(17.5, 10.5, 90), wedge(17.5, 10.5, 180), wedge(17.5, 10.5, 270)];
    const [one, two] = corridorCounts([main, stem], [cam("C-9", 17.5, 10.5)], [spot("C-9", heads)], PER_FT, PER_FT);
    expect(one!.heads).toBe(2);
    expect(two!.heads).toBe(1);
    expect(two!.cameras[0]!.device.name).toBe("C-9");
  });

  it("counts a 4-head camera at a corridor's end, just past its walk, by the heads that face down it", () => {
    const heads = [wedge(17.5, 9.9, 0), wedge(17.5, 9.9, 90), wedge(17.5, 9.9, 180), wedge(17.5, 9.9, 270)];
    expect(corridorCounts([stem], [cam("C-28", 17.5, 9.9)], [spot("C-28", heads)], PER_FT, PER_FT)[0]!.heads).toBe(1);
  });

  it("gives a stub shorter than 30 ft off another corridor no count of its own", () => {
    const stub = run([p(22, 11.25), p(22, 13.5)]);
    expect(stub.run.lengthFt).toBeLessThan(CORRIDOR_STUB_FT);
    const [, short] = corridorCounts([main, stub], [], [], PER_FT, PER_FT);
    expect(short).toMatchObject({ stub: true, heads: 0 });
    const alone = corridorCounts([run([p(22, 15), p(22, 17.25)])], [], [], PER_FT, PER_FT)[0]!;
    expect(alone.stub).toBeUndefined();
  });

  it("gives no count to a corridor the other half's Sheet counts", () => {
    const twin = { ...main, twin: { sheet: "B02", at: p(1, 1), counted: false, lineUp: "plot sheet line-up" } };
    expect(corridorCounts([twin], [], [], PER_FT, PER_FT)[0]!.size).toBeUndefined();
  });
});

describe("a callout's title or a note about another floor is no room's name (item 3)", () => {
  const w = (text: string, cx: number, cy: number, high = 0.13) => ({ text, x0: cx - text.length * 0.04, y0: cy - high / 2, x1: cx + text.length * 0.04, y1: cy + high / 2 });

  it("drops CORRIDOR under 1st FL. MAIN and over ABOVE", () => {
    const name = w("CORRIDOR", 13.8, 11.25);
    expect(notRoomNames([name], [w("1st FL. MAIN", 13.8, 11.11), name, w("ABOVE", 13.8, 11.4)]).has(name)).toBe(true);
  });

  it("drops a callout's title that leads on (LINK / CORRIDOR / TO GYM BLDG)", () => {
    const name = w("CORRIDOR", 5.29, 11.22);
    expect(notRoomNames([name], [w("LINK", 5.29, 11.07), name, w("TO GYM BLDG", 5.29, 11.36)]).has(name)).toBe(true);
  });

  it("drops a name beside a callout bubble when no room number is under it", () => {
    const name = w("CORRIDOR", 5.56, 13.16);
    const bubble = [w("W1", 5.17, 12.71, 0.14), w("A301", 5.17, 12.89, 0.11)];
    expect(notRoomNames([name], [...bubble, w("MAIN", 5.56, 13.02), name]).has(name)).toBe(true);
  });

  it("keeps a corridor name with its room number, a bubble beside it or not, and a plain one", () => {
    const name = w("CORRIDOR", 6.71, 12.46);
    const bubble = [w("W1", 6.3, 12.0, 0.14), w("A301", 6.3, 12.18, 0.11)];
    expect(notRoomNames([name], [...bubble, name, w("C104", 6.71, 12.6, 0.11)]).size).toBe(0);
    const plain = w("CORRIDOR", 20, 5);
    expect(notRoomNames([plain], [plain, w("OFFICE", 25, 5)]).size).toBe(0);
  });
});

describe("two halves of a floor that show the same place (item 2)", () => {
  const w = (text: string, cx: number, cy: number) => ({ text, x0: cx - 0.2, y0: cy - 0.05, x1: cx + 0.2, y1: cy + 0.05 });
  const tags = ["09P23", "09P21", "09N19", "09M26", "09K36", "09S19", "09T19", "09H41", "09D41", "09R33"];

  it("finds the offset many room numbers share, past the pages' own title block", () => {
    const here = [...tags.map((t, i) => w(t, 26 + (i % 3) * 0.2, 5 + i)), w("Package 4", 30, 20), w("Levels 9, 10, 11", 30, 21)];
    const there = [...tags.map((t, i) => w(t, 5.74 + (i % 3) * 0.2, 4.94 + i)), w("Package 4", 36.4, 19.8), w("Levels 9, 10, 11", 36.4, 20.8)];
    const found = sharedOffset(here, there, { dx: 6.4, dy: -0.2 })!;
    expect(found.dx).toBeCloseTo(-20.26, 2);
    expect(found.dy).toBeCloseTo(-0.06, 2);
  });

  it("finds none from a few matches or from the title block alone", () => {
    expect(sharedOffset(tags.slice(0, 5).map((t, i) => w(t, 26, 5 + i)), tags.slice(0, 5).map((t, i) => w(t, 6, 5 + i)))).toBeNull();
    const furniture = tags.map((t, i) => w(t, 30, i));
    expect(sharedOffset(furniture, furniture.map((one) => ({ ...one, x0: one.x0 + 6.4, x1: one.x1 + 6.4 })), { dx: 6.4, dy: 0 })).toBeNull();
  });
});
