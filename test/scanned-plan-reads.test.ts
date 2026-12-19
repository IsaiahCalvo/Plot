import { describe, expect, it } from "vitest";
import { placeBubbles, type BubbleInput } from "../src/document/bubble-place.ts";
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { applyAction, createProject, encodeUnderlayBytes } from "../src/document/index.ts";
import { renderDraftPdf } from "../src/document/print.ts";
import { makePng } from "./underlay-fixtures.ts";

// Jobs 31 and 32 (Alpine, Manchester Phase 3): scanned backdrops read worse than Schneider's.

describe("a bubble and the architect's room name", () => {
  const D = 0.5;
  const dev = (cx: number, cy: number): BubbleInput => ({ cx, cy, w: 0.25, h: 0.25 });

  it("steps round a room name that sits where it would go first, and stays by its Device", () => {
    // "LOUNGE" right above the reader: up, the first pick, lands on the name.
    const name = { left: 4.7, top: 4.35, right: 5.3, bottom: 4.5 };
    const [place] = placeBubbles([dev(5, 5)], D, [], undefined, [name]);
    const x = 5 + place!.dx;
    const y = 5 + place!.dy;
    const nx = Math.min(Math.max(x, name.left), name.right);
    const ny = Math.min(Math.max(y, name.top), name.bottom);
    expect(Math.hypot(x - nx, y - ny)).toBeGreaterThanOrEqual(D / 2 - 1e-6);
    expect(Math.hypot(place!.dx, place!.dy)).toBeLessThan(1.2);
  });
});

describe("a picture plan with few pixels to the inch", () => {
  const withPlan = (width: number, height: number) => {
    let document = applyAction({ document: createProject({ name: "Soft plan" }), action: { type: "createSheet", section: "B", name: "Plan", buildingFloor: 1 } });
    const sheetId = "B1";
    const png = makePng({ width, height, r: 40, g: 40, b: 40 });
    document = applyAction({ document, action: { type: "placeUnderlay", sheetId, fileName: "plan.png", mimeType: "image/png", bytesBase64: encodeUnderlayBytes(png), sourceWidth: width, sourceHeight: height, tone: "color" } });
    return { document, sheetId };
  };

  /** Each picture in the PDF: does it carry /Interpolate? */
  const smoothFlags = async (bytes: Uint8Array): Promise<boolean[]> => {
    const pdf = await PDFDocument.load(bytes);
    const out: boolean[] = [];
    for (const [, object] of pdf.context.enumerateIndirectObjects()) {
      if (object instanceof PDFRawStream && object.dict.get(PDFName.of("Subtype")) === PDFName.of("Image")) out.push(object.dict.has(PDFName.of("Interpolate")));
    }
    return out;
  };

  it("asks the viewer to smooth it, so it does not print as squares", async () => {
    const { document, sheetId } = withPlan(48, 32);
    expect(await smoothFlags(await renderDraftPdf(document, sheetId))).toEqual([true]);
  });

  it("leaves a sharp scan as it is", async () => {
    const { document, sheetId } = withPlan(9000, 60);
    expect(await smoothFlags(await renderDraftPdf(document, sheetId))).toEqual([false]);
  });
});
