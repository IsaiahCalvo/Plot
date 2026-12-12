import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { slotSpot } from "../src/sheet/selection-bar-pick.ts";

// UI audit 33 (docs/ui/audit-ui/ROUND-33.md).
describe("the Selecting bar for a docked schedule's row sits off the rows (UI audit 33)", () => {
  // The Patching Schedule at 1366 x 768: head 349 to 397, title ends at 246, buttons from 926; sync line words end at 182, grid from 429.
  const head = { left: 254, top: 349, right: 918, bottom: 397 };
  const band = { left: 190, top: 387, right: 1357, bottom: 429 };

  it("goes in the head, right-aligned to the buttons and centered top to bottom", () => {
    expect(slotSpot([head, band], 301, 38)).toEqual({ left: 617, top: 354 });
  });

  it("drops to the band under the buttons when the head is too narrow, as in the dock between both panels", () => {
    const narrow = { left: 518, top: 349, right: 654, bottom: 397 };
    expect(slotSpot([narrow, band], 301, 38)).toEqual({ left: 1056, top: 389 });
  });

  it("goes back over the rows only when neither has room", () => {
    expect(slotSpot([{ left: 0, top: 0, right: 200, bottom: 48 }, { left: 0, top: 48, right: 400, bottom: 60 }], 301, 38)).toBeNull();
    expect(slotSpot([], 301, 38)).toBeNull();
  });

  it("uses those rooms in grid mode and stays shown there while you press a row", () => {
    const bar = readFileSync("src/sheet/selection-bar.ts", "utf8");
    expect(bar).toContain("slots: headSlots(want.grid)");
    expect(bar).toContain('if (bar && bar.dataset.selBarSpot !== "head") bar.hidden = true;');
  });
});

describe("the Closet header stays at the top (UI audit 33)", () => {
  it("lets only Closet's rows scroll under Tag; its header keeps its place as the rows scroll down", () => {
    const css = readFileSync("src/styles/panels.css", "utf8");
    const block = css.slice(css.indexOf('.sc-grid[data-key-x="1"]'));
    expect(block).toMatch(/> tbody > tr > td\[data-x="0"\] \{\s*position: static;/);
    expect(block).not.toMatch(/> \* > tr > td\[data-x="0"\] \{\s*position: static;/);
    expect(block).toMatch(/> thead > tr > td\[data-x="0"\] \{\s*left: auto;/);
  });
});

describe("a refused field's red ring and its words go together (UI audit 33)", () => {
  const panel = readFileSync("src/shell/selection-panel.ts", "utf8");
  const refuse = panel.slice(panel.indexOf("function refuse("), panel.indexOf("const refusals = new WeakMap"));

  it("clears the ring of a field whose note a newer refusal in its section takes away", () => {
    expect(refuse).toContain("refusals.get(other)?.()");
    expect(refuse.indexOf('querySelectorAll(".pp-error")')).toBeLessThan(refuse.indexOf('field.classList.add("is-invalid")'));
  });

  it("keeps an older refusal's timer from clearing a newer one on the same field", () => {
    expect(refuse).toContain("refusals.get(field)?.();");
    expect(refuse).toContain("if (refusals.get(field) !== clear) return;");
    expect(refuse).toContain("window.clearTimeout(timer);");
  });
});
