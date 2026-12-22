import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const split = readFileSync("src/shell/split-view.ts", "utf8");

it("ends a split's closing glide at once when the whole set comes next, so its board gets the whole desk", () => {
  const start = split.indexOf('if (layout.mode === "single" || isPhone() || wholeSetOnFor(path)');
  const branch = split.slice(start, split.indexOf("return;", start));
  // hide() starts the glide; the whole set measures the desk in this same task, so the glide must already be over.
  expect(branch).toMatch(/hide\(\);[\s\S]*if \(leaving && wholeSetOnFor\(path\)\) endInsetGlide\(\);/);
});

it("still glides from a split to one view", () => {
  const hide = split.slice(split.indexOf("function hide(): void {"), split.indexOf("function hideNow(): void {"));
  expect(hide).toContain("glideInsets(NO_INSETS,");
  // The glide's end gives the desk its whole area back and takes the panes away.
  const end = split.slice(split.indexOf("function endInsetGlide(): void {"), split.indexOf("function fadeHost("));
  expect(end).toMatch(/setInsets\(glide\.to\);[\s\S]*glide\.done\?\.\(\);/);
});

it("lets a table pane's last row scroll clear of the undo and zoom bar in the corner", () => {
  const css = readFileSync("src/styles/split-view.css", "utf8");
  expect(css).toMatch(/\.split-pane:last-of-type > \.split-body\.is-table \{\s*padding-bottom: calc\(var\(--h-bar\) \+ 2 \* var\(--dock-gap\)\);/);
  // The bar sits in the last pane's corner in every split: panes come first to last, left to right, top to bottom.
  expect(split).toMatch(/columns: \[\[1, 1\], \[3, 1\]\],\s*rows: \[\[1, 1\], \[1, 3\]\],\s*quad: \[\[1, 1\], \[3, 1\], \[1, 3\], \[3, 3\]\]/);
});
