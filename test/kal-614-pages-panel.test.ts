import { describe, expect, it } from "vitest";
import { newProjectDocument } from "../src/document/new-project.ts";
import { renderSheetsListHtml } from "../src/sheet/sheets-panel.ts";
import type { PlotDocument } from "../src/document/model.ts";

/** KAL-614: a new job showed two "Schedules" groups in Pages, one of them empty. */
describe("the Pages panel on a new job", () => {
  const names = (html: string) => [...html.matchAll(/class="sl-name">([^<]*)</g)].map((m) => m[1]);

  it("hides an empty Section named like one that has Pages", () => {
    const fresh = newProjectDocument({ name: "First Use" });
    const b = fresh.sections.find((s) => s.letter === "B")!;
    // Section G holds the schedule Page under the same name as the empty Section D.
    const doc: PlotDocument = {
      ...fresh,
      sections: fresh.sections.map((s) => (s.letter === "G" ? { ...s, title: "Schedules", sheets: b.sheets.map((sheet) => ({ ...sheet, id: "G1" })) } : s)),
    };
    const shown = names(renderSheetsListHtml({ document: doc, selectedSheetId: null }));
    expect(shown.filter((n) => n === "Schedules")).toHaveLength(1);
    expect(renderSheetsListHtml({ document: doc, selectedSheetId: null })).toContain('data-add-sheet="G"');
  });

  it("still shows an empty named Section when no other Section shares its name", () => {
    const fresh = newProjectDocument({ name: "First Use" });
    expect(names(renderSheetsListHtml({ document: fresh, selectedSheetId: null }))).toContain("Schedules");
  });
});
