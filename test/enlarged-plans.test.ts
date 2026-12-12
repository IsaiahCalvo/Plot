import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, renderIssuePdf, type PlotDocument } from "../src/document/index.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { enlargedCaption, enlargedCrop, enlargeFactor, planScaleOf, planToFrame } from "../src/document/enlarged-plans.ts";
import { devicesInEnlargedPlan } from "../src/document/print-enlarged.ts";
import { makePng } from "./underlay-fixtures.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
/** Canvas inches per printed 11x17 inch. */
const K = 24 / 11;
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument =>
  actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const sheetOf = (document: PlotDocument) => findSheet(document, S)!;

/** A floor plan at exactly 1/8" = 1'-0" on 11x17 (24/11 that in canvas inches, 2026-10-04), with a camera in the closet at (10, 5) and one far away. */
function job(): PlotDocument {
  return apply(
    createProject({ name: "Enlarged" }),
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

const crop = { xIn: 9, yIn: 4.25, widthIn: 2, heightIn: 1.5 };
const withPlan = (document = job()): PlotDocument =>
  apply(document, { type: "enlargedPlan", sheetId: S, op: "add", id: "ep1", title: "IDF 2 (2-14)", crop });

describe("enlarged plan scale math", () => {
  it("draws a 1/8 in plan four times bigger at 1/2 in, centered on the box he dragged", () => {
    const sheet = sheetOf(withPlan());
    expect(planScaleOf(sheet)).toBeCloseTo(K / 96, 9);
    const plan = sheet.enlargedPlans![0]!;
    expect(plan.paperInPerWorldIn).toBeCloseTo(K / 24, 9);
    expect(enlargeFactor(sheet, plan)).toBeCloseTo(4, 9);
    expect(plan.widthIn).toBeCloseTo(8, 9);
    expect(plan.heightIn).toBeCloseTo(6, 9);
    const shown = enlargedCrop(sheet, plan);
    expect(shown.xIn).toBeCloseTo(crop.xIn, 9);
    expect(shown.widthIn).toBeCloseTo(crop.widthIn, 9);
    const corner = planToFrame(sheet, plan, { xIn: crop.xIn, yIn: crop.yIn });
    expect(corner.xIn).toBeCloseTo(plan.xIn, 9);
    expect(corner.yIn).toBeCloseTo(plan.yIn, 9);
    expect(enlargedCaption(sheet, plan)).toBe(`Enlarged plan: IDF 2 (2-14), 1/2" = 1'-0"`);
  });

  it("drops to a smaller standard scale when a big room would not fit at 1/2 in", () => {
    const doc = apply(job(), { type: "enlargedPlan", sheetId: S, op: "add", title: "MDF", crop: { xIn: 4, yIn: 4, widthIn: 5, heightIn: 4 } });
    const plan = sheetOf(doc).enlargedPlans![0]!;
    expect(enlargedCaption(sheetOf(doc), plan)).toBe(`Enlarged plan: MDF, 1/4" = 1'-0"`);
  });

  it("shows more of the plan at the same scale when the frame grows, and keeps it inside the Viewport", () => {
    let doc = apply(withPlan(), { type: "enlargedPlan", sheetId: S, op: "frame", id: "ep1", xIn: 2, yIn: 2, widthIn: 12, heightIn: 6 });
    let plan = sheetOf(doc).enlargedPlans![0]!;
    expect(enlargedCrop(sheetOf(doc), plan).widthIn).toBeCloseTo(3, 9);
    expect(enlargeFactor(sheetOf(doc), plan)).toBeCloseTo(4, 9);
    doc = apply(doc, { type: "enlargedPlan", sheetId: S, op: "frame", id: "ep1", xIn: 100, yIn: -5 });
    plan = sheetOf(doc).enlargedPlans![0]!;
    expect(plan.xIn + plan.widthIn).toBeLessThanOrEqual(33.4); // the frame's right edge, 33.36 in on the 11x17 layout
    expect(plan.yIn).toBeGreaterThan(0);
  });

  it("says not to scale when the floor plan has no scale", () => {
    const bare = apply(createProject({ name: "Bare" }), { type: "createSheet", section: "B", buildingFloor: 1 });
    const doc = withPlan(bare);
    const plan = sheetOf(doc).enlargedPlans![0]!;
    expect(enlargedCaption(sheetOf(doc), plan)).toBe("Enlarged plan: IDF 2 (2-14), not to scale");
  });

  it("refuses an empty box", () => {
    expect(() => apply(job(), { type: "enlargedPlan", sheetId: S, op: "add", title: "X", crop: { xIn: 1, yIn: 1, widthIn: 0, heightIn: 0 } })).toThrow(/Drag a box/);
  });
});

describe("enlarged plans in the .plt", () => {
  it("round-trips, and an old job saves no field", () => {
    expect(serializePlot(job())).not.toContain("enlargedPlans");
    const doc = apply(withPlan(), { type: "enlargedPlan", sheetId: S, op: "rename", id: "ep1", title: "IDF 2A", closetId: "c-2" });
    const again = parsePlot(serializePlot(doc));
    expect(sheetOf(again).enlargedPlans).toEqual(sheetOf(doc).enlargedPlans);
    expect(sheetOf(again).enlargedPlans![0]!.closetId).toBe("c-2");
  });

  it("drops a bad entry and keeps the good one", () => {
    const raw = JSON.parse(serializePlot(withPlan()));
    raw.sections.find((s: { letter: string }) => s.letter === "B").sheets[0].enlargedPlans.push({ id: "bad", widthIn: "wide" });
    expect(sheetOf(parsePlot(JSON.stringify(raw))).enlargedPlans).toHaveLength(1);
  });

  it("removes the field when the last one is deleted", () => {
    const doc = apply(withPlan(), { type: "enlargedPlan", sheetId: S, op: "delete", id: "ep1" });
    expect(sheetOf(doc).enlargedPlans).toBeUndefined();
    expect(serializePlot(doc)).not.toContain("enlargedPlans");
  });
});

function pageStreams(pdf: Buffer): string[] {
  const text = pdf.toString("latin1");
  return [...text.matchAll(/stream\r?\n([\s\S]*?)endstream/g)].map((m) => {
    const raw = Buffer.from(m[1]!, "latin1");
    try { return inflateSync(raw).toString("latin1"); } catch { return raw.toString("latin1"); }
  });
}

describe("printing an enlarged plan", () => {
  it("puts only the Devices inside the box in the frame, at the same paper size", () => {
    const doc = withPlan();
    const sheet = sheetOf(doc);
    const inside = devicesInEnlargedPlan(doc.devices, sheet, sheet.enlargedPlans![0]!);
    expect(inside).toHaveLength(1);
    const before = doc.devices.find((d) => d.id === inside[0]!.id)!.placement;
    if (before.kind !== "placed" || inside[0]!.placement.kind !== "placed") throw new Error("not placed");
    expect(inside[0]!.placement.widthIn).toBe(before.widthIn);
  });

  it("prints the second viewport: its caption, its frame and the closet's camera again", async () => {
    const plain = pageStreams(Buffer.from(await renderIssuePdf(job()))).join("\n");
    const doc = withPlan();
    const printed = pageStreams(Buffer.from(await renderIssuePdf(doc))).join("\n");
    // Schneider's drawing title: bold Title Case, the scale on the line under it (docs/ui/viewports/DESIGN.md).
    expect(printed).toContain(`(Enlarged Plan - IDF 2 \\(2-14\\)) Tj`);
    expect(printed).toContain(`(1/2" = 1'-0") Tj`);
    expect(plain).not.toContain("Enlarged Plan");
    const name = doc.devices.find((d) => d.placement.kind === "placed" && d.placement.xIn === 10)!.name;
    const count = (text: string) => text.split(`(${name}) Tj`).length - 1;
    expect(count(printed)).toBeGreaterThan(count(plain));
    // The image Underlay prints once on the plan and once more in the frame.
    expect((printed.match(/ Do/g) ?? []).length).toBeGreaterThan((plain.match(/ Do/g) ?? []).length);
  });
});

describe("Duplicate Sheet keeps enlarged plans", () => {
  it("copies each enlarged plan with a fresh id", () => {
    const doc = apply(withPlan(), { type: "duplicateSheet", sheetId: S, buildingFloor: 2, bringDevices: false });
    const src = findSheet(doc, S)!.enlargedPlans!;
    const dup = findSheet(doc, "B2")!.enlargedPlans!;
    expect(dup).toHaveLength(1);
    expect(dup[0]!.title).toBe(src[0]!.title);
    expect(dup[0]!.widthIn).toBeCloseTo(src[0]!.widthIn, 9);
    expect(dup[0]!.id).not.toBe(src[0]!.id);
  });
});
