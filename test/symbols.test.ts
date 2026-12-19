import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { distanceToShape, geomBox } from "../src/document/shapes.ts";
import { parseSymbolPath, symbolFlipped, symbolRotation, symbolSize, type SymbolGeom } from "../src/document/symbols.ts";
import { layerForCategory } from "../src/document/symbol-actions.ts";
import { filterLibrary, LIBRARY_SETS, LIBRARY_SYMBOLS, librarySymbol } from "../src/library/catalog.ts";
import { feetInches } from "../src/sheet/library-panel.ts";

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const DESK = "drawio-floorplan/desk-corner";
const RACK = "drawio-rack/rack-42u";

function base(): Doc {
  return applyAction({ document: createProject({ name: "Library" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
}

function apply(document: Doc, ...actions: Action[]): Doc {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

function symbols(document: Doc) {
  return (findSheet(document, S)?.shapes ?? []).filter((shape) => shape.geom.kind === "symbol") as { id: string; layerId: string; geom: SymbolGeom }[];
}

function placed(): Doc {
  return apply(base(), { type: "placeSymbol", sheetId: S, symbolId: DESK, at: P(5, 5), id: "desk" }, { type: "placeSymbol", sheetId: S, symbolId: RACK, at: P(10, 6), id: "rack" });
}

describe("Symbol library catalog", () => {
  it("ships only sets with a commercial license, each symbol with a drawing and a real size", () => {
    expect(LIBRARY_SETS.every((set) => set.license === "Apache License 2.0" && set.author)).toBe(true);
    expect(LIBRARY_SYMBOLS.length).toBeGreaterThan(60);
    for (const symbol of LIBRARY_SYMBOLS) {
      expect(symbol.parts.length).toBeGreaterThan(0);
      expect(symbol.worldW).toBeGreaterThan(0);
      symbol.parts.forEach((part) => expect(parseSymbolPath(part.d).length).toBeGreaterThan(0));
    }
    expect(new Set(LIBRARY_SYMBOLS.map((s) => s.id)).size).toBe(LIBRARY_SYMBOLS.length);
  });

  it("searches every word and filters by category", () => {
    expect(filterLibrary("patch 24", new Set()).map((s) => s.name)).toEqual(["Patch panel, 24 port"]);
    expect(filterLibrary("", new Set(["Doors"])).every((s) => s.category === "Doors")).toBe(true);
    expect(filterLibrary("toilet", new Set(["Furniture"]))).toHaveLength(0);
    expect(filterLibrary("idf", new Set()).some((s) => s.name.startsWith("Rack"))).toBe(true);
  });

  it("says a real size the way a tape reads", () => {
    expect(feetInches(31.625)).toBe(`2' 7-5/8"`);
    expect(feetInches(6)).toBe(`6"`);
    expect(feetInches(23.99)).toBe(`2' 0"`);
  });
});

describe("Placed library symbols", () => {
  it("drops as a Shape on its category's Layer at true size, with no Device and no tag", () => {
    const doc = placed();
    const [desk, rack] = symbols(doc);
    expect(doc.devices).toHaveLength(0);
    expect(desk!.layerId).toBe("layer-furniture");
    expect(rack!.layerId).toBe("layer-shapes");
    expect(layerForCategory("Doors")).toBe("layer-openings");
    const size = symbolSize(desk!.geom);
    // No Drawing Scale: a quarter inch to the foot, 1/72.
    expect(size.widthIn).toBeCloseTo(librarySymbol(DESK)!.worldW / 72, 6);
    expect(desk!.geom.parts).toEqual(librarySymbol(DESK)!.parts);
  });

  it("picks on its whole footprint", () => {
    const desk = findSheet(placed(), S)!.shapes.find((s) => s.id === "desk")!;
    expect(distanceToShape(P(5, 5), desk)).toBe(0);
    expect(distanceToShape(P(9, 5), desk)).toBeGreaterThan(1);
  });

  it("moves, rotates, mirrors and scales through the Shape verbs, each one step", () => {
    const doc = placed();
    const moved = apply(doc, { type: "moveShapes", sheetId: S, shapeIds: ["desk"], dxIn: 1, dyIn: 2 });
    expect(symbols(moved)[0]!.geom.at).toEqual(P(6, 7));
    const turned = apply(doc, { type: "rotateShape", sheetId: S, shapeId: "desk", deg: 90 });
    expect(symbolRotation(symbols(turned)[0]!.geom)).toBeCloseTo(90, 6);
    const mirrored = apply(doc, { type: "mirrorShape", sheetId: S, shapeId: "desk", a: P(5, 0), b: P(5, 10) });
    expect(symbolFlipped(symbols(mirrored)[0]!.geom)).toBe(true);
    const scaled = apply(doc, { type: "scaleShape", sheetId: S, shapeId: "desk", ratio: 2, origin: P(5, 5) });
    expect(symbolSize(symbols(scaled)[0]!.geom).widthIn).toBeCloseTo(symbolSize(symbols(doc)[0]!.geom).widthIn * 2, 6);
    const box = geomBox(symbols(doc)[0]!.geom);
    const fitted = apply(doc, { type: "resizeShape", sheetId: S, shapeId: "desk", box: { ...box, widthIn: 2, heightIn: 1 } });
    expect(symbolSize(symbols(fitted)[0]!.geom).widthIn).toBeCloseTo(2, 6);
  });

  it("edits size, angle, flip and Layer from the right panel", () => {
    const doc = placed();
    const next = apply(
      doc,
      { type: "editSymbol", sheetId: S, shapeId: "desk", patch: { widthIn: 1.5, heightIn: 0.75 } },
      { type: "editSymbol", sheetId: S, shapeId: "desk", patch: { turnDeg: 90 } },
      { type: "editSymbol", sheetId: S, shapeId: "desk", patch: { flip: "h" } },
      { type: "editSymbol", sheetId: S, shapeId: "desk", patch: { layerId: "layer-shapes" } },
    );
    const desk = symbols(next)[0]!;
    expect(symbolSize(desk.geom).widthIn).toBeCloseTo(1.5, 6);
    expect(symbolSize(desk.geom).heightIn).toBeCloseTo(0.75, 6);
    expect(symbolRotation(desk.geom)).toBeCloseTo(270, 6);
    expect(symbolFlipped(desk.geom)).toBe(true);
    expect(desk.layerId).toBe("layer-shapes");
    expect(() => apply(doc, { type: "editSymbol", sheetId: S, shapeId: "desk", patch: { widthIn: 0 } })).toThrow(/above 0/);
  });

  it("refuses a drop on a locked Layer or far off the canvas", () => {
    const locked = apply(base(), { type: "setSheetLayerLocked", sheetId: S, layerId: "layer-furniture", locked: true });
    expect(() => apply(locked, { type: "placeSymbol", sheetId: S, symbolId: DESK, at: P(5, 5) })).toThrow(/locked/);
    expect(() => apply(base(), { type: "placeSymbol", sheetId: S, symbolId: DESK, at: P(-999, 5) })).toThrow(/Viewport/);
    // Past the Viewport's own box is still the canvas.
    expect(() => apply(base(), { type: "placeSymbol", sheetId: S, symbolId: DESK, at: P(-1, 5) })).not.toThrow();
  });

  it("saves its drawing in the .plt and opens without the library", () => {
    const doc = placed();
    const back = parsePlot(serializePlot(doc));
    expect(symbols(back)).toEqual(symbols(doc));
    // A symbol this build of Plot has never heard of still opens and draws.
    const renamed = parsePlot(serializePlot(doc).replaceAll(DESK, "someone-else/desk"));
    expect(symbols(renamed)[0]!.geom.symbolId).toBe("someone-else/desk");
    expect(symbols(renamed)[0]!.geom.parts).toEqual(symbols(doc)[0]!.geom.parts);
  });

  it("prints on the issued PDF, and a hidden Layer does not", async () => {
    const doc = placed();
    const pdf = Array.from(await renderIssuePdf(doc), (b) => String.fromCharCode(b)).join("");
    const plain = Array.from(await renderIssuePdf(base()), (b) => String.fromCharCode(b)).join("");
    expect(pdf.length).toBeGreaterThan(plain.length + 2000);
    expect(pdf).toMatch(/ c [bBsS]\n?/);
    const hidden = apply(doc, { type: "setSheetLayerHidden", sheetId: S, layerId: "layer-furniture", hidden: true }, { type: "setSheetLayerHidden", sheetId: S, layerId: "layer-shapes", hidden: true });
    const gone = Array.from(await renderIssuePdf(hidden), (b) => String.fromCharCode(b)).join("");
    expect(gone.length).toBeLessThan(pdf.length - 2000);
  });
});
