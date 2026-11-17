import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { encodeUnderlayBytes } from "../src/document/index.ts";
import { makePng } from "./underlay-fixtures.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { setWarningText, setWarnings } from "../src/document/issue-checks.ts";
import { blurryPlan } from "../src/document/picture-sharpness.ts";

/** A picture plan stretched past its pixels prints blurry: Issue says so (an idea from Open PDF Studio's print check). */

function pictureJob(width: number, height: number): PlotDocument {
  // The pixels need not be real: the check reads the size the file states and the size it sits at.
  const png = encodeUnderlayBytes(makePng({ width: 8, height: 8, r: 20, g: 90, b: 180 }));
  return applyAction({ document: newProjectDocument({ name: "Maple" }), action: { type: "placeUnderlay", sheetId: "B1", fileName: "plan.png", mimeType: "image/png", bytesBase64: png, sourceWidth: width, sourceHeight: height } as PlotAction });
}

const b1 = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;

describe("a blurry picture plan", () => {
  it("warns when a small screenshot is stretched over the Page, and names how coarse it is", () => {
    const doc = pictureJob(1200, 800);
    const widthIn = b1(doc).viewport.underlay!.placement.widthIn;
    const soft = setWarnings(doc as never).filter((warning) => warning.kind === "blurryPlan");
    expect(soft).toHaveLength(1);
    expect(soft[0]).toMatchObject({ sheetId: "B1", ppi: Math.round(1200 / widthIn) });
    expect(setWarningText(soft[0]!)).toMatch(/^The picture plan on B01 has about \d+ pixels to the inch on the printed Page, so it prints blurry\./);
  });

  it("says nothing for a sharp scan, a plan PDF, or a hidden plan", () => {
    expect(blurryPlan(b1(pictureJob(9000, 6000)))).toBeNull();
    const bare = newProjectDocument({ name: "Maple" });
    expect(blurryPlan(b1(bare))).toBeNull();
    const soft = b1(pictureJob(1200, 800));
    const hidden = { ...soft, layerStates: [...soft.layerStates.filter((state) => state.layerId !== soft.viewport.underlay!.layerId), { layerId: soft.viewport.underlay!.layerId, hidden: true, locked: false }] };
    expect(blurryPlan(hidden as never)).toBeNull();
  });
});
