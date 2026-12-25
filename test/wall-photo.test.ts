import { describe, expect, it } from "vitest";
import { setWarnings } from "../src/document/issue-checks.ts";
import { parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { act, schoolJob } from "./wall-fields-job.ts";
import { feetInches, fitOnWall, inchesPerPx, parseWallPhotos, tracedWall, wallPhotoFrom, withWallPhoto, type WallPhoto } from "../src/document/wall-fields/wall-photo.ts";

/** KAL-499: a photo of an existing closet wall, traced by hand. */

const image = { kind: "image" as const, mimeType: "image/jpeg" as const, bytesBase64: "AAAA", widthPx: 1200, heightPx: 800, source: "idf.jpg" };

/** 10 px to the inch: the 48 in plywood is 480 px across. */
function photo(extra: Partial<WallPhoto> = {}): WallPhoto {
  return wallPhotoFrom({ closetKey: "idf-1", image, scale: { ax: 100, ay: 50, bx: 580, by: 50, inches: 48 }, boxes: [], ...extra })!;
}

describe("wall photo: what is kept", () => {
  it("keeps a good photo and drops junk", () => {
    expect(wallPhotoFrom({ closetKey: "", image })).toBeNull();
    expect(wallPhotoFrom({ closetKey: "a", image: { ...image, mimeType: "image/gif" } })).toBeNull();
    const got = wallPhotoFrom({ closetKey: "a", image, boxes: [{ name: "  ", x: 10, y: 10, w: 50, h: 60 }, { name: "Off the photo", x: 5000, y: 0, w: 10, h: 10 }, { x: "no" }] })!;
    expect(got.boxes).toEqual([{ name: "Existing panel", x: 10, y: 10, w: 50, h: 60 }]);
    expect(got.scale).toBeUndefined();
  });

  it("turns a box drawn backwards round and clips it to the photo", () => {
    const got = wallPhotoFrom({ closetKey: "a", image, boxes: [{ name: "Panel LP-1", x: 1250, y: 100, w: -150, h: 80 }] })!;
    expect(got.boxes[0]).toEqual({ name: "Panel LP-1", x: 1100, y: 100, w: 100, h: 80 });
  });

  it("gives no scale for two points on top of each other or no length", () => {
    expect(wallPhotoFrom({ closetKey: "a", image, scale: { ax: 1, ay: 1, bx: 2, by: 1, inches: 48 } })!.scale).toBeUndefined();
    expect(wallPhotoFrom({ closetKey: "a", image, scale: { ax: 1, ay: 1, bx: 200, by: 1, inches: 0 } })!.scale).toBeUndefined();
  });

  it("reads a saved job's list, one photo a closet", () => {
    const one = photo();
    expect(parseWallPhotos([one, { ...one, boxes: [] }, null]).wallPhotos).toHaveLength(1);
    expect(parseWallPhotos("no")).toEqual({});
    expect(withWallPhoto([one], "idf-1", null)).toEqual([]);
  });
});

describe("wall photo: to scale", () => {
  it("works out inches from the two points", () => {
    expect(inchesPerPx(photo())).toBeCloseTo(0.1, 6);
    const wall = tracedWall(photo({ boxes: [{ name: "Panel LP-1", x: 100, y: 100, w: 200, h: 300 }] }))!;
    expect(wall.wIn).toBe(120);
    expect(wall.hIn).toBe(80);
    expect(wall.boxes).toEqual([{ name: "Panel LP-1", x: 10, y: 10, w: 20, h: 30 }]);
  });

  it("measures from the wall area he gave EDC, and cuts boxes at its edge", () => {
    const wall = tracedWall(photo({ area: { x: 200, y: 0, w: 480, h: 800 }, boxes: [{ name: "Panel", x: 100, y: 100, w: 200, h: 300 }] }))!;
    expect(wall.wIn).toBe(48);
    expect(wall.boxes).toEqual([{ name: "Panel", x: 0, y: 10, w: 10, h: 30 }]);
  });

  it("has no wall before a scale", () => {
    expect(tracedWall(wallPhotoFrom({ closetKey: "a", image })!)).toBeNull();
  });
});

describe("wall photo: does EDC's gear fit", () => {
  const wall = { wIn: 48, hIn: 96, boxes: [{ name: "Electrical panel", x: 2, y: 2, w: 20, h: 40 }] };

  it("puts each box clear of the existing gear by 2 in", () => {
    const got = fitOnWall(wall, [{ id: "acp", w: 20, h: 30 }]);
    expect(got.misfit).toEqual([]);
    expect(got.placed).toEqual([{ id: "acp", x: 24, y: 2, w: 20, h: 30 }]);
  });

  it("places the biggest first but lists them in order, and names what does not fit", () => {
    const got = fitOnWall(wall, [{ id: "small", w: 10, h: 10 }, { id: "big", w: 20, h: 30 }, { id: "huge", w: 60, h: 20 }]);
    expect(got.placed.map((p) => p.id)).toEqual(["small", "big"]);
    expect(got.misfit).toEqual(["huge"]);
    const big = got.placed.find((p) => p.id === "big")!;
    const small = got.placed.find((p) => p.id === "small")!;
    // They never touch one another.
    expect(small.y >= big.y + big.h + 2 || small.x >= big.x + big.w + 2 || small.x + small.w + 2 <= big.x).toBe(true);
  });

  it("reads a wall dimension in feet and inches", () => {
    expect(feetInches(112)).toBe(`9'-4"`);
    expect(feetInches(8)).toBe(`8"`);
  });
});

describe("wall photo: on the job's existing-conditions page", () => {
  const traced = (doc: PlotDocument, boxes: { name: string; x: number; y: number; w: number; h: number }[]) =>
    act(doc, { type: "setWallPhoto", closetKey: "IDF 2-05", photo: { image: { mimeType: "image/jpeg", bytesBase64: "AAAA", widthPx: 1200, heightPx: 800 }, scale: { ax: 0, ay: 0, bx: 1200, by: 0, inches: 120 }, boxes } });
  const existingJob = () => act(schoolJob({ floor2Cameras: 3 }), { type: "setClosetSetting", closetKey: "IDF 2-05", wall: "existing" });
  const column = (doc: PlotDocument) => wallFieldSet(doc).columns.find((c) => c.title === "Wall Layout IDF 2-05, Existing Conditions")!;
  const prims = (doc: PlotDocument) => column(doc).column.drawing.prims as readonly { t: string; tag?: string; s?: string }[];

  it("draws the traced wall to scale with the existing gear hatched and EDC's boxes on it", () => {
    const doc = traced(existingJob(), [{ name: "Electrical panel LP-2", x: 50, y: 50, w: 200, h: 400 }]);
    const drawn = prims(doc);
    expect(drawn.some((p) => p.tag === "existingBox")).toBe(true);
    expect(drawn.some((p) => p.tag === "existingHatch")).toBe(true);
    expect(drawn.find((p) => p.tag === "existingName")?.s).toBe("(E) Electrical panel LP-2");
    expect(drawn.some((p) => p.tag?.startsWith("gear:"))).toBe(true);
    expect(drawn.find((p) => p.tag === "tracedWords")?.s).toMatch(/^About 10'-0" wide x 6'-8" high/);
    expect(drawn.some((p) => p.tag === "misfitWords")).toBe(false);
    // Drawn to scale, the wall is no longer a reminder in the Issue box.
    expect(setWarnings(doc).some((one) => one.kind === "wallNotSurveyed")).toBe(false);
  });

  it("names the boxes that do not fit", () => {
    // Existing gear covers the whole wall.
    const doc = traced(existingJob(), [{ name: "BMS panel", x: 0, y: 0, w: 1200, h: 800 }]);
    expect(prims(doc).filter((p) => p.tag === "misfitWords").map((p) => p.s).join(" ")).toMatch(/^Does not fit on this wall: .+\. Mount it|Mount them/);
  });

  it("keeps the photo through save and reopen, and takes it off again", () => {
    const doc = traced(existingJob(), [{ name: "Alarm panel", x: 10, y: 10, w: 100, h: 100 }]);
    const back = parsePlot(serializePlot(doc));
    expect(back.wallPhotos).toEqual(doc.wallPhotos);
    const off = act(back, { type: "setWallPhoto", closetKey: "IDF 2-05", photo: null });
    expect(off.wallPhotos).toBeUndefined();
    expect(prims(off).some((p) => p.tag === "existingBox")).toBe(false);
  });
});
