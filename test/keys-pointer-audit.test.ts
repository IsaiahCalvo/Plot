import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NUDGE_FINE_IN, NUDGE_IN, NUDGE_SHIFT_IN, nudgeDelta } from "../src/document/drawing-geometry.ts";
import { WHEEL_NOTCH_STEP_FACTOR } from "../src/sheet/wheel.ts";

/** Keyboard and pointer audit beside Survey (2026-11-10): what was measured and what was fixed. */
const src = (path: string): string => readFileSync(path, "utf8");

describe("keys", () => {
  it("nudge by 1/16 in, Shift 1/4 in, Ctrl 1/64 in", () => {
    expect(nudgeDelta("ArrowRight", {})).toEqual({ dxIn: NUDGE_IN, dyIn: 0 });
    expect(nudgeDelta("ArrowUp", { shiftKey: true })).toEqual({ dxIn: 0, dyIn: -NUDGE_SHIFT_IN });
    expect(nudgeDelta("ArrowLeft", { ctrlKey: true })).toEqual({ dxIn: -NUDGE_FINE_IN, dyIn: 0 });
    expect([NUDGE_IN, NUDGE_SHIFT_IN, NUDGE_FINE_IN]).toEqual([1 / 16, 1 / 4, 1 / 64]);
  });

  it("light Undo and name the step at once after an arrow key, before the burst is recorded", () => {
    const main = src("src/main.ts");
    expect(main).toMatch(/canUndo: \(\) => fieldSession !== null \|\| documentHistory\.canUndo\(\)/);
    expect(main).toMatch(/undoLabel: \(\) => \(fieldSession \?/);
  });

  it("open the Shift+F10 menu beside the pick, not at the middle of the plan", () => {
    expect(src("src/sheet/context-menu-bind.ts")).toMatch(/\.device-mark\.is-selected, \.handle-layer[\s\S]{0,420}x = Math\.min\(box\.right, r\.right \+ 4\);/);
  });
});

describe("pointer", () => {
  it("zooms a wheel notch by Survey's factor", () => {
    expect(WHEEL_NOTCH_STEP_FACTOR).toBeCloseTo(Math.exp(0.145), 9);
  });

  it("opens a placed schedule's grid on a double-click, not the Viewport under it", () => {
    const desk = src("src/sheet/desk.ts");
    const at = desk.indexOf('target.closest("[data-sheet-table]") && sheet.sheetTable && live.document');
    expect(at).toBeGreaterThan(0);
    expect(desk.slice(at, at + 400)).toMatch(/runPageGo\(\{ kind: "schedule", schedule: sheet\.sheetTable\.kind \}/);
    // Before the Viewport's own double-click, or that one wins.
    expect(at).toBeLessThan(desk.indexOf("const inViewport =\n        Boolean(target.closest(\"[data-viewport]\"))"));
  });

  it("keeps the minimap off the Viewport bar's Done button", () => {
    expect(src("src/styles/edit.css")).toMatch(/\.region-canvas-top:has\(\.mode-strip\) > \.minimap \{\s*top: 76px;/);
  });
});
