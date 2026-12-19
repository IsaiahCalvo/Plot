import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { BUBBLE_MIN_DIAMETER_RATIO, BUBBLE_STROKE_IN, COMPACT_BUBBLE, bubbleDiameterIn, bubbleLayout, bubblesOn, bubbleSvg, bubbleTextOf, bubbleWordsIn, bubbleWordsOf, sheetWordPt } from "../src/document/tag-bubble.ts";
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
    expect(bubbleTextOf(doc, doc.devices[1]!)).toEqual({ name: "C-1-01", cable: "", typical: "", nameOnly: true });
    expect(bubblesOn(act(doc, { type: "setTagStyle", style: "name" }))).toBe(false);
    expect(bubblesOn(act(job(), { type: "setTagStyle", style: "bubble" }))).toBe(true);
  });

  it("gives every bubble in a job one size, Schneider's ring or its small one, whatever the tags say", () => {
    // SE-011: 27.1 pt round 6.29 pt words. Galaxy and 550 Madison: 20.2 to 20.7 pt, three quarters of it.
    expect(bubbleDiameterIn(9)).toBeCloseTo((9 / 72) * BUBBLE_MIN_DIAMETER_RATIO, 3);
    expect(bubbleDiameterIn(13.5, "compact") / bubbleDiameterIn(13.5)).toBeCloseTo(COMPACT_BUBBLE, 2);
    // At the floor size the small ring is the usual one: its words would print under 4.5 pt.
    expect(bubbleDiameterIn(MIN_TAG_PT, "compact")).toBe(bubbleDiameterIn(MIN_TAG_PT));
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
    const d = bubbleDiameterIn(9) * 72;
    // Schneider's B02: 6.29 pt words in a 27 pt ring; Plot's default 6.19 pt tags in 27.5 (UI audit 21).
    expect(9 / d).toBeGreaterThanOrEqual(0.22);
    expect(9 / d).toBeLessThanOrEqual(0.26);
    expect((BUBBLE_STROKE_IN * 72) / d).toBeGreaterThanOrEqual(0.02);
    const layout = bubbleLayout(d / 72, 9);
    expect(new Set([layout.name.sizePt, layout.cable.sizePt, layout.typical.sizePt])).toEqual(new Set([9]));
  });

  it("fits every word in its part of the fixed ring: smaller, then pressed narrower, at both ring sizes", () => {
    for (const fit of ["regular", "compact"] as const) {
      for (const size of [MIN_TAG_PT, 9, 13.5]) {
        for (const text of [{ name: "WAP-12-104", cable: "(2)E1", typical: "TBD" }, { name: "IC-1-01", cable: "A1,(2)F1", typical: "A1" }, { name: "CR-1-05", cable: "L1+2", typical: "A1" }]) {
          const d = bubbleDiameterIn(size, fit);
          const r = d / 2;
          const words = bubbleWordsIn(text, d, size);
          const pt = words.sizePt ?? size;
          const layout = bubbleLayout(d, pt, false, words);
          // Each code stays clear of the half line, wherever it stands, and inside the ring.
          const w = bubbleWordWidthIn(words.cable, pt) * (words.squeeze?.cable ?? 1);
          const half = layout.halfLineDx!;
          expect(half - layout.cable.dx - w / 2, `${fit} ${size} ${text.name}`).toBeGreaterThan(0);
          const tw = bubbleWordWidthIn(words.typical, pt) * (words.squeeze?.typical ?? 1);
          expect(layout.typical.dx - tw / 2 - half, `${fit} ${size} ${text.name}`).toBeGreaterThan(0);
          expect(Math.hypot(layout.typical.dx + tw / 2, layout.typical.dy + ((pt / 72) * 0.72) / 2)).toBeLessThan(r);
          expect(Math.hypot(-layout.cable.dx + w / 2, layout.cable.dy + ((pt / 72) * 0.72) / 2)).toBeLessThan(r);
          const nameW = bubbleWordWidthIn(words.name, pt) * (words.squeeze?.name ?? 1);
          expect(Math.hypot(nameW / 2, -layout.name.dy + ((pt / 72) * 0.72) / 2)).toBeLessThan(r);
        }
      }
    }
  });

  it("sets a Sheet's words one size, and presses a lone long code narrower instead of shrinking its tag", () => {
    const d = bubbleDiameterIn(13.5);
    const speakers = Array.from({ length: 20 }, (_, n) => ({ name: `SPK-1-${String(n + 1).padStart(2, "0")}`, cable: "U1", typical: "V4" }));
    const amp = { name: "AMP-1-01", cable: "A1,(2)U1", typical: "V6" };
    const sheetPt = sheetWordPt([...speakers, amp], d, 13.5);
    expect(sheetPt).toBeLessThanOrEqual(13.5);
    // Nine in ten set the size: one amplifier does not shrink the speakers.
    expect(sheetWordPt(speakers, d, 13.5)).toBe(sheetPt);
    for (const speaker of speakers) expect(bubbleWordsIn(speaker, d, 13.5, sheetPt).sizePt ?? 13.5).toBe(sheetPt);
    // Its long code takes the room "V6" leaves: the half line moves right, and the code is pressed far less than in a quarter.
    const words = bubbleWordsIn(amp, d, 13.5, sheetPt);
    expect(words.sizePt ?? 13.5).toBeGreaterThanOrEqual(6.75);
    expect(words.split).toBeGreaterThan(0);
    expect(words.squeeze?.cable ?? 1).toBeGreaterThan(0.7);
    expect(words.squeeze?.name ?? 1).toBeGreaterThan(0.95);
  });

  it("sets a lone code across the lower half, with no half line and no --", () => {
    const d = bubbleDiameterIn(13.5);
    const lone = { name: "SPK-1-01", cable: "ZN12,13", typical: "", lone: "cable" as const };
    const words = bubbleWordsIn(lone, d, 13.5);
    expect(words.squeeze?.cable).toBeUndefined();
    const layout = bubbleLayout(d, words.sizePt ?? 13.5, false, words);
    expect(layout.halfLineDx).toBeNull();
    expect(layout.cable.dx).toBe(0);
    const svg = bubbleSvg(words, d, 13.5).svg;
    expect(svg).not.toContain(">--<");
    expect(svg).toContain(">ZN12,13</text>");
    // The cross line only: one M, no second stroke down to the ring.
    expect(svg.match(/<path d="M[^"]*"/)![0]).not.toMatch(/M[^M]*M/);
  });

  it("prints a tag with no cable and no Typical as its name alone, and keeps -- for one empty half", () => {
    const made = act(job(), { type: "setTagStyle", style: "bubble" });
    const doc = act(made, { type: "setDeviceTypical", deviceIds: [made.devices[0]!.id], value: { kind: "ref", typicalId: "t-a1" } });
    expect(bubbleWordsOf(doc, doc.devices[1]!)).toEqual({ name: "C-1-01", cable: "", typical: "", nameOnly: true });
    const svg = bubbleSvg(bubbleWordsOf(doc, doc.devices[1]!), 0.5, 9).svg;
    expect(svg).not.toContain("<path");
    expect(svg).not.toContain(">--<");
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

describe("a cable list with a count in one quarter (fourth and fifth look passes)", () => {
  const ring = bubbleDiameterIn(13.5);
  it('prints "A1,(2)U1" as "A1+2" at the Sheet\'s size, never pressed thin', () => {
    const out = bubbleWordsIn({ name: "AMP-1-01", cable: "A1,(2)U1", typical: "V3" }, ring, 13.5, 13.25);
    expect(out.cable).toBe("A1+2");
    expect(out.sizePt ?? 13.5).toBe(13.25);
    expect(out.squeeze?.cable ?? 1).toBeGreaterThan(0.95);
  });
  it('counts every cable past the first: "A1,(5)U1H" is "A1+5"', () => {
    expect(bubbleWordsIn({ name: "AMP-1-01", cable: "A1,(5)U1H", typical: "V2" }, ring, 13.5, 13).cable).toBe("A1+5");
  });
  it("leaves a list that fits as it is", () => {
    expect(bubbleWordsIn({ name: "C-1-01", cable: "A1,U1", typical: "V3" }, ring, 13.5, 13.5).cable).toBe("A1,U1");
  });
});
