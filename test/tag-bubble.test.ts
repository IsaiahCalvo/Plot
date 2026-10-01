import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { bubbleDiameterIn, bubblesOn, bubbleSvg, bubbleTextOf } from "../src/document/tag-bubble.ts";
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

  it("prints the bubble's words in the issued PDF", async () => {
    let doc = job();
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices[0]!.id], value: { kind: "ref", typicalId: "t-a1" } });
    doc = act(doc, { type: "setDeviceLinkText", deviceId: doc.devices[1]!.id, field: "typical", text: "TBD" });
    const bytes = await renderIssuePdf(doc, { kind: "range", from: 1, to: 1 });
    const text = Buffer.from(bytes).toString("latin1");
    expect(text).toContain("(D-1-01) Tj");
    expect(text).toContain("(A1) Tj");
    expect(text).toContain("(TBD) Tj");
  });
});
