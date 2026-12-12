import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, renderIssuePdf } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { PLAN_CASING_IN } from "../src/document/underlay-display.ts";
import { ARCH_LINE_IN } from "../src/document/print-arch-ink.ts";
import { renderShapeLayerHtml } from "../src/sheet/draw-ui.ts";
import { makePng } from "./underlay-fixtures.ts";

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function apply(document: Doc, ...actions: Action[]): Doc {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

/** Walls round a room with a door, a Zone in it and a desk from the library, over an aerial in `tone`. */
function roomOn(tone: "faded" | "color"): Doc {
  let d = apply(
    createProject({ name: "Cased" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    {
      type: "placeUnderlay", sheetId: "B1", fileName: "earth.png", mimeType: "image/png", tone,
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 40, g: 44, b: 48 })), sourceWidth: 48, sourceHeight: 32,
    },
    { type: "drawWalls", sheetId: "B1", points: [P(2, 2), P(10, 2), P(10, 8), P(2, 8)], closed: true, thicknessIn: 0.2 },
  );
  const north = findSheet(d, "B1")!.shapes.find((s) => s.geom.kind === "wall" && s.geom.a.yIn === 2 && s.geom.b.yIn === 2)!;
  d = apply(
    d,
    { type: "editWalls", sheetId: "B1", edit: { op: "addOpening", shapeId: north.id, id: "d1", kind: "door", offsetIn: 3, widthIn: 1, side: 1 } },
    { type: "drawZone", sheetId: "B1", at: P(5, 5), name: "Lobby" },
    { type: "placeSymbol", sheetId: "B1", symbolId: "drawio-floorplan/desk-corner", at: P(6, 6), id: "desk" },
  );
  return apply(d, { type: "clearSelection" });
}

async function content(d: Doc): Promise<string> {
  const text = Array.from(await renderIssuePdf(d), (b) => String.fromCharCode(b)).join("");
  return [...text.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
}

const html = (d: Doc) => renderShapeLayerHtml({ sheet: findSheet(d, "B1")!, selection: d.selection, pxPerIn: 96 });

describe("white casing on Walls, Zones and library symbols over a Color Underlay", () => {
  it("draws the casing on the desk between the Zone fill and the wall bodies", () => {
    const color = html(roomOn("color"));
    const plain = color.match(/<g class="plan-casing-plain"[^>]*>/g) ?? [];
    // One for the wall scene (Zone edge, wall outline, door marks), one for the desk symbol.
    expect(plain.length).toBe(2);
    expect(color.indexOf("zone-fill")).toBeLessThan(color.indexOf("plan-casing-plain"));
    expect(color.indexOf("plan-casing-plain")).toBeLessThan(color.indexOf("wall-body"));
    const symbolCasing = color.lastIndexOf("plan-casing-plain");
    expect(symbolCasing).toBeLessThan(color.indexOf('data-symbol-id="drawio-floorplan/desk-corner"'));
    expect(html(roomOn("faded"))).not.toContain("plan-casing");
  });

  it("prints the same casing before the ink, around the printed wall weight", async () => {
    const wide = ((ARCH_LINE_IN + 2 * PLAN_CASING_IN) * 72).toFixed(2).replace(/\.?0+$/, "");
    const color = await content(roomOn("color"));
    const faded = await content(roomOn("faded"));
    const white = (pdf: string) => (pdf.match(/1 1 1 RG/g) ?? []).length;
    expect(white(color)).toBeGreaterThan(white(faded));
    expect(color).toContain(`${wide} w`);
  });
});
