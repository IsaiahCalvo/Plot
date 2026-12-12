import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { encodeUnderlayBytes } from "../src/document/index.ts";
import { makePng } from "./underlay-fixtures.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets, titleBlockScaleLabel } from "../src/document/sheet.ts";
import { setWarnings } from "../src/document/issue-checks.ts";

// Black Horse Pike (job 169 gap 7): `sheet scale B03 --nts` on the roof aerial, a plan with no scale, said
// "B03 prints NTS", but Issue kept warning "B03 has a floor plan but no Drawing Scale, so it prints NTS."
const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const b1 = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;
const noScale = (doc: PlotDocument) => setWarnings(doc as never).filter((w) => w.kind === "noScale");

function aerial(): PlotDocument {
  const png = encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 }));
  return act(newProjectDocument({ name: "Black Horse Pike" }), { type: "placeUnderlay", sheetId: "B1", fileName: "aerial.png", mimeType: "image/png", bytesBase64: png, sourceWidth: 48, sourceHeight: 32 } as PlotAction);
}

describe("a plan with no scale marked not to scale (Black Horse Pike, job 169 gap 7)", () => {
  it("warns while the plan has no scale and no NTS mark", () => {
    const doc = aerial();
    expect(b1(doc).viewport.drawingScale ?? null).toBeNull();
    expect(noScale(doc)).toHaveLength(1);
  });

  it("records --nts and stops the warning", () => {
    const doc = act(aerial(), { type: "setSheetNotToScale", sheetId: "B1", on: true });
    expect(b1(doc).notToScale).toBe(true);
    expect(titleBlockScaleLabel(b1(doc))).toBe("NTS");
    expect(noScale(doc)).toEqual([]);
  });

  it("warns again when the NTS mark comes off", () => {
    const doc = act(aerial(), { type: "setSheetNotToScale", sheetId: "B1", on: true }, { type: "setSheetNotToScale", sheetId: "B1", on: false });
    expect(noScale(doc)).toHaveLength(1);
  });
});
