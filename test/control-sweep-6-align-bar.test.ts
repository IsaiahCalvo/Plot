import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { alignButtonsHtml, editModesCardHtml } from "../src/sheet/edit-bar.ts";

/**
 * Control sweep 6: Align typed as AL showed its bar of eight buttons, and none
 * did anything. The dock slot that holds the command bar carries
 * data-edit-mode (the desk's mode), so the click handler's bare
 * [data-edit-mode] caught every click on the bar as a mode pick. The sweep's
 * "Align, typed AL" check uses the bar end to end in the browser.
 */
describe("the command bar's Align buttons", () => {
  const src = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");

  it("the dock slot still names the desk's mode, so a mode pick must be a real mode button", () => {
    expect(src("shell/tool-bar.ts")).toMatch(/class="dock-slot"[^>]*data-edit-mode=/);
    expect(src("sheet/edit-keys.ts")).toContain('closest<HTMLElement>("[data-edit-mode][data-mode-value]")');
    expect(src("sheet/edit-keys.ts")).not.toMatch(/closest<HTMLElement>\("\[data-edit-mode\]"\)/);
  });

  it("an Align button is no mode button", () => {
    expect(alignButtonsHtml()).toContain('data-edit-align="left"');
    expect(alignButtonsHtml()).not.toContain("data-mode-value");
    expect(editModesCardHtml()).toBe("");
  });
});
