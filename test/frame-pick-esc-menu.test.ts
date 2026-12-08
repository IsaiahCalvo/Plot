import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const pick = readFileSync(path.join(__dirname, "..", "src/sheet/frame-pick.ts"), "utf8");

/** PR 871 walk: Esc on the File menu dropped the Viewport pick; every other menu kept it. */
describe("Esc shuts an open menu before it drops the frame pick", () => {
  it("leaves the pick while a popover or menu is open", () => {
    expect(pick).toContain(`if (document.querySelector(':is(.popover, [role="menu"]):not([hidden])')) return;`);
  });

  it("leaves it when something else already took the Esc", () => {
    expect(pick).toContain('if (event.key !== "Escape" || event.defaultPrevented) return;');
  });
});
