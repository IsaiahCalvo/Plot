import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { promptHtml } from "../src/shell/command-bar.ts";
import { commandPrompt } from "../src/sheet/draw-ui.ts";

// UI audit 30 (docs/ui/audit-ui/ROUND-30.md).
describe("a picked door (UI audit 30)", () => {
  const panel = readFileSync("src/sheet/wall-panel.ts", "utf8");
  const menu = readFileSync("src/sheet/context-menu.ts", "utf8");

  it("shows its Layer as plain words, as Host, not as a list that never opens", () => {
    expect(panel).toContain('ppKit.row("Layer", openingLayer(document, opening))');
    expect(panel).not.toContain("ppKit.layerValue(document, opening.layerId)");
  });

  it("names its kind on the right-click menu's Delete, as the panel's button does", () => {
    expect(menu).toContain("door ? `Delete ${openingWord(door)}` : \"Delete\"");
    expect(menu).not.toContain("Delete the opening");
  });
});

describe("Annotate (UI audit 30)", () => {
  it("asks for a drag, not a point, when Pen or Freehand is armed", () => {
    expect(commandPrompt("pen", 0)).toBe("Drag to draw");
    expect(commandPrompt("freehand", 0)).toBe("Drag to draw");
    expect(commandPrompt("line", 0)).toBe("Set the first point");
  });

  it("sets the noun in bold but not the comma after it", () => {
    expect(promptHtml("Set the first point, where this plan stops")).toBe("Set the first <b>point</b>, where this plan stops");
  });

  it("reads Linked as plain words when there is nothing to unlink", () => {
    const panel = readFileSync("src/shell/dimension-panel.ts", "utf8");
    expect(panel).toContain(': `<span class="pp-static">${tieWord(geom)}</span>`');
  });
});
