import { afterEach, describe, expect, it } from "vitest";
import { annotateModes } from "../src/sheet/annotate-state.ts";
import { renderAnnotateStackHtml } from "../src/shell/annotate-bar.ts";
import { iconNames } from "../src/shell/icons.ts";
import { shortcutGroups } from "../src/shell/shortcuts.ts";

/** Survey's names and icons for the tools the two apps share, where the first pass left Plot's own (KAL-1001). */
afterEach(() => {
  annotateModes.measure = "distance";
});

describe("Measure", () => {
  it("names its kinds as Survey's Measure menu does, in its order, each with its icon", () => {
    const html = renderAnnotateStackHtml({ tool: "measure", scaled: true });
    const kinds = [...html.matchAll(/data-annot-measure="(\w+)"[^>]*aria-label="([^"]+)"[^>]*>(?:<svg[^>]*><use href="#ic-(\w+)"\/><\/svg>)?([^<]*)</g)].map((m) => [m[2], m[3] ?? null, m[4]]);
    expect(kinds).toEqual([
      ["Length", "measureLength", "Length"],
      ["Area", "measureArea", "Area"],
      ["Perimeter", "measurePerimeter", "Perimeter"],
      ["Angle", "measureAngle", "Angle"],
      ["Quick", null, "Quick"],
    ]);
    for (const [, name] of kinds) if (name) expect(iconNames()).toContain(name);
  });
});

describe("Keyboard shortcuts", () => {
  it("calls V Rectangle Select, as the Select menu does", () => {
    const tools = shortcutGroups().find((group) => group.title === "Tools")!.rows.map((row) => row[0]);
    expect(tools.slice(0, 4)).toEqual(["Pan", "Rectangle Select", "Lasso Select", "Text Select"]);
    expect(tools).toContain("Partial Eraser");
  });
});
