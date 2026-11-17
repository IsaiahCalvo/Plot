import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { LAYER_CUSTOMER_MARKS } from "../src/document/layers.ts";
import { PX_PER_IN } from "../src/sheet/camera.ts";
import { pdfMarksLayerHtml } from "../src/sheet/desk-pdf-marks.ts";
import { MARKS_PAGE, markedPlanPdf } from "./pdf-marks-fixture.ts";

/**
 * KAL-671: the desk shows the customer's marks over the plan, on the Customer marks Layer, at the plan's place
 * and cut by its crop. The picture itself is drawn by pdf.js in the browser (seen at 1440 px in
 * /mnt/project-files/plot-ux/pdf-marks/); here, the slot it sits in.
 */

type Doc = ReturnType<typeof createProject>;
let bytes = "";
const hadDocument = "document" in globalThis;

beforeAll(async () => {
  bytes = encodeUnderlayBytes(await markedPlanPdf());
  // The slot is built on the desk only; a bare stand-in says so. The draw it starts fails here, which is fine.
  if (!hadDocument) (globalThis as { document?: unknown }).document = { querySelectorAll: () => [] };
});

afterAll(() => {
  if (!hadDocument) delete (globalThis as { document?: unknown }).document;
});

/** A fresh file name each time, so each test sees a plan the desk has not drawn yet. */
let made = 0;
function planned(): Doc {
  made += 1;
  const document = applyAction({ document: createProject({ name: "Marks Job" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return applyAction({
    document,
    action: { type: "placeUnderlay", sheetId: "B1", fileName: `Marked ${made}.pdf`, mimeType: "application/pdf", bytesBase64: bytes, page: 1, pageCount: 1, sourceWidth: MARKS_PAGE.width, sourceHeight: MARKS_PAGE.height },
  });
}

const sheetOf = (document: Doc) => document.sections.find((section) => section.letter === "B")!.sheets[0]!;

describe("the desk's Customer marks slot", () => {
  it("puts the marks picture over the plan, at the plan's place, while pdf.js draws it", () => {
    const sheet = sheetOf(planned());
    const place = sheet.viewport.underlay!.placement;
    const html = pdfMarksLayerHtml(sheet);
    expect(html).toContain('class="pdf-marks-host"');
    expect(html).toMatch(/<img class="pdf-marks" data-pdf-marks="m[0-9a-z]+"/);
    // Hidden until drawn, then shown in place with no repaint.
    expect(html).toContain(" hidden ");
    expect(html).toContain(`left:${Math.round(place.xIn * PX_PER_IN * 100) / 100}px`);
    expect(html).toContain(`width:${Math.round(place.widthIn * PX_PER_IN * 100) / 100}px`);
    expect(html).not.toContain("clip-path");
  });

  it("cuts the marks with the plan's crop", () => {
    const document = applyAction({ document: planned(), action: { type: "setUnderlayClip", sheetId: "B1", clip: { x0: 200, y0: 100, x1: 500, y1: 300 } } });
    expect(pdfMarksLayerHtml(sheetOf(document))).toContain("clip-path:polygon(");
  });

  it("is empty when the Customer marks Layer or the plan is off", () => {
    const document = planned();
    const marksOff = applyAction({ document, action: { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_CUSTOMER_MARKS, hidden: true } });
    expect(pdfMarksLayerHtml(sheetOf(marksOff))).toBe("");
    const planOff = applyAction({ document, action: { type: "setSheetLayerHidden", sheetId: "B1", layerId: sheetOf(document).viewport.underlay!.layerId, hidden: true } });
    expect(pdfMarksLayerHtml(sheetOf(planOff))).toBe("");
    // A live added view that hides the Layer hides it there too.
    expect(pdfMarksLayerHtml(sheetOf(document), sheetOf(marksOff).layerStates)).toBe("");
  });
});
