import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

/** Isaiah, 2026-12-31: "Anywhere where the user is allowed to select a color, they should have a color picker." */
describe("a Layer's color", () => {
  const menu = read("src/sheet/layers-menu.ts");
  const panel = read("src/sheet/layers-panel.ts");

  it("opens the picker the annotations use from the pill on the Layer's row", () => {
    expect(panel).toContain('openLayerColor(button.dataset.layerColor ?? "")');
    expect(menu).toMatch(/export function openLayerColor[\s\S]*?openColorPopover\(/);
  });

  it("has the same picker at the end of the row menu's colors", () => {
    expect(menu).toContain('data-layer-item="color"');
    expect(menu).toContain('if (what === "color") openLayerColor(layer.id);');
  });
});
