import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

/** Safari lets a file box's words spill past its edge and take clicks. The arrow beside Place opened the file chooser. */
it("clips the see-through file box to the button it lies over", () => {
  const css = readFileSync(new URL("../src/styles/chrome.css", import.meta.url), "utf8");
  const rule = /\n\.sr-file \{([^}]*)\}/.exec(css)?.[1] ?? "";
  expect(rule).toContain("overflow: hidden;");
  expect(rule).toContain("clip-path: inset(0);");
});

/** A layer inside the scaled paper made Safari shrink the whole Page as a picture: thin lines and small words dropped out. */
it("asks for no layer inside the paper in Safari", () => {
  const css = readFileSync(new URL("../src/styles/desk.css", import.meta.url), "utf8");
  const rule = /@supports \(hanging-punctuation: first\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
  expect(rule).toContain(".title-strip.title-strip [data-field]");
  expect(rule).toContain(".device-drag-layer.device-drag-layer");
  expect(rule).toContain("will-change: auto;");
});
