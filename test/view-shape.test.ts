import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { cleanShape, notchShape, shapeProblem } from "../src/document/view-shape.ts";
import { planToPaper, sheetViewports, viewportAt, viewShows } from "../src/document/viewports.ts";
import { makePng } from "./underlay-fixtures.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const K = 24 / 11;
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const sheetOf = (document: PlotDocument) => findSheet(document, S)!;
const view = (document: PlotDocument) => sheetViewports(sheetOf(document))[1]!;

function job(): PlotDocument {
  return apply(
    createProject({ name: "Shapes" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    {
      type: "placeUnderlay", sheetId: S, fileName: "plan.png", mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32,
    },
    { type: "calibrateDrawingScale", sheetId: S, a: { xIn: 1, yIn: 1 }, b: { xIn: 2, yIn: 1 }, length: "8'", apply: { kind: "thisPage" }, snapTo: K / 96 },
    { type: "enlargedPlan", sheetId: S, op: "add", id: "v2", title: "MDF", crop: { xIn: 8, yIn: 4, widthIn: 4, heightIn: 2 }, paperInPerWorldIn: K / 48, at: { xIn: 4, yIn: 4 } },
  );
}

const shape = (doc: PlotDocument, points: { xIn: number; yIn: number }[] | null): PlotDocument =>
  apply(doc, { type: "enlargedPlan", sheetId: S, op: "shape", id: "v2", points });

describe("a view's shape", () => {
  it("says what is wrong with a bad shape in plain words", () => {
    const p = (xIn: number, yIn: number) => ({ xIn, yIn });
    expect(shapeProblem([p(0, 0), p(2, 0)])).toMatch(/at least three points/);
    expect(shapeProblem([p(0, 0), p(3, 3), p(3, 0), p(0, 3)])).toMatch(/edges cross/);
    expect(shapeProblem([p(0, 0), p(0.5, 0), p(0.5, 0.5)])).toMatch(/too small/);
    expect(shapeProblem([p(0, 0), p(4, 0), p(4, 4), p(0, 4)])).toBeNull();
    // Repeated points and a point in the middle of an edge add nothing.
    expect(cleanShape([p(0, 0), p(0, 0), p(2, 0), p(4, 0), p(4, 4), p(0, 4), p(0, 0)])).toHaveLength(4);
  });

  it("cuts a notch, hides what falls in it, and keeps the plan still on the paper", () => {
    const before = view(job());
    const p = { xIn: 10, yIn: 5 };
    const doc = shape(job(), notchShape(before.frame, "top-right"));
    const after = view(doc);
    expect(after.clip.kind).toBe("polygon");
    expect(after.frame).toEqual(before.frame);
    expect(planToPaper(after, p).xIn).toBeCloseTo(planToPaper(before, p).xIn, 9);
    // The top right corner of the box is the notch: the main view is there, not this one.
    const corner = { xIn: before.frame.xIn + before.frame.widthIn - 0.2, yIn: before.frame.yIn + 0.2 };
    expect(viewportAt(sheetOf(doc), corner)?.id).toBe("main");
    expect(viewportAt(sheetOf(job()), corner)?.id).toBe("v2");
    expect(viewShows(after, { xIn: 8.1, yIn: 4.1 })).toBe(true);
  });

  it("keeps the plan still when the new shape moves the box, turned too", () => {
    let doc = apply(job(), { type: "enlargedPlan", sheetId: S, op: "rotate", id: "v2", rotationDeg: 90 });
    const before = view(doc);
    const f = before.frame;
    const tri = [{ xIn: f.xIn + 1, yIn: f.yIn + 0.5 }, { xIn: f.xIn + f.widthIn - 0.5, yIn: f.yIn + 1 }, { xIn: f.xIn + 2, yIn: f.yIn + f.heightIn - 0.25 }];
    doc = shape(doc, tri);
    const after = view(doc);
    expect(after.frame.xIn).toBeCloseTo(f.xIn + 1, 9);
    const p = { xIn: 9.5, yIn: 4.5 };
    expect(planToPaper(after, p).xIn).toBeCloseTo(planToPaper(before, p).xIn, 9);
    expect(planToPaper(after, p).yIn).toBeCloseTo(planToPaper(before, p).yIn, 9);
  });

  it("saves the shape in the job, and a rectangle saves no shape at all", () => {
    const doc = shape(job(), notchShape(view(job()).frame, "bottom-left", 1, 1));
    const text = serializePlot(doc);
    expect(text).toContain('"clip"');
    expect(view(parsePlot(text)).clip).toEqual(view(doc).clip);
    const back = shape(doc, null);
    expect(serializePlot(back)).not.toContain('"clip"');
    // A drawn shape that is just a box stays a plain rectangle.
    const f = view(job()).frame;
    const box = shape(job(), [{ xIn: f.xIn, yIn: f.yIn }, { xIn: f.xIn + 3, yIn: f.yIn }, { xIn: f.xIn + 3, yIn: f.yIn + 2 }, { xIn: f.xIn, yIn: f.yIn + 2 }]);
    expect(view(box).clip.kind).toBe("rect");
    expect(view(box).frame.widthIn).toBeCloseTo(3, 9);
  });

  it("refuses a crossing or tiny shape and leaves the view as it was", () => {
    const f = view(job()).frame;
    expect(() => shape(job(), [{ xIn: f.xIn, yIn: f.yIn }, { xIn: f.xIn + 3, yIn: f.yIn + 3 }, { xIn: f.xIn + 3, yIn: f.yIn }, { xIn: f.xIn, yIn: f.yIn + 3 }])).toThrow(/edges cross/);
    expect(() => shape(job(), [{ xIn: 5, yIn: 5 }, { xIn: 5.2, yIn: 5 }, { xIn: 5.1, yIn: 5.2 }])).toThrow(/too small/);
  });

  it("stretches the shape with the frame when he resizes it", () => {
    let doc = shape(job(), notchShape(view(job()).frame, "top-left"));
    const f = view(doc).frame;
    doc = apply(doc, { type: "enlargedPlan", sheetId: S, op: "frame", id: "v2", xIn: f.xIn, yIn: f.yIn, widthIn: f.widthIn / 2, heightIn: f.heightIn });
    const clip = view(doc).clip;
    expect(clip.kind === "polygon" && Math.max(...clip.points.map((p) => p.xIn))).toBeCloseTo(f.xIn + f.widthIn / 2, 9);
  });
});

describe("plot viewport set --shape | --notch | --rect", () => {
  const cli = useJob(async () => {});

  it("cuts, draws and clears a view's shape, and refuses a crossing one", async () => {
    await cli.ok("viewport", "add", JOB, "--sheet", "B01", "--crop", "8,4,4,2", "--at", "4,4", "--size", "6,4");
    await cli.ok("viewport", "set", JOB, "B01/2", "--notch", "tr,2,1.5");
    let list = await cli.ok("viewport", "list", JOB, "--sheet", "B01");
    expect(list[1].shape).toEqual([[4, 4], [8, 4], [8, 5.5], [10, 5.5], [10, 8], [4, 8]]);
    const bad = await cli.fails("viewport", "set", JOB, "B01/2", "--shape", "4,4 8,8 8,4 4,8");
    expect(bad.error).toMatch(/edges cross/);
    await cli.ok("viewport", "set", JOB, "B01/2", "--shape", "4,4 10,4 7,8");
    list = await cli.ok("viewport", "list", JOB, "--sheet", "B01");
    expect(list[1].shape).toHaveLength(3);
    expect((await cli.fails("viewport", "set", JOB, "B01/2", "--notch", "middle")).error).toMatch(/takes a corner/);
    await cli.ok("viewport", "set", JOB, "B01/2", "--rect");
    list = await cli.ok("viewport", "list", JOB, "--sheet", "B01");
    expect(list[1].shape).toBe("rectangle");
  });
});
