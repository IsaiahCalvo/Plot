import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { cloudsFromPastIssues, pastCloudActions, pastCloudRemovals, pastCloudsFixWords } from "../src/document/cloud-delta.ts";
import { allSheets } from "../src/document/sheet.ts";
import { recordHtml } from "../src/sheet/print-issue-record.ts";

function clouded(count: number) {
  let document = createProject({ name: "Clouded" });
  document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  const sheetId = allSheets(document).find((sheet) => sheet.id.startsWith("B"))!.id;
  document = applyAction({ document, action: { type: "recordIssue", issue: { number: "0", date: "11/09/26", description: "Submittal", basis: "", by: "IC" } } });
  for (let i = 0; i < count; i += 1) {
    document = applyAction({ document, action: { type: "drawCloud", sheetId, a: { xIn: 4 + i * 4, yIn: 5 }, b: { xIn: 6 + i * 4, yIn: 7 } } });
  }
  return { document, sheetId };
}

describe("clouds that say a past issue, fixed from the Issue dialog", () => {
  it("sets every such cloud to the revision being recorded, in one list of steps", () => {
    const { document, sheetId } = clouded(3);
    expect(cloudsFromPastIssues(document as never)).toHaveLength(1);
    const actions = pastCloudActions(document as never, " 1 ");
    expect(actions).toHaveLength(3);
    expect(actions.every((action) => action.sheetId === sheetId && action.revision === "1")).toBe(true);
    const after = actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
    expect(cloudsFromPastIssues(after as never)).toEqual([]);
    expect(pastCloudActions(after as never, "1")).toEqual([]);
  });

  it("offers nothing without a number, and words the button for one cloud or many", () => {
    const { document } = clouded(1);
    expect(pastCloudActions(document as never, "  ")).toEqual([]);
    const one = [{ sheetId: "B1", number: "B01", revisions: ["0"], count: 1 }];
    const many = [{ sheetId: "B1", number: "B01", revisions: ["0"], count: 3 }];
    expect(pastCloudsFixWords(one, "1")).toBe("Set it to revision 1");
    expect(pastCloudsFixWords(many, "2")).toBe("Set them to revision 2");
    const html = recordHtml({ record: true, revNumber: "1", revDate: "", revDescription: "Revision 1", revBasis: "", revBy: "" }, "", many);
    expect(html).toContain("data-print-clouds-set");
    expect(html).toContain("Set them to revision 1");
  });

  it("takes the old clouds off instead, in steps that leave none", () => {
    const { document } = clouded(2);
    const steps = pastCloudRemovals(document as never);
    expect(steps.map((step) => step.type)).toEqual(["selectItems", "deleteSelection"]);
    const after = steps.reduce((doc, action) => applyAction({ document: doc, action: action as never }), document);
    expect(cloudsFromPastIssues(after as never)).toEqual([]);
    expect(allSheets(after).flatMap((sheet) => sheet.shapes.filter((shape) => shape.geom.kind === "cloud"))).toEqual([]);
  });
});
