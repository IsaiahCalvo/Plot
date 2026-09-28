import { describe, expect, it } from "vitest";
import { applyAction, createProject, renderIssuePdf } from "../src/document/index.ts";
import { LAYER_DIMENSIONS } from "../src/document/layers.ts";

type Doc = ReturnType<typeof createProject>;

function content(document: Doc): string {
  const text = Array.from(renderIssuePdf(document), (b) => String.fromCharCode(b)).join("");
  return [...text.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
}

function withDimension(ends: "arrow" | "tick" | "dot", vertical = false): Doc {
  const sheet = applyAction({
    document: createProject({ name: "Dimension Print" }),
    action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
  });
  return applyAction({
    document: sheet,
    action: {
      type: "drawDimension",
      sheetId: "B1",
      a: { xIn: 2, yIn: 2 },
      b: vertical ? { xIn: 2, yIn: 6 } : { xIn: 6, yIn: 2 },
      angleRad: null,
      offsetIn: -0.5,
      style: { ends, textPt: 10 },
    },
  });
}

describe("Dimensions on the issued PDF", () => {
  it("prints the length in paper inches on a Sheet with no Drawing Scale", () => {
    const out = content(withDimension("arrow"));
    expect(out).toContain('(4.00") Tj');
    expect(out).toContain("/F1 10 Tf");
    // Unturned text: an identity turn with a translate.
    expect(out).toMatch(/\n1 0 0 1 [\d.]+ [\d.]+ cm\nBT/);
  });

  it("turns a vertical Dimension's text to read bottom to top", () => {
    const out = content(withDimension("tick", true));
    expect(out).toMatch(/\n0 1 -1 0 [\d.]+ [\d.]+ cm\nBT/);
  });

  it("fills arrow ends and dots, and leaves a hidden Dimensions layer off the page", () => {
    expect(content(withDimension("arrow"))).toMatch(/ l [\d. ]+ l f/);
    expect(content(withDimension("dot"))).toMatch(/ c f/);
    const hidden = applyAction({
      document: withDimension("arrow"),
      action: { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_DIMENSIONS, hidden: true },
    });
    expect(content(hidden)).not.toContain('(4.00") Tj');
  });
});
