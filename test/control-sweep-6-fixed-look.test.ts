import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";

/**
 * Control sweep 6: with Zone divider or Pathway armed, the Next shape panel
 * offered Stroke weight and Dash that the drawing never took. It says how
 * they draw instead; Line keeps its paint.
 */
describe("Next shape for tools Plot draws its own way", () => {
  const doc = applyAction({ document: createProject({ name: "Sweep Six" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  const sheet = findSheet(doc, "B1")!;
  const panel = (tool: string) => renderSelectionSectionHtml({ document: doc, sheet, tool });

  it("shows no stroke fields for the Zone divider and Pathway", () => {
    for (const tool of ["divider", "pathway"]) {
      const html = panel(tool);
      expect(html).not.toContain(`aria-label="Stroke weight"`);
      expect(html).not.toContain("data-stroke-dash");
      expect(html).not.toContain("data-line-open");
    }
    expect(panel("divider")).toContain("thin gray dashed line");
  });

  it("keeps the Line tool's stroke weight", () => {
    // Survey's one line button holds the weight now (KAL-1001): it names the width and the style, and opens their card.
    expect(panel("line")).toMatch(/data-line-open="weight opacity style"[^>]*aria-label="Line: 2 pt, Solid"/);
  });
});
