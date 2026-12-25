import { afterEach, describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, renderIssuePdf, serializePlot, type PlotDocument } from "../src/document/index.ts";
import { findSheet } from "../src/document/sheet.ts";
import { cleanDimensionWords, dimensionLayout, dimensionWordsText, parseDimensionGeom, type DimensionGeom } from "../src/document/dimension.ts";
import { dimensionText } from "../src/sheet/dimension-svg.ts";
import { annotate, annotateModes, resetAnnotate } from "../src/sheet/annotate-state.ts";
import { BASELINE_STEP_IN, baselineLineOf, continueFrom, draftDimension } from "../src/sheet/dimension-draft.ts";

function dim(partial: Partial<DimensionGeom> = {}): DimensionGeom {
  return {
    kind: "dimension",
    a: { xIn: 1, yIn: 1 },
    b: { xIn: 3, yIn: 1 },
    angleRad: 0,
    offsetIn: -0.5,
    textPt: 8,
    ends: "arrow",
    roundIn: 1 / 8,
    aLink: null,
    bLink: null,
    ...partial,
  };
}

function placed(): PlotDocument {
  const created = applyAction({ document: createProject({ name: "Words" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return applyAction({
    document: created,
    action: { type: "drawDimension", sheetId: "B1", id: "d1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 }, angleRad: null, offsetIn: -0.5 },
  });
}

function geomOf(document: PlotDocument): DimensionGeom {
  const geom = findSheet(document, "B1")!.shapes.find((s) => s.id === "d1")!.geom;
  if (geom.kind !== "dimension") throw new Error("not a Dimension");
  return geom;
}

function withWords(document: PlotDocument, words: string): PlotDocument {
  return applyAction({ document, action: { type: "setDimensionStyle", sheetId: "B1", shapeIds: ["d1"], style: { words } } });
}

describe("Dimension words", () => {
  it("puts the measured length where <> sits, and lets words replace it", () => {
    expect(dimensionWordsText(`12'-6"`, undefined)).toBe(`12'-6"`);
    expect(dimensionWordsText(`12'-6"`, "<> TYP.")).toBe(`12'-6" TYP.`);
    expect(dimensionWordsText(`12'-6"`, "VIF")).toBe("VIF");
    expect(dimensionWordsText(`3'-0"`, "<> MIN. / <> CLR.")).toBe(`3'-0" MIN. / 3'-0" CLR.`);
  });

  it("saves words trimmed, and empty words as no field at all", () => {
    expect(cleanDimensionWords("  <>   AFF ")).toBe("<> AFF");
    expect(cleanDimensionWords("   ")).toBeUndefined();
    expect(cleanDimensionWords(12)).toBeUndefined();
    expect(cleanDimensionWords("x".repeat(200))).toHaveLength(80);
  });

  it("shows on the desk label with the live length", () => {
    expect(dimensionText(dim({ words: "<> TYP." }), null)).toBe(`2.00" TYP.`);
    expect(dimensionText(dim({ words: "<> TYP." }), 1 / 48)).toBe(`8'-0" TYP.`);
    expect(dimensionText(dim(), 1 / 48)).toBe(`8'-0"`);
  });

  it("is one edit, survives a save and reopen, and clears back to the length", () => {
    const document = withWords(placed(), " <> VIF ");
    expect(geomOf(document).words).toBe("<> VIF");
    const reopened = parsePlot(serializePlot(document));
    expect(geomOf(reopened)).toEqual(geomOf(document));
    const cleared = withWords(reopened, "");
    expect("words" in geomOf(cleared)).toBe(false);
    // Restyling leaves the words alone.
    const restyled = applyAction({ document, action: { type: "setDimensionStyle", sheetId: "B1", shapeIds: ["d1"], style: { textPt: 12 } } });
    expect(geomOf(restyled).words).toBe("<> VIF");
  });

  it("opens an old job's Dimension unchanged, with no words field", () => {
    const old = parseDimensionGeom({ kind: "dimension", a: { xIn: 1, yIn: 1 }, b: { xIn: 2, yIn: 1 }, angleRad: null, offsetIn: 0.3, textPt: 8, ends: "tick", roundIn: 0.125, aLink: null, bLink: null });
    expect("words" in old).toBe(false);
    expect(serializePlot(placed())).not.toContain('"words"');
  });

  it("prints the same words on the issued PDF", async () => {
    const bytes = await renderIssuePdf(withWords(placed(), "<> TYP."));
    const text = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
    expect(text).toContain('(4.00" TYP.) Tj');
  });
});

describe("Baseline dimensions", () => {
  afterEach(() => {
    resetAnnotate(null);
    annotateModes.chain = "single";
  });

  function next(from: DimensionGeom, cursor: { xIn: number; yIn: number }): DimensionGeom {
    const run = continueFrom(from, "baseline");
    Object.assign(annotate, { a: run.a, aLink: run.aLink, chainLine: run.chainLine, step: "end" });
    return draftDimension(cursor)!;
  }

  it("measures each next point from the first point, one step farther out", () => {
    const first = dim();
    const second = next(first, { xIn: 5, yIn: 1 });
    expect(second.a).toEqual(first.a);
    expect(second.angleRad).toBeCloseTo(0);
    expect(second.offsetIn).toBeCloseTo(-0.5 - BASELINE_STEP_IN);
    expect(dimensionLayout(second).lengthIn).toBeCloseTo(4);
    // A point lower on the page still lands on the stacked line, not on its own.
    const third = next(second, { xIn: 7, yIn: 1.6 });
    expect(third.offsetIn).toBeCloseTo(-0.5 - 2 * BASELINE_STEP_IN);
    expect(dimensionLayout(third).lineA.yIn).toBeCloseTo(1 - 0.5 - 2 * BASELINE_STEP_IN);
  });

  it("stacks a vertical run outward to the side it sits on, and keeps the first point's link", () => {
    const link = { kind: "vertex" as const, shapeId: "r1", index: 0 };
    const first = dim({ b: { xIn: 1, yIn: 4 }, angleRad: Math.PI / 2, offsetIn: 0.5, aLink: link });
    expect(dimensionLayout(first).lineA.xIn).toBeCloseTo(0.5);
    const second = next(first, { xIn: 1, yIn: 6 });
    expect(dimensionLayout(second).lineA.xIn).toBeCloseTo(0.5 - BASELINE_STEP_IN);
    expect(second.aLink).toEqual(link);
  });

  it("gives big text more room, and Chained still goes on from the end", () => {
    const big = dim({ textPt: 14 });
    const line = baselineLineOf(big);
    expect(line.through.yIn).toBeCloseTo(1 - 0.5 - (2.5 * 14) / 72);
    const chain = continueFrom(big, "chained");
    expect(chain.a).toEqual(big.b);
    expect(chain.chainLine.through.yIn).toBeCloseTo(0.5);
  });
});
