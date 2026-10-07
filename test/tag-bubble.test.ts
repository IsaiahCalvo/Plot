import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { BUBBLE_STROKE_IN, bubbleDiameterIn, bubbleLayout, bubblesOn, bubbleSvg, bubbleTextOf, bubbleWordsFit } from "../src/document/tag-bubble.ts";
import { bubbleWordWidthIn } from "../src/document/print-tag-font.ts";
import { MIN_TAG_PT } from "../src/document/device.ts";
import { paperTagsFor, sheetBubbleIn } from "../src/document/print-devices.ts";
import { BUILTIN_A1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { findSheet } from "../src/document/sheet.ts";

function act(document: PlotDocument, action: PlotAction): PlotDocument {
  return applyAction({ document, action });
}

function job(): PlotDocument {
  let doc = act(createProject({ name: "Bubble" }), { type: "createSheet", section: "B" });
  doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_A1, cableTypes: builtinTypicalsLibrary().cableTypes, id: "t-a1" });
  doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-d", xIn: 5, yIn: 5 });
  doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 9, yIn: 5 });
  return doc;
}

describe("the split bubble", () => {
  it("stays a plain tag until a Device has a Typical or Cable, then turns on by itself", () => {
    let doc = job();
    expect(bubblesOn(doc)).toBe(false);
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices[0]!.id], value: { kind: "ref", typicalId: "t-a1" } });
    expect(bubblesOn(doc)).toBe(true);
    expect(bubbleTextOf(doc, doc.devices[0]!)).toEqual({ name: "D-1-01", cable: "L", typical: "A1" });
    // The other Device is blank on both halves: not used on this job.
    expect(bubbleTextOf(doc, doc.devices[1]!)).toEqual({ name: "C-1-01", cable: "", typical: "" });
    expect(bubblesOn(act(doc, { type: "setTagStyle", style: "name" }))).toBe(false);
    expect(bubblesOn(act(job(), { type: "setTagStyle", style: "bubble" }))).toBe(true);
  });

  it("gives every bubble on a Sheet one size, the size its longest words need", () => {
    const small = bubbleDiameterIn([{ name: "C-1-01", cable: "A1", typical: "N1" }], 9);
    const long = bubbleDiameterIn([{ name: "C-1-01", cable: "A1", typical: "N1" }, { name: "WAP-12-104", cable: "(2)E1", typical: "TBD" }], 9);
    expect(long).toBeGreaterThan(small);
    let doc = act(job(), { type: "setTagStyle", style: "bubble" });
    const sheet = findSheet(doc, "B1")!;
    const tags = paperTagsFor(doc, sheet);
    const sizes = [...tags.values()].map((tag) => tag.box.right - tag.box.left);
    expect(new Set(sizes).size).toBe(1);
    expect(sizes[0]).toBeCloseTo(sheetBubbleIn(doc, doc.devices)!, 6);
    doc = act(doc, { type: "setTagStyle", style: "name" });
    expect([...paperTagsFor(doc, sheet).values()][0]!.bubbleIn).toBeUndefined();
  });

  it("draws TBD, -- and an empty half the same on screen as on paper", () => {
    const svg = bubbleSvg({ name: "D-1-01", cable: "--", typical: "TBD" }, 0.5, 9).svg;
    expect(svg).toContain(">--</text>");
    expect(svg).toContain(">TBD</text>");
    const blank = bubbleSvg({ name: "D-1-01", cable: "", typical: "" }, 0.5, 9).svg;
    expect(blank).not.toContain("tb-cable");
    expect(blank).not.toContain("tb-typical");
  });

  it("is set Schneider's way: heavy ring, one narrow size, type about a quarter of the circle (SE-011 B08)", () => {
    // Ring 1.0 to 1.8 pt on Arch D, never lighter than the symbols' 1.2 pt.
    expect(BUBBLE_STROKE_IN * 72).toBeGreaterThanOrEqual(1.1);
    expect(BUBBLE_STROKE_IN * 72).toBeLessThanOrEqual(1.8);
    const d = bubbleDiameterIn([{ name: "D-1-01", cable: "L", typical: "A1" }], 9) * 72;
    // Schneider's B02: 6.29 pt words in a 27 pt ring; Plot's default 6.19 pt tags in 27.5 (UI audit 21).
    expect(9 / d).toBeGreaterThanOrEqual(0.22);
    expect(9 / d).toBeLessThanOrEqual(0.26);
    expect((BUBBLE_STROKE_IN * 72) / d).toBeGreaterThanOrEqual(0.02);
    const layout = bubbleLayout(d / 72, 9);
    expect(new Set([layout.name.sizePt, layout.cable.sizePt, layout.typical.sizePt])).toEqual(new Set([9]));
  });

  it("grows the circle until every word fits its part, at the smallest tag size too", () => {
    for (const size of [MIN_TAG_PT, 9, 12]) {
      const text = { name: "WAP-12-104", cable: "(2)E1", typical: "TBD" };
      const d = bubbleDiameterIn([text], size);
      expect(bubbleWordsFit(text, d / 2, size)).toBe(true);
      const r = d / 2;
      const layout = bubbleLayout(d, size);
      // Each code stays right of the half line and inside the ring.
      const w = bubbleWordWidthIn(text.cable, size);
      expect(-layout.cable.dx - w / 2).toBeGreaterThan(0);
      expect(Math.hypot(-layout.cable.dx + w / 2, layout.cable.dy + ((size / 72) * 0.72) / 2)).toBeLessThan(r);
      const nameW = bubbleWordWidthIn(text.name, size);
      expect(Math.hypot(nameW / 2, -layout.name.dy + ((size / 72) * 0.72) / 2)).toBeLessThan(r);
    }
  });

  it("draws each word on the desk at its printed length", () => {
    const svg = bubbleSvg({ name: "D-1-01", cable: "L", typical: "A1" }, 0.6, 9).svg;
    const unit = 10 / (9 / 72);
    const length = Math.round(bubbleWordWidthIn("D-1-01", 9) * unit * 100) / 100;
    expect(svg).toContain(`textLength="${length}"`);
    expect(svg).toContain(`stroke-width="${Math.round(BUBBLE_STROKE_IN * unit * 100) / 100}"`);
  });

  it("prints the bubble's words in the issued PDF", async () => {
    let doc = job();
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices[0]!.id], value: { kind: "ref", typicalId: "t-a1" } });
    doc = act(doc, { type: "setDeviceLinkText", deviceId: doc.devices[1]!.id, field: "typical", text: "TBD" });
    const bytes = await renderIssuePdf(doc, { kind: "range", from: 1, to: 1 });
    const text = Buffer.from(bytes).toString("latin1");
    expect(text).toContain("(D-1-01) Tj");
    expect(text).toContain("(A1) Tj");
    expect(text).toContain("(TBD) Tj");
    // Regular Arial Narrow (embedded Liberation Sans Narrow, UI audit 21), one size for name and codes, no bold: a new job's 13.5 pt tags.
    expect(text).toMatch(/\/ArialNarrow 13.5 Tf\n100 Tz\n[^\n]+ Td\n\(D-1-01\) Tj/);
    expect(text).toMatch(/\/ArialNarrow 13.5 Tf\n100 Tz\n[^\n]+ Td\n\(A1\) Tj/);
    expect(text).not.toMatch(/\/F2 [\d.]+ Tf\n100 Tz\n[^\n]+\n[^\n]+ Td\n\(A1\) Tj/);
  });
});
