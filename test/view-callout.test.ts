import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { calloutArea, calloutPrims, calloutTag, sheetCalloutPrims, titleBubblePrims } from "../src/document/view-callout.ts";
import { notchShape } from "../src/document/view-shape.ts";
import { sheetViewports } from "../src/document/viewports.ts";
import { makePng } from "./underlay-fixtures.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const K = 24 / 11;
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const sheetOf = (document: PlotDocument) => findSheet(document, S)!;
const op = (o: Record<string, unknown>) => ({ type: "enlargedPlan", sheetId: S, ...o }) as Action;

function job(): PlotDocument {
  return apply(
    createProject({ name: "Callouts" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    {
      type: "placeUnderlay", sheetId: S, fileName: "plan.png", mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32,
    },
    { type: "calibrateDrawingScale", sheetId: S, a: { xIn: 1, yIn: 1 }, b: { xIn: 2, yIn: 1 }, length: "8'", apply: { kind: "thisPage" }, snapTo: K / 96 },
    op({ op: "add", id: "v2", title: "MDF", crop: { xIn: 8, yIn: 4, widthIn: 4, heightIn: 2 }, paperInPerWorldIn: K / 48, at: { xIn: 4, yIn: 4 } }),
  );
}

const tags = (prims: { tag?: string }[]) => [...new Set(prims.map((p) => p.tag))];
const texts = (prims: { t: string; s?: string }[]) => prims.filter((p) => p.t === "text").map((p) => p.s);

describe("a view's callout on the main plan", () => {
  it("is off until he turns it on, and saves nothing then", () => {
    expect(sheetCalloutPrims(sheetOf(job()))).toEqual([]);
    expect(serializePlot(job())).not.toContain('"callout"');
  });

  it("draws a box around what the view shows, a leader and a bubble tagged 1/B01, and the title wears the same bubble", () => {
    const doc = apply(job(), op({ op: "callout", id: "v2", callout: "box" }));
    const sheet = sheetOf(doc);
    const vp = sheetViewports(sheet)[1]!;
    expect(calloutTag(sheet, vp)).toBe("1/B01");
    const prims = calloutPrims(sheet, vp);
    expect(tags(prims)).toEqual(["calloutBox", "calloutLeader", "calloutBubble"]);
    expect(texts(prims)).toEqual(["1", "B01"]);
    // The box hugs the crop he dragged: 8,4 to 12,6 in the plan's inches.
    const box = prims.find((p) => p.tag === "calloutBox") as { pts: [number, number][] };
    const xs = box.pts.map((p) => p[0]);
    expect(Math.min(...xs)).toBeCloseTo(8, 6);
    expect(Math.max(...xs)).toBeCloseTo(12, 6);
    expect(texts(titleBubblePrims(sheet, vp))).toEqual(["1", "B01"]);
    expect(sheetOf(parsePlot(serializePlot(doc))).enlargedPlans![0]!.callout).toBe("box");
  });

  it("follows the view when he pans it, turns it or cuts its shape, and goes with it when he deletes it", () => {
    let doc = apply(job(), op({ op: "callout", id: "v2", callout: "cloud" }));
    doc = apply(doc, op({ op: "center", id: "v2", centerXIn: 20, centerYIn: 10 }));
    let area = calloutArea(sheetViewports(sheetOf(doc))[1]!);
    expect(Math.min(...area.map((p) => p.xIn))).toBeCloseTo(18, 6);
    expect(tags(sheetCalloutPrims(sheetOf(doc)))[0]).toBe("calloutCloud");
    doc = apply(doc, op({ op: "rotate", id: "v2", rotationDeg: 90 }));
    area = calloutArea(sheetViewports(sheetOf(doc))[1]!);
    // Turned a quarter, the area stands 2 wide and 4 tall about the same middle.
    expect(Math.max(...area.map((p) => p.xIn)) - Math.min(...area.map((p) => p.xIn))).toBeCloseTo(2, 6);
    const vp = sheetViewports(sheetOf(doc))[1]!;
    doc = apply(doc, op({ op: "shape", id: "v2", points: notchShape(vp.frame, "top-left") }));
    expect(calloutArea(sheetViewports(sheetOf(doc))[1]!)).toHaveLength(6);
    doc = apply(doc, op({ op: "delete", id: "v2" }));
    expect(sheetCalloutPrims(sheetOf(doc))).toEqual([]);
  });

  it("renumbers with the views: the second view added is 2/B01 until the first one goes", () => {
    let doc = apply(job(), op({ op: "add", id: "v3", title: "IDF", crop: { xIn: 20, yIn: 10, widthIn: 3, heightIn: 2 }, paperInPerWorldIn: K / 48, at: { xIn: 4, yIn: 12 } }), op({ op: "callout", id: "v3", callout: "box" }));
    expect(texts(sheetCalloutPrims(sheetOf(doc)))).toEqual(["2", "B01"]);
    doc = apply(doc, op({ op: "delete", id: "v2" }));
    expect(texts(sheetCalloutPrims(sheetOf(doc)))).toEqual(["1", "B01"]);
  });
});

describe("plot viewport --callout", () => {
  const cli = useJob(async () => {});

  it("turns a view's callout on and off and lists its tag", async () => {
    await cli.ok("viewport", "add", JOB, "--sheet", "B01", "--crop", "8,4,4,2", "--at", "4,4", "--size", "6,4", "--callout", "box");
    let list = await cli.ok("viewport", "list", JOB, "--sheet", "B01");
    expect(list[1]).toMatchObject({ callout: "box", tag: "1/B01" });
    await cli.ok("viewport", "set", JOB, "B01/2", "--callout", "cloud");
    expect((await cli.ok("viewport", "list", JOB, "--sheet", "B01"))[1].callout).toBe("cloud");
    expect((await cli.fails("viewport", "set", JOB, "B01/2", "--callout", "star")).error).toMatch(/box, cloud or none/);
    await cli.ok("viewport", "set", JOB, "B01/2", "--callout", "none");
    list = await cli.ok("viewport", "list", JOB, "--sheet", "B01");
    expect(list[1].callout).toBe("none");
  });
});
