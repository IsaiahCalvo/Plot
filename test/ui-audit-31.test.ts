import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { commandPrompt } from "../src/sheet/draw-ui.ts";
import { resetAnnotate } from "../src/sheet/annotate-state.ts";
import { DEFAULT_TEXT_SIZE_PT, textSizeChoices } from "../src/document/text-size.ts";

// UI audit 31 (docs/ui/audit-ui/ROUND-31.md).
describe("a picked door's right-click menu (UI audit 31)", () => {
  const menu = readFileSync("src/sheet/context-menu.ts", "utf8");

  it("hides and locks the Openings Layer by name, and offers no Layer move", () => {
    expect(menu).toContain(`...(door ? sub("layer", "Layer", openingLayerRows(door)) : layerRows(d, pick, layers, locked))`);
    expect(menu).toContain("`Hide the ${name} Layer`");
    expect(menu).toContain('`${locked ? "Unlock" : "Lock"} the ${name} Layer`');
    const rows = menu.slice(menu.indexOf("function openingLayerRows"), menu.indexOf("function layerRows"));
    expect(rows).not.toMatch(/isolate|match-layer|move-layer/);
  });

  it("lets go of the door once its Layer is hidden", () => {
    const rows = menu.slice(menu.indexOf("function openingLayerRows"), menu.indexOf("function layerRows"));
    expect(rows).toContain("setFocusedOpening(null)");
    expect(rows).toContain("paintSelectionBar()");
  });
});

describe("Dimension and Measure say Set, as the draw tools do (UI audit 31)", () => {
  it("asks to set the first point", () => {
    resetAnnotate();
    expect(commandPrompt("dimension", 0)).toBe("Set the start point");
    expect(commandPrompt("measure", 0)).toBe("Set the first point");
    expect(commandPrompt("line", 0)).toBe("Set the first point");
  });

  it("has no Click the ... point left in the Annotate prompts", () => {
    const source = readFileSync("src/sheet/annotate-state.ts", "utf8");
    expect(source).not.toMatch(/"Click the (start|end|first|next) point/);
  });
});

describe("the Text box Size list (UI audit 31)", () => {
  it("reads rounded words and keeps Schneider's exact sizes", () => {
    const choices = textSizeChoices(DEFAULT_TEXT_SIZE_PT);
    expect(choices.map((c) => c.label)).toEqual(["4.5 pt", "5 pt", "6.3 pt, plan note", "8 pt", "10 pt", "12 pt", "18 pt", "24 pt"]);
    expect(choices.find((c) => c.on)?.value).toBe(String(DEFAULT_TEXT_SIZE_PT));
  });

  it("keeps two places for a size off the list, so it never reads as a list size", () => {
    expect(textSizeChoices(9.75).find((c) => c.on)?.label).toBe("4.47 pt");
  });
});

describe("the Sheet menu (UI audit 31)", () => {
  it("leaves Floor off a page Plot makes, as the right panel does", () => {
    const menu = readFileSync("src/sheet/sheet-menu.ts", "utf8");
    expect(menu).toContain("const floorField = isGeneratedPage(doc, sheet)");
    expect(menu.match(/<input data-sheet-floor /g)?.length).toBe(1);
  });
});
