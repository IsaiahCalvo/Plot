import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { Shape } from "../src/document/model.ts";
import { styleRowsHtml } from "../src/shell/fill-style-panel.ts";

const picture = {
  id: "p", stroke: { color: "#1f3b57", weightIn: 0.015, dash: [] }, fill: { kind: "none" },
  geom: { kind: "image", a: { xIn: 1, yIn: 1 }, b: { xIn: 4, yIn: 3 }, mimeType: "image/png", bytesBase64: "", widthPx: 300, heightPx: 200 },
} as unknown as Shape;

it("a picture offers no Outline or Dash: it draws neither (KAL-972)", () => {
  expect(styleRowsHtml([picture])).toBe("");
  expect(readFileSync("src/shell/selection-panel.ts", "utf8")).toContain('styleRows ? section("style", "Style", styleRows) : ""');
});

it("a picture's corner keeps its proportions, turned or not, as Survey's does", () => {
  const tools = readFileSync("src/sheet/desk-tools.ts", "utf8");
  expect(tools).toContain('kind === "image" && CORNER_IDS.includes(handle)');
  expect(tools.match(/\|\| round \|\| keepsShape\(kind, state\.handle\)/g)).toHaveLength(2);
});
