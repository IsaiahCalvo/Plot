import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Drag audit round six (2026-11-09), traced on the 46 Device school job:
 * the split divider, a pane's pan, an added View and the minimap.
 */
const css = (name: string): string => readFileSync(`src/styles/${name}`, "utf8");
const src = (path: string): string => readFileSync(path, "utf8");

describe("the split divider drag", () => {
  it("moves insets that restyle a few nodes, not the whole app", () => {
    const sheet = css("split-view.css");
    for (const side of ["t", "r", "b", "l"]) {
      expect(sheet).toMatch(new RegExp(`@property --split-${side} \\{\\s*syntax: "<length>";\\s*inherits: false;`));
      expect(sheet).toContain(`--split-${side}: inherit;`);
    }
    // Handed down by name through every node between the root and the regions that read them.
    expect(sheet).toMatch(/html\.has-split body,\s*html\.has-split #app,\s*html\.has-split #app > \.app,\s*html\.has-split \.desk-stack,\s*html\.has-split \.desk-stack > \.region \{/);
  });

  it("takes Esc, and a called-off drag keeps the old split", () => {
    const view = src("src/shell/split-view.ts");
    expect(view).toMatch(/event\.key !== "Escape" \|\| !dragging/);
    expect(view).toMatch(/if \(dragCalledOff\) place\(\);\s*else \{\s*readRatios\(\);\s*save\(\);/);
  });

  it("holds the desk's fit while it moves: a transform on each frame, one real fit on release", () => {
    const view = src("src/shell/split-view.ts");
    expect(view).toMatch(/onDragStart: \(\) => \{[\s\S]{0,160}holdDeskFits\(true\);/);
    expect(view).toMatch(/placeDesk\(\);\s*holdDeskFits\(false\);/);
    const desk = src("src/sheet/desk.ts");
    expect(desk).toMatch(/if \(fitsHeld && camera\.fitted && [^\n]*heldFitFrame\(\)\) return;/);
    expect(desk).toMatch(/fitHolds\.delete\(sheet\.id\);\s*api\.refit\(\);/);
  });

  it("has a grab pad wider than its 5 px strip", () => {
    expect(css("split-view.css")).toMatch(/\.split-gutter::after \{[^}]*inset: 0 -4px;/);
  });
});

describe("a pan inside a pane", () => {
  it("catches up with the travel before the pan began", () => {
    expect(src("src/sheet/split-pane.ts")).toMatch(/is-panning"\);[\s\S]{0,260}lastX = startX;\s*lastY = startY;/);
  });
});

describe("the minimap", () => {
  it("sits under the Sheet tabs, and the readout under it", () => {
    const edit = css("edit.css");
    expect(edit).toMatch(/\.minimap \{\s*position: absolute;\s*top: 46px;/);
    expect(edit).toMatch(/\.has-minimap > \.canvas-readout \{\s*top: 174px;/);
  });
});

describe("an added View in Sheet mode", () => {
  it("moves from anywhere on its frame, not only its label", () => {
    expect(css("draw.css")).toMatch(/\[data-focus="sheet"\] \.sheet-view:not\(\.is-live\) \{\s*pointer-events: auto;[^}]*cursor: move;/);
  });
});
