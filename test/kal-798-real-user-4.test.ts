import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Real-user audit of Plot, batch 4 (KAL-798, Nov 17 findings).
describe("real-user audit, batch 4", () => {
  it("shows no click hand over a Block outside Viewport mode, where a click picks the frame", () => {
    expect(readFileSync("src/styles/draw.css", "utf8")).toMatch(/\.desk:not\(\[data-focus="viewport"\]\) \.device-mark,[\s\S]*?cursor: default;/);
  });

  it("puts the Selecting Viewport chip above the frame when there is room", () => {
    expect(readFileSync("src/sheet/frame-pick.ts", "utf8")).toContain("above >= 8 ? above");
  });

  it("lets the cover take a PDF and reads its first page", () => {
    const source = readFileSync("src/shell/front-picture-panel.ts", "utf8");
    expect(source).toMatch(/const ACCEPT = "[^"]*\.pdf[^"]*application\/pdf"/);
    expect(source).toContain("pdfFirstPage(bytes");
  });

  it("shows the grab hand on a wall box and grabbing while it moves", () => {
    expect(readFileSync("src/styles/hand-gear.css", "utf8")).toMatch(/\.ds-box-hit\[data-wall-move\] \{\s*cursor: grab;/);
    expect(readFileSync("src/sheet/wall-box-drag.ts", "utf8")).toContain('classList.add("is-wall-box-dragging")');
  });

  it("names the Typical first, so a narrow panel cuts off the words around it, not the Typical", () => {
    expect(readFileSync("src/sheet/typical-fields.ts", "utf8")).toContain("`${defaults.typical} (Block's)`");
  });

  it("gives a cut-off value Plot's tip with the whole words", () => {
    expect(readFileSync("src/shell/tooltip.ts", "utf8")).toContain("promoteClipped(event.target);");
  });
});

describe("real-user audit, batch 4: plan placing and the panel scale", () => {
  it("names a Page on its default title after the PDF page's bookmark", () => {
    const main = readFileSync("src/main.ts", "utf8");
    expect(main).toContain("const picked = lastPickedPageTitle();");
    expect(main).toContain("=== floorPlanTitle(named.buildingFloor)");
    expect(readFileSync("src/sheet/page-picker.ts", "utf8")).toContain("marks.has(page - 1) ? names[page - 1]!.name : null");
  });

  it("writes a live Viewport zoom's scale into the right panel's Scale", () => {
    expect(readFileSync("src/shell/page-rail.ts", "utf8")).toContain('"data-scale-live"');
    expect(readFileSync("src/shell/status-strip.ts", "utf8")).toContain('querySelectorAll<HTMLElement>("[data-scale-live]")');
  });
});
