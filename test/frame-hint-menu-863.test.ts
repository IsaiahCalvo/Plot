import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(__dirname, "..", "src/styles/edit.css"), "utf8");

/** PR 863 walk: "Selecting Viewport" sat over a page tab's menu and covered "Open". */
describe("the frame pick hint steps out while a menu is open", () => {
  it("fades out while any popover or menu is open", () => {
    expect(css).toMatch(/body:has\(:is\(\.popover, \[role="menu"\]\):not\(\[hidden\]\)\) \.frame-pick-hint \{\s*opacity: 0;\s*visibility: hidden;\s*transition: opacity var\(--motion-menu-exit\) var\(--ease-in\), visibility 0s linear var\(--motion-menu-exit\);\s*\}/);
  });

  it("fades back in on the menu's time when the menu shuts", () => {
    expect(css).toContain("transition: opacity var(--motion-menu) var(--ease-out), visibility 0s;");
  });

  it("still hides under a dialog", () => {
    expect(css).toMatch(/body:has\(> \.dialog-backdrop, \.dialog-host > \.dialog-backdrop\) \.frame-pick-hint \{\s*display: none;\s*\}/);
  });
});
