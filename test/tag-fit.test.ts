import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { paperTagsFor, sheetBubbleIn, tagFitOf } from "../src/document/print-devices.ts";
import { bubbleDiameterIn, COMPACT_BUBBLE } from "../src/document/tag-bubble.ts";
import { findSheet } from "../src/document/sheet.ts";

/**
 * Nov 9 look pass, gap 1: bubbles too big for the plan. One ring size through
 * the job, Schneider's usual 27 pt or its 20 pt for small or crowded plans
 * (SE-011 against Project Galaxy and 550 Madison).
 */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

/** A plan Sheet with `count` cameras on a grid `stepIn` apart, split bubbles on. */
function job(count: number, stepIn: number, scale?: string): PlotDocument {
  let doc = act(createProject({ name: "Fit" }), { type: "createSheet", section: "B" });
  doc = act(doc, { type: "setTagStyle", style: "bubble" });
  if (scale) doc = act(doc, { type: "setDrawingScale", sheetId: "B1", label: scale });
  const across = Math.ceil(Math.sqrt(count));
  for (let n = 0; n < count; n += 1) {
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 6 + (n % across) * stepIn, yIn: 5 + Math.floor(n / across) * stepIn });
  }
  return doc;
}

describe("the job's bubble ring", () => {
  it("is Schneider's usual ring on an open plan at 1/16 in", () => {
    const doc = job(12, 3, '1/16" = 1\'-0"');
    expect(tagFitOf(doc)).toBe("regular");
    expect(sheetBubbleIn(doc, doc.devices)).toBe(bubbleDiameterIn(13.5));
  });

  it("keeps Schneider's usual ring on a small-scale plan with room for it (third look pass: Hillsdale's 4.4 pt words)", () => {
    const doc = job(12, 3, '3/64" = 1\'-0"');
    expect(tagFitOf(doc)).toBe("regular");
    expect(sheetBubbleIn(doc, doc.devices)).toBe(bubbleDiameterIn(13.5));
  });

  it("is the small ring once a plan is crowded: bubbles that cannot sit by their symbols", () => {
    expect(tagFitOf(job(36, 3))).toBe("regular");
    expect(tagFitOf(job(36, 0.45))).toBe("compact");
  });

  it("draws every bubble on every plan at the one size", () => {
    const doc = job(36, 0.45);
    const sizes = [...paperTagsFor(doc, findSheet(doc, "B1")!).values()].map((tag) => Math.round((tag.box.right - tag.box.left) * 1000));
    expect(new Set(sizes)).toEqual(new Set([Math.round(bubbleDiameterIn(13.5, "compact") * 1000)]));
  });

  it("takes his pick over Auto, saves it, and one undo step brings Auto back", () => {
    let doc = job(36, 0.45);
    doc = act(doc, { type: "setTagFit", fit: "regular" });
    expect(tagFitOf(doc)).toBe("regular");
    expect(tagFitOf(parsePlot(serializePlot(doc)))).toBe("regular");
    doc = act(doc, { type: "setTagFit", fit: "auto" });
    expect(tagFitOf(doc)).toBe("compact");
    expect(tagFitOf(act(job(12, 3), { type: "setTagFit", fit: "compact" }))).toBe("compact");
  });

  it("settles a tag he set by its symbol against the symbol at the new ring, with no stub of a leader", () => {
    let doc = job(1, 3);
    const id = doc.devices[0]!.id;
    // Set against the symbol when rings were a third larger.
    doc = act(doc, { type: "setDeviceTag", deviceIds: [id], at: { dxIn: 0.75, dyIn: 0 } });
    const tag = paperTagsFor(doc, findSheet(doc, "B1")!).get(id)!;
    expect(tag.leader).toBeUndefined();
    const r = (tag.box.right - tag.box.left) / 2;
    expect(tag.box.left + r).toBeLessThan(0.75);
  });
});

describe("hand-set bubbles after the ring changes size", () => {
  it("lets a hand-set bubble that lands on another find its own clear spot", () => {
    let doc = job(2, 0.25);
    // Both dragged to the same side, a quarter inch apart: their rings would lap.
    doc = act(doc, { type: "setDeviceTag", deviceIds: doc.devices.map((device) => device.id), at: { dxIn: 0, dyIn: -0.45 } });
    const tags = paperTagsFor(doc, findSheet(doc, "B1")!);
    const centers = doc.devices.map((device) => {
      const tag = tags.get(device.id)!;
      const p = device.placement as { xIn: number; yIn: number };
      return { x: p.xIn + (tag.box.left + tag.box.right) / 2, y: p.yIn + (tag.box.top + tag.box.bottom) / 2, r: (tag.box.right - tag.box.left) / 2 };
    });
    expect(Math.hypot(centers[0]!.x - centers[1]!.x, centers[0]!.y - centers[1]!.y)).toBeGreaterThanOrEqual(centers[0]!.r + centers[1]!.r - 0.002);
  });

  it("brings a hand-set bubble dragged past the frame back inside it (Watchung SPK-1-177)", () => {
    let doc = job(1, 1);
    doc = act(doc, { type: "setDeviceTag", deviceIds: [doc.devices[0]!.id], at: { dxIn: 0, dyIn: -5.9 } });
    const tag = paperTagsFor(doc, findSheet(doc, "B1")!).get(doc.devices[0]!.id)!;
    const p = doc.devices[0]!.placement as { yIn: number };
    expect(p.yIn + tag.box.top).toBeGreaterThanOrEqual(0);
  });

  it("drops a hand-set spot that covers another Device's symbol (Saddle River's amplifiers)", () => {
    let doc = job(2, 0.6);
    const [a, b] = doc.devices;
    const pa = a!.placement as { xIn: number; yIn: number };
    const pb = b!.placement as { xIn: number; yIn: number };
    // The first one's bubble is dragged right onto the second one's symbol.
    doc = act(doc, { type: "setDeviceTag", deviceIds: [a!.id], at: { dxIn: pb.xIn - pa.xIn, dyIn: pb.yIn - pa.yIn } });
    const tag = paperTagsFor(doc, findSheet(doc, "B1")!).get(a!.id)!;
    const cx = pa.xIn + (tag.box.left + tag.box.right) / 2;
    const cy = pa.yIn + (tag.box.top + tag.box.bottom) / 2;
    const r = (tag.box.right - tag.box.left) / 2;
    expect(Math.hypot(cx - pb.xIn, cy - pb.yIn)).toBeGreaterThan(r);
  });
});
