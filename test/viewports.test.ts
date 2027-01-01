import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { pageToPdf } from "../src/document/pdf-write.ts";
import { devicesInView, viewportCm } from "../src/document/print-enlarged.ts";
import { scheduleRowsOf } from "../src/document/schedule.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import {
  paperToPlan,
  parseViewScale,
  planToPaper,
  sheetViewports,
  snapFrame,
  viewportAt,
  viewportCamOf,
  viewportScaleLabel,
  viewportsShowing,
  viewportTitle,
  viewShows,
} from "../src/document/viewports.ts";
import { makePng } from "./underlay-fixtures.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
/** Canvas inches per printed 11x17 inch: a Drawing Scale reads true on 11x17 (2026-10-04). */
const K = 24 / 11;
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument =>
  actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const sheetOf = (document: PlotDocument) => findSheet(document, S)!;

/** B01 at 1/8" = 1'-0" with a camera in the MDF at (10, 5) and one far away at (20, 15). */
function viewportJob(): PlotDocument {
  return apply(
    createProject({ name: "Views" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    {
      type: "placeUnderlay", sheetId: S, fileName: "plan.png", mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32,
    },
    { type: "calibrateDrawingScale", sheetId: S, a: { xIn: 1, yIn: 1 }, b: { xIn: 2, yIn: 1 }, length: "8'", apply: { kind: "thisPage" }, snapTo: K / 96 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 10, yIn: 5 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 20, yIn: 15 },
  );
}

const mdf = { xIn: 8, yIn: 4, widthIn: 4, heightIn: 2 };
const withMdf = (document = viewportJob()): PlotDocument =>
  apply(document, { type: "enlargedPlan", sheetId: S, op: "add", id: "v2", title: "MDF (120)", crop: mdf, paperInPerWorldIn: K / 48 });

describe("the viewports list", () => {
  it("is the main view alone on an old job, built from what the Sheet already stores", () => {
    const sheet = sheetOf(viewportJob());
    const views = sheetViewports(sheet);
    expect(views).toHaveLength(1);
    const box = viewportBoxInches(sheet);
    expect(views[0]).toMatchObject({ id: "main", number: 1, kind: "main", k: 1, rotationDeg: 0, locked: false });
    expect(views[0]!.frame).toEqual({ xIn: box.x, yIn: box.y, widthIn: box.w, heightIn: box.h });
    expect(views[0]!.paperInPerWorldIn).toBeCloseTo(K / 96, 9);
    expect(viewportTitle(views[0]!)).toBe("");
  });

  it("adds a 1/4 in view at twice the plan, titled the Schneider way", () => {
    const views = sheetViewports(sheetOf(withMdf()));
    expect(views).toHaveLength(2);
    const vp = views[1]!;
    expect(vp.number).toBe(2);
    expect(vp.k).toBeCloseTo(2, 9);
    expect(vp.frame.widthIn).toBeCloseTo(8, 9);
    expect(viewportTitle(vp)).toBe("Enlarged Plan - MDF (120)");
    expect(viewportScaleLabel(vp)).toBe(`1/4" = 1'-0"`);
  });

  it("maps plan to paper and back, turned too", () => {
    let doc = withMdf();
    for (const deg of [0, 90, 33]) {
      doc = apply(doc, { type: "enlargedPlan", sheetId: S, op: "rotate", id: "v2", rotationDeg: deg });
      const vp = sheetViewports(sheetOf(doc))[1]!;
      const p = { xIn: 10.3, yIn: 4.6 };
      const back = paperToPlan(vp, planToPaper(vp, p));
      expect(back.xIn).toBeCloseTo(p.xIn, 9);
      expect(back.yIn).toBeCloseTo(p.yIn, 9);
      expect(viewShows(vp, { xIn: 10, yIn: 5 })).toBe(true);
      expect(viewShows(vp, { xIn: 20, yIn: 15 })).toBe(false);
    }
  });

  it("gives the Viewport camera that shows the view in its own frame", () => {
    const vp = sheetViewports(sheetOf(withMdf()))[1]!;
    const cam = viewportCamOf(vp);
    // local = cam + plan * zoom: the crop's corner lands on the frame's corner.
    expect(cam.zoom).toBeCloseTo(2, 9);
    expect(cam.xIn + mdf.xIn * cam.zoom).toBeCloseTo(0, 9);
    expect(cam.yIn + mdf.yIn * cam.zoom).toBeCloseTo(0, 9);
  });

  it("finds the view under a paper point, the added one over the main one", () => {
    const sheet = sheetOf(withMdf());
    const vp = sheetViewports(sheet)[1]!;
    expect(viewportAt(sheet, { xIn: vp.frame.xIn + 1, yIn: vp.frame.yIn + 1 })?.id).toBe("v2");
    expect(viewportAt(sheet, { xIn: 2, yIn: 20 })?.id).toBe("main");
    expect(viewportAt(sheet, { xIn: 35, yIn: 1 })).toBeNull();
    expect(viewportsShowing(sheet, { xIn: 10, yIn: 5 }).map((v) => v.id)).toEqual(["main", "v2"]);
  });
});

describe("stored views and their changes", () => {
  it("opens an old job unchanged and saves it byte for byte", () => {
    const text = serializePlot(parsePlot(serializePlot(viewportJob())));
    expect(text).not.toContain("enlargedPlans");
    expect(serializePlot(parsePlot(text))).toBe(text);
  });

  it("round-trips turn, lock and hidden layers, and an untouched G14 view saves none of them", () => {
    const plain = serializePlot(withMdf());
    expect(plain).not.toMatch(/rotationDeg|"locked": true|hiddenLayerIds/);
    const doc = apply(
      withMdf(),
      { type: "enlargedPlan", sheetId: S, op: "rotate", id: "v2", rotationDeg: 450 },
      { type: "enlargedPlan", sheetId: S, op: "layers", id: "v2", hiddenLayerIds: ["layer-cameras"] },
      { type: "enlargedPlan", sheetId: S, op: "lock", id: "v2", locked: true },
    );
    const plan = sheetOf(parsePlot(serializePlot(doc))).enlargedPlans![0]!;
    expect(plan).toMatchObject({ rotationDeg: 90, locked: true, hiddenLayerIds: ["layer-cameras"] });
  });

  it("refuses a new scale or a pan on a locked view, and says how to unlock it", () => {
    const doc = apply(withMdf(), { type: "enlargedPlan", sheetId: S, op: "lock", id: "v2", locked: true });
    expect(() => apply(doc, { type: "enlargedPlan", sheetId: S, op: "scale", id: "v2", paperInPerWorldIn: K / 24 })).toThrow(/MDF \(120\) is locked\. Unlock it to change its scale\./);
    expect(() => apply(doc, { type: "enlargedPlan", sheetId: S, op: "center", id: "v2", centerXIn: 3, centerYIn: 3 })).toThrow(/locked/);
    // The frame still moves: that does not change what it shows.
    const moved = apply(doc, { type: "enlargedPlan", sheetId: S, op: "frame", id: "v2", xIn: 3, yIn: 3 });
    expect(sheetOf(moved).enlargedPlans![0]!.xIn).toBeCloseTo(3, 9);
  });

  it("slides what a view shows with center", () => {
    const doc = apply(withMdf(), { type: "enlargedPlan", sheetId: S, op: "center", id: "v2", centerXIn: 20, centerYIn: 15 });
    const vp = sheetViewports(sheetOf(doc))[1]!;
    expect(viewShows(vp, { xIn: 20, yIn: 15 })).toBe(true);
    expect(viewShows(vp, { xIn: 10, yIn: 5 })).toBe(false);
  });
});

describe("one Device, however many views show it", () => {
  it("keeps the device list, the schedules and Issue's warnings the same", () => {
    const before = viewportJob();
    const after = apply(withMdf(before), { type: "enlargedPlan", sheetId: S, op: "add", id: "v3", title: "Whole floor", crop: { xIn: 0, yIn: 0, widthIn: 30, heightIn: 20 }, paperInPerWorldIn: 1 / 192 });
    expect(after.devices).toHaveLength(before.devices.length);
    expect(scheduleRowsOf(after, "camera")).toHaveLength(scheduleRowsOf(before, "camera").length);
    expect(issueWarnings(after)).toEqual(issueWarnings(before));
  });

  it("draws the Device in each view that shows it, moved and at its own size", () => {
    const doc = withMdf();
    const sheet = sheetOf(doc);
    const vp = sheetViewports(sheet)[1]!;
    const shown = devicesInView(doc.devices, sheet, vp);
    expect(shown).toHaveLength(1);
    const own = doc.devices.find((d) => d.id === shown[0]!.id)!;
    if (own.placement.kind !== "placed" || shown[0]!.placement.kind !== "placed") throw new Error("not placed");
    expect(shown[0]!.placement.widthIn).toBe(own.placement.widthIn);
  });

  it("hides a layer in one view only", () => {
    const doc = apply(withMdf(), { type: "enlargedPlan", sheetId: S, op: "layers", id: "v2", hiddenLayerIds: [viewportJob().devices[0]!.layerId] });
    const sheet = sheetOf(doc);
    expect(devicesInView(doc.devices, sheet, sheetViewports(sheet)[1]!)).toHaveLength(0);
    expect(devicesInView(doc.devices, sheet, sheetViewports(sheet)[0]!)).toHaveLength(2);
  });
});

describe("print transform", () => {
  it("draws a main-plan point where the view puts it, turned or not", () => {
    for (const deg of [0, 90, 30]) {
      const doc = apply(withMdf(), { type: "enlargedPlan", sheetId: S, op: "rotate", id: "v2", rotationDeg: deg });
      const sheet = sheetOf(doc);
      const vp = sheetViewports(sheet)[1]!;
      const [a, b, c, d, e, f] = viewportCm(sheet, vp).split(" ").slice(0, 6).map(Number) as [number, number, number, number, number, number];
      const box = viewportBoxInches(sheet);
      const p = { xIn: 9.5, yIn: 4.75 };
      const P = pageToPdf(box.x + p.xIn, box.y + p.yIn);
      const at = planToPaper(vp, p);
      const want = pageToPdf(at.xIn, at.yIn);
      // Within a tenth of a point: the page writes its numbers rounded.
      expect(Math.abs(a * P.x + c * P.y + e - want.x)).toBeLessThan(0.1);
      expect(Math.abs(b * P.x + d * P.y + f - want.y)).toBeLessThan(0.1);
    }
  });
});

describe("snapping and scales", () => {
  it("snaps an edge to another view's edge, else to the 1/8 in grid", () => {
    const other = { xIn: 10, yIn: 2, widthIn: 5, heightIn: 4 };
    const near = snapFrame({ xIn: 10.07, yIn: 8.33, widthIn: 3, heightIn: 2 }, [other]);
    expect(near.frame.xIn).toBeCloseTo(10, 9);
    expect(near.guides).toContainEqual({ axis: "x", at: 10 });
    expect(near.frame.yIn).toBeCloseTo(8.375, 9);
    const sized = snapFrame({ xIn: 1, yIn: 1, widthIn: 13.95, heightIn: 2.01 }, [other], "resize");
    expect(sized.frame.widthIn).toBeCloseTo(14, 9);
  });

  it("reads the scales he types", () => {
    expect(parseViewScale(`1/4"`)).toBeCloseTo((1 / 48) * K, 12);
    expect(parseViewScale(`1/4" = 1'-0"`)).toBeCloseTo((1 / 48) * K, 12);
    expect(parseViewScale("3/16")).toBeCloseTo((3 / 192) * K, 12);
    expect(parseViewScale("1 1/2")).toBeCloseTo((1.5 / 12) * K, 12);
    expect(parseViewScale("1:96")).toBeCloseTo((1 / 96) * K, 12);
    expect(parseViewScale("big")).toBeNull();
  });
});

describe("plot viewport list|add|set|remove", () => {
  const cli = useJob(async (c) => {
    await c.ok("device", "add", JOB, "--sheet", "B01", "--block", "C", "--at", "10,5");
  });

  it("lists the main view, adds one, changes it and removes it, each as one undo step", async () => {
    let list = await cli.ok("viewport", "list", JOB, "--sheet", "B01");
    expect(list.map((v: { viewport: string }) => v.viewport)).toEqual(["B01/1"]);
    await cli.ok("viewport", "add", JOB, "--sheet", "B01", "--crop", "8,4,4,2", "--title", "MDF (120)", "--at", "2,2");
    list = await cli.ok("viewport", "list", JOB, "--sheet", "B01");
    expect(list[1]).toMatchObject({ viewport: "B01/2", title: "Enlarged Plan - MDF (120)", at: [2, 2] });
    // --at alone keeps the size the crop and scale give, not the main view's.
    expect(list[1].size[0]).toBeLessThan(20);
    expect(list[1].devices).toHaveLength(1);
    await cli.ok("viewport", "set", JOB, "B01/2", "--rotate", "90", "--lock");
    const locked = await cli.fails("viewport", "set", JOB, "B01/2", "--scale", "3/8");
    expect(locked.error).toMatch(/is locked\. Unlock it to change its scale/);
    await cli.ok("viewport", "set", JOB, "B01/2", "--unlock", "--scale", "3/8");
    list = await cli.ok("viewport", "list", JOB, "--sheet", "B01");
    // A plan with no scale says so; the doc tests above cover the scaled plan.
    expect(list[1]).toMatchObject({ scale: "Not to scale", rotationDeg: 90, locked: false });
    expect((await cli.fails("viewport", "set", JOB, "B01/1", "--scale", "1/4")).error).toMatch(/main view/);
    expect((await cli.fails("viewport", "remove", JOB, "B01/1")).error).toMatch(/not the main one/);
    expect((await cli.fails("viewport", "set", JOB, "B01/9", "--title", "X")).error).toMatch(/has no view 9/);
    await cli.ok("viewport", "remove", JOB, "B01/2");
    expect(await cli.ok("viewport", "list", JOB, "--sheet", "B01")).toHaveLength(1);
    // The Device was never the view's: it stays.
    expect((await cli.ok("device", "list", JOB)).length ?? 1).toBeGreaterThan(0);
  });
});

describe("frame snap goes by the screen, not the paper (drag audit, 2026-11-09)", () => {
  it("reaches 6 screen px at every zoom", async () => {
    const { frameSnapAt } = await import("../src/document/viewports.ts");
    expect(frameSnapAt(30).tolIn * 30).toBeCloseTo(6);
    expect(frameSnapAt(192).tolIn * 192).toBeCloseTo(6);
  });

  it("keeps the 1/8 in grid at Fit and halves it until a step is 8 px or less", async () => {
    const { frameSnapAt, VIEW_GRID_IN } = await import("../src/document/viewports.ts");
    expect(frameSnapAt(30).gridIn).toBe(VIEW_GRID_IN);
    expect(frameSnapAt(96).gridIn).toBe(VIEW_GRID_IN / 2);
    expect(frameSnapAt(192).gridIn * 192).toBeLessThanOrEqual(8);
  });

  it("snaps a frame within the given reach only", async () => {
    const { snapFrame } = await import("../src/document/viewports.ts");
    const other = { xIn: 10, yIn: 10, widthIn: 4, heightIn: 4 };
    const near = snapFrame({ xIn: 10.05, yIn: 20, widthIn: 2, heightIn: 2 }, [other], "move", { tolIn: 0.06, gridIn: 0.001 });
    expect(near.frame.xIn).toBeCloseTo(10);
    const far = snapFrame({ xIn: 10.1, yIn: 20, widthIn: 2, heightIn: 2 }, [other], "move", { tolIn: 0.06, gridIn: 0.001 });
    expect(far.frame.xIn).toBeCloseTo(10.1);
  });
});
