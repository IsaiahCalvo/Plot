import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { paperTagsFor } from "../src/document/print-devices.ts";
import { allSheets } from "../src/document/sheet.ts";

/**
 * Davion gap 16: a closet's tag on the plan, "IDF (Electric Room 144)", is a
 * Text box, and the device bubbles printed under it. A tag now keeps off the
 * words of a Text box or Callout as it keeps off a match label.
 */
const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const sheetOf = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;

function tagBoxes(doc: PlotDocument) {
  const sheet = sheetOf(doc);
  const out = new Map<string, { l: number; r: number; t: number; b: number }>();
  for (const [id, tag] of paperTagsFor(doc as never, sheet)) {
    const p = doc.devices.find((d) => d.id === id)!.placement;
    if (p.kind !== "placed") continue;
    out.set(id, { l: p.xIn + tag.box.left, r: p.xIn + tag.box.right, t: p.yIn + tag.box.top, b: p.yIn + tag.box.bottom });
  }
  return out;
}

describe("device tags keep off Text boxes", () => {
  it("a tag that sat where a closet tag now goes moves clear of it", () => {
    let doc = demo();
    const before = tagBoxes(doc);
    const [id, box] = [...before.entries()][0]!;
    const words = { xIn: box.l - 0.1, yIn: box.t - 0.05, widthIn: box.r - box.l + 0.2, heightIn: box.b - box.t + 0.1 };
    doc = applyAction({ document: doc, action: { type: "drawText", sheetId: "B1", origin: { xIn: words.xIn, yIn: words.yIn }, widthIn: words.widthIn, heightIn: words.heightIn, text: "IDF (Electric Room 144)", background: "border", sizePt: 20.25 } });
    const after = tagBoxes(doc).get(id)!;
    const overlaps = after.r > words.xIn && after.l < words.xIn + words.widthIn && after.b > words.yIn && after.t < words.yIn + words.heightIn;
    expect(overlaps).toBe(false);
  });

});
