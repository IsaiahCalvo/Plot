import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gridColors, hslToHex } from "../src/shell/color-popover-parts.ts";
import { popoverHtml } from "../src/shell/color-popover.ts";
import { rowsHtml, type Row } from "../src/sheet/context-menu-rows.ts";

/** KAL-792: Plot's right-click menu and color popover take Survey's layout. */

describe("the right-click menu, as Survey's", () => {
  const run = () => {};
  it("draws a glyph before each row's words, and keeps the room on a row with none", () => {
    const rows: Row[] = [
      { kind: "item", id: "copy", label: "Copy", key: "Ctrl C", run },
      { kind: "item", id: "delete", label: "Delete", run },
      { kind: "item", id: "same-kind", label: "Same kind", run },
      { kind: "item", id: "no-glyph", label: "Bare", run },
      { kind: "rule" },
      { kind: "sub", id: "arrange", label: "Arrange", rows: [] },
    ];
    const html = rowsHtml(rows);
    expect(html).toMatch(/data-canvas-item="copy" ><svg class="ic" style="width:14px;height:14px"[^>]*><use href="#ic-copy"\/><\/svg><span>Copy<\/span><kbd>Ctrl C<\/kbd>/);
    expect(html).toMatch(/data-canvas-item="delete" ><svg[^>]*><use href="#ic-trash"\/>/);
    expect(html).toMatch(/data-canvas-item="same-kind" ><svg[^>]*><use href="#ic-selectLike"\/>/);
    expect(html).toMatch(/data-canvas-item="no-glyph" ><span class="menu-tick-space" aria-hidden="true"><\/span><span>Bare/);
    // A submenu row: its glyph first, its chevron last.
    expect(html).toMatch(/data-canvas-sub="arrange" ?><svg[^>]*><use href="#ic-bringFront"\/><\/svg><span>Arrange<\/span><svg class="ic" style="width:12px;height:12px"[^>]*><use href="#ic-chev"\/>/);
  });

  it("draws the open lock once a Layer is locked", () => {
    const html = rowsHtml([{ kind: "item", id: "lock", label: "Unlock its Layer", run }]);
    expect(html).toContain('<use href="#ic-unlock"/>');
  });

  it("turns only the chevron, never the row's glyph", () => {
    const css = readFileSync("src/styles/edit.css", "utf8");
    expect(css).toContain(".canvas-menu [data-canvas-sub] .ic:last-child {");
    expect(css).not.toMatch(/\.canvas-menu \[data-canvas-sub\] \.ic \{/);
  });
});

describe("the color popover, as Survey's", () => {
  it("builds Survey's 8 by 6 grid: seven hues and a grey column, light to dark", () => {
    const grid = gridColors();
    expect(grid).toHaveLength(48);
    expect(hslToHex(0, 85, 56)).toBe("#ee2f2f");
    expect(grid[7]).toBe("#ffffff");
    expect(grid[47]).toBe("#141414");
    expect(grid[16]).toBe(hslToHex(0, 85, 56));
  });

  it("opens on the grid, with a switch to the spectrum in its head", () => {
    const html = popoverHtml({ label: "Fill color", value: "#1e6fd9", opacity: 1 }, []);
    expect(html).toContain('<div class="cp-view" data-view="grid">');
    expect(html).toMatch(/role="radiogroup" aria-label="Preset colors"/);
    expect(html).toMatch(/data-cp-view="grid" aria-selected="true"/);
    expect(html).toMatch(/data-cp-view="spectrum" aria-selected="false"/);
    expect(html).toContain("<hex-color-picker");
    expect(html).toContain('<div class="fs-pop-sub">Opacity</div>');
  });

  it("puts every row of swatches in the same eight columns, and the grid in the spectrum's room", () => {
    const swatch = readFileSync("src/styles/swatch.css", "utf8");
    expect(swatch).toMatch(/\.fs-color-pop \.sw-group \{\s*grid-template-columns: repeat\(8, var\(--sw-size\)\);/);
    const css = readFileSync("src/styles/color-picker.css", "utf8");
    expect(css).toMatch(/\.fs-color-pop \.sw-group \{\s*--sw-size: 20px;\s*flex: none;\s*grid-template-columns: repeat\(8, var\(--sw-size\)\);[^}]*\bgap: 4px;/);
    // Six 20 px rows with 4 px between them are 140 px, and so is the spectrum.
    expect(css).toMatch(/\.fs-color-pop \.fs-picker \{\s*width: 100%;\s*height: 140px;/);
  });
});
