import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { drawingList } from "../src/document/front-data.ts";
import { drawingListItems } from "../src/document/front-layout-list.ts";

/** First-time user's path on the built test site, in its frame (2026-11-10). */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

describe("a closet's tag, once set down on the plan", () => {
  it("is named a Closet tag in the panel, and the Next card stays over it", () => {
    let doc = act(
      newProjectDocument({ name: "Maple" }),
      { type: "dropDevice", sheetId: "B1", blockId: "block-vk-cd43", xIn: 3, yIn: 5 } as PlotAction,
      { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "" } } as PlotAction,
    );
    const closet = doc.closets!.find((item) => item.name === "MDF")!;
    doc = act(doc, { type: "placeClosetSpot", closetId: closet.id, sheetId: "B1", at: { xIn: 4, yIn: 6 } } as PlotAction);
    expect(doc.selection.kind).toBe("pick");
    const sheet = allSheets(doc).find((item) => item.id === "B1")!;
    const html = renderSelectionSectionHtml({ document: doc, sheet, tool: "select" });
    expect(html).toContain(">Closet tag<");
    expect(html).toContain('class="pp-next"');
  });

  it("the Next card stays over a picked Device while the job is being set up", () => {
    let doc = act(newProjectDocument({ name: "Maple" }), { type: "dropDevice", sheetId: "B1", blockId: "block-vk-cd43", xIn: 3, yIn: 5 } as PlotAction);
    doc = act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: doc.devices[0]!.id }] } as PlotAction);
    const sheet = allSheets(doc).find((item) => item.id === "B1")!;
    const html = renderSelectionSectionHtml({ document: doc, sheet, tool: "select" });
    expect(html).toContain('class="pp-next"');
    expect(html.indexOf('class="pp-next"')).toBeLessThan(html.indexOf(">Device<"));
  });
});

describe("a new job's Drawing List, before the first issue", () => {
  it("prints its Revision Log with a blank row and its Pending RFI Log, so the page keeps one form", () => {
    const items = drawingListItems(drawingList(newProjectDocument({ name: "Maple" })), 0, 30, 22);
    const words = items.flatMap((item) => (item.kind === "text" || item.kind === "hint" ? [item.text] : []));
    expect(words).toContain("Revision Log");
    expect(words).toContain("Pending RFI Log");
    expect(words.filter((word) => word.startsWith("No issue yet"))).toHaveLength(1);
  });
});

describe("a short job's Drawing List", () => {
  it("sets its logs beside the list on the one title band, and under it only when no table's width is free", async () => {
    const { planList, listTableWidth } = await import("../src/document/front-layout-list.ts");
    const list = drawingList(newProjectDocument({ name: "Maple" }));
    const wide = planList(list, 30, 22, 1).pages[0]!;
    expect(wide.log!.x).toBeGreaterThan(listTableWidth(list));
    const items = drawingListItems(list, 0, 30, 22);
    const at = (word: string): number => (items.find((item) => item.kind === "text" && item.text === word) as { y: number }).y;
    expect(at("Revision Log")).toBeCloseTo(at("Drawing List"), 5);
    const narrow = planList(list, listTableWidth(list) + 1, 22, 1).pages[0]!;
    expect(narrow.log!.x).toBe(0);
    expect(narrow.log!.y).toBeGreaterThan(2);
  });
});

describe("a floor plan replaced after the set went out", () => {
  it("is named at the next Issue, beside the Devices that changed", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { readFileSync } = await import("node:fs");
    const { replacedPlans, replacedPlansText } = await import("../src/document/new-device-clouds.ts");
    const { recordHtml } = await import("../src/sheet/print-issue-record.ts");
    const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    expect(school.issues?.at(-1)?.planMarks).toBeTruthy();
    expect(replacedPlans(school)).toEqual([]);
    // The architect's revised plan: the same Sheet, another file.
    const swapped: PlotDocument = {
      ...school,
      sections: school.sections.map((section) => ({
        ...section,
        sheets: section.sheets.map((sheet) => (sheet.id === "B1" && sheet.viewport.underlay ? { ...sheet, viewport: { ...sheet.viewport, underlay: { ...sheet.viewport.underlay, source: { ...sheet.viewport.underlay.source, fileName: "Floor 1 rev B.pdf" } } } } : sheet)),
      })),
    };
    const plans = replacedPlans(swapped);
    expect(plans).toEqual([{ sheetId: "B1", number: "B01" }]);
    expect(replacedPlansText(plans, "0")).toContain("B01 has a new floor plan since revision 0.");
    const html = recordHtml({ record: true, revNumber: "1", revDate: "", revDescription: "", revBasis: "", revBy: "" } as never, "", undefined, "Job", { last: "0", list: [], plans });
    expect(html).toContain("data-print-new-plans");
    expect(html).not.toContain("data-print-clouds-new ");
  });
});

describe("deleting a Device on a set that went out", () => {
  it("says the tags are out and leads with Leave a gap", async () => {
    const { renderDeleteDialogHtml } = await import("../src/sheet/stencil.ts");
    const html = renderDeleteDialogHtml({ name: "C-1-10", mode: "gap", issued: "0" });
    expect(html).toContain("Revision 0 is out with these tags.");
    expect(html).toMatch(/class="" data-delete-mode="gap"/);
    expect(renderDeleteDialogHtml({ name: "C-1-10", mode: "resequence" })).not.toContain("data-delete-issued");
  });
});

describe("a Typical edited after the set went out", () => {
  it("is named at the next Issue with the detail Sheet it prints on", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { readFileSync } = await import("node:fs");
    const { editedTypicals, editedTypicalsText } = await import("../src/document/typical-marks.ts");
    const { typicalsInSet } = await import("../src/document/detail-sheets.ts");
    const { parseSetIssues } = await import("../src/document/front-matter.ts");
    const { recordHtml } = await import("../src/sheet/print-issue-record.ts");
    const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    expect(school.issues?.at(-1)?.typicalMarks).toBeTruthy();
    expect(editedTypicals(school)).toEqual([]);
    // The marks live through a save and an open.
    expect(parseSetIssues(JSON.parse(JSON.stringify(school.issues)))?.at(-1)?.typicalMarks).toEqual(school.issues?.at(-1)?.typicalMarks);
    const one = typicalsInSet(school)[0]!;
    // Pinning prints nothing new on a Typical the set already shows through its Devices.
    const used = typicalsInSet({ ...school, typicals: school.typicals.map((typical) => ({ ...typical, pinned: false })) })[0]!;
    expect(editedTypicals({ ...school, typicals: school.typicals.map((typical) => (typical.id === used.id ? { ...typical, pinned: !typical.pinned } : typical)) })).toEqual([]);
    const edited: PlotDocument = { ...school, typicals: school.typicals.map((typical) => (typical.id === one.id ? { ...typical, notes: [...typical.notes, "Field verify the frame before ordering the strike."] } : typical)) };
    const list = editedTypicals(edited);
    expect(list).toHaveLength(1);
    expect(list[0]!.typicalId).toBe(one.id);
    expect(list[0]!.number).toMatch(/^L\d\d$/);
    expect(editedTypicalsText(list, "0")).toContain(`Typical ${list[0]!.code} on ${list[0]!.number} is changed since revision 0.`);
    const html = recordHtml({ record: true, revNumber: "1", revDate: "", revDescription: "", revBasis: "", revBy: "" } as never, "", undefined, "Job", { last: "0", list: [], typicals: list });
    expect(html).toContain("data-print-new-typicals");
    expect(html).toContain(`data-print-sheet="${list[0]!.sheetId}"`);
  });
});
