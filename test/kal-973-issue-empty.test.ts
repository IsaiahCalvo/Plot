import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";

/** KAL-973: with every Page a draft, Issue PDF still pressed, and then blamed the Project for having no Pages (GitHub 923). */
describe("Issue with nothing in the set", () => {
  const job = applyAction({ document: createProject({ name: "Demo" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  const drafts = job.sections.flatMap((section) => section.sheets).reduce<PlotDocument>(
    (doc, sheet) => applyAction({ document: doc, action: { type: "setSheetInSet", sheetId: sheet.id, inSet: false } }),
    job,
  );
  const off = (html: string, name: string): boolean => new RegExp(`<button[^>]*${name} disabled`).test(html);

  it("says why, and Issue PDF and the printed check can't be pressed", () => {
    const html = renderPrintDialogHtml(printPromptFrom(drafts));
    expect(html).toContain("Every Page is a draft. Put one in the set to issue.");
    expect(off(html, "data-print-confirm")).toBe(true);
    expect(off(html, "data-print-check")).toBe(true);
    expect(off(html, "data-print-cancel")).toBe(false);
  });

  it("both work again once a Page is in the set", () => {
    const html = renderPrintDialogHtml(printPromptFrom(job));
    expect(off(html, "data-print-confirm")).toBe(false);
    expect(off(html, "data-print-check")).toBe(false);
  });
});
