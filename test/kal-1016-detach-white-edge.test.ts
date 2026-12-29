import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { pageMarks, pathMarks } from "../src/document/recipes/page-marks.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { paintLiftedText } from "../src/document/print-lifted-text.ts";
import { shapeOfMark } from "../src/document/recipes/detach.ts";
import type { Shape } from "../src/document/shapes.ts";

/** KAL-1016: the copy Detach and Duplicate make of a page prints as the page does: white edges, arrowheads, holes and squeezed words. */
let school: PlotDocument;
let page: Sheet;
const edged = (shapes: readonly Shape[]) => shapes.filter((shape) => shape.geom.kind === "text" && shape.geom.halo).length;
const words = () => pageMarks(school, page).filter((mark) => mark.k === "text" && mark.halo).length;

beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  page = allSheets(school).find((sheet) => sheet.generated && pageMarks(school, sheet).some((mark) => mark.k === "text" && mark.halo))!;
}, 120_000);

it("keeps the white edge through Detach, save and open", () => {
  expect(words()).toBeGreaterThan(0);
  const detached = applyAction({ document: school, action: { type: "detachPage", sheetId: page.id } });
  const reopened = parsePlot(serializePlot(detached));
  expect(edged(allSheets(reopened).find((sheet) => sheet.id === page.id)!.shapes)).toBe(words());
});

it("keeps it on the page Duplicate makes", () => {
  const before = new Set(allSheets(school).map((sheet) => sheet.id));
  const copied = applyAction({ document: school, action: { type: "duplicatePage", sheetId: page.id } });
  expect(edged(allSheets(copied).find((sheet) => !before.has(sheet.id))!.shapes)).toBe(words());
});

it("prints the edge under the words, once to a reader, and none where the page had none", () => {
  const shape = (halo: boolean) => ({ id: "w", layerId: "shapes", stroke: { weightIn: 0.007, dash: [], color: "#000000" }, geom: { kind: "text", origin: { xIn: 1, yIn: 1 }, widthIn: 1, heightIn: 0.2, text: "Red", sizePt: 5, background: "none", face: "regular", ...(halo ? { halo: true } : {}) } }) as unknown as Shape;
  const ops = (halo: boolean) => {
    const builder = new PdfPageBuilder();
    const one = shape(halo);
    paintLiftedText(builder, one, one.geom as Extract<Shape["geom"], { kind: "text" }>, 1, 1);
    return builder.build().operators;
  };
  const text = ops(true);
  expect(text.indexOf("/Artifact BMC")).toBeGreaterThan(-1);
  expect(text.indexOf("/Artifact BMC")).toBeLessThan(text.lastIndexOf("/F1 "));
  expect(text).toMatch(/\/H1 5/);
  expect(ops(false)).not.toContain("Artifact");
});

it("gives a filled mark no outline of its own, and Arial words their own face", () => {
  const fill = shapeOfMark({ k: "rect", x: 0, y: 0, w: 1, h: 1, wPt: 0, fill: "#000000", color: "#000000", item: "" }, "f");
  expect(fill.stroke.opacity).toBe(0);
  expect(shapeOfMark({ k: "rect", x: 0, y: 0, w: 1, h: 1, wPt: 1, fill: "#000000", color: "#000000", item: "" }, "g").stroke.opacity).toBeUndefined();
  const word = shapeOfMark({ k: "text", x: 0, y: 1, text: "3/4”", sizePt: 5, face: "regular", family: "arial", color: "#000000", item: "" }, "t");
  const builder = new PdfPageBuilder();
  paintLiftedText(builder, word, word.geom as Extract<Shape["geom"], { kind: "text" }>, 1, 1);
  expect(builder.build().operators).toContain("(3/4\\224) Tj");
});

const at = (xIn: number, yIn: number) => ({ xIn, yIn });
/** Straight sides through the corners, brought back to the start or left open. */
const run = (corners: readonly (readonly [number, number])[], closed: boolean) => ({
  closed,
  cubics: corners.flatMap(([x, y], i) => {
    const next = corners[i + 1] ?? (closed ? corners[0] : undefined);
    return next ? [{ p0: at(x, y), c1: at(x, y), c2: at(...next), p1: at(...next) }] : [];
  }),
});
const box = (a: number, b: number, back = false) => {
  const corners = [[a, a], [b, a], [b, b], [a, b]] as const;
  return run(back ? [...corners].reverse() : corners, true);
};
const base = (wPt: number) => ({ color: "#000000", item: "", k: "curve" as const, wPt });

it("fills an arrowhead whose outline the drawing left open, and keeps its line open", () => {
  const head = run([[0, 0], [1, 0], [1, 1]], false);
  const solid = pathMarks([head], { fill: "#000000", evenOdd: false }, base(0));
  expect(solid).toHaveLength(1);
  expect(shapeOfMark(solid[0]!, "a")).toMatchObject({ fill: { color: "#000000" }, geom: { kind: "polyline", closed: true, points: [at(0, 0), at(1, 0), at(1, 1)] } });
  const lined = pathMarks([head], { fill: "#ffffff", evenOdd: false }, base(1));
  expect(lined).toMatchObject([{ closed: true, wPt: 0, fill: "#ffffff" }, { closed: false, wPt: 1 }]);
});

it("cuts a letter's hole out of its fill, and fills an island in the hole", () => {
  const letter = pathMarks([box(0, 6), box(1, 5, true)], { fill: "#000000", evenOdd: false }, base(0));
  expect(letter).toHaveLength(1);
  // Out along the seam, round the hole, back along the seam: 4 + 1 + 4 + 1.
  expect(shapeOfMark(letter[0]!, "l").geom).toMatchObject({ points: { length: 10 } });
  expect(pathMarks([box(0, 6), box(1, 5)], { fill: "#000000", evenOdd: false }, base(0))).toHaveLength(2);
  expect(pathMarks([box(0, 6), box(1, 5), box(2, 4)], { fill: "#000000", evenOdd: true }, base(0))).toHaveLength(2);
});

it("keeps squeezed words squeezed through save and open", () => {
  const word = shapeOfMark({ k: "text", x: 1, y: 1, text: "Location", sizePt: 6, face: "bold", stretch: 0.8, color: "#000000", item: "" }, "t");
  const opened = parsePlot(serializePlot({ ...school, sections: school.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id === "B1" ? { ...sheet, shapes: [word] } : sheet)) })) }));
  const back = allSheets(opened).find((sheet) => sheet.id === "B1")!.shapes[0]!;
  expect(back.geom).toMatchObject({ stretch: 0.8 });
  const builder = new PdfPageBuilder();
  paintLiftedText(builder, back, back.geom as Extract<Shape["geom"], { kind: "text" }>, 1, 1);
  expect(builder.build().operators).toContain("80 Tz");
});

it("leaves the Board Schedule on the page it sat on, and prints it nowhere else", () => {
  const lead = allSheets(school).find((sheet) => sheet.generated?.recipe === "enclosureSchedule")!;
  const boards = (doc: PlotDocument) => allSheets(doc).filter((sheet) => sheet.generated?.recipe === "boardSchedule").length;
  expect(boards(school)).toBe(0);
  const detached = applyAction({ document: school, action: { type: "detachPage", sheetId: lead.id } });
  expect(allSheets(detached).find((sheet) => sheet.id === lead.id)!.detachedFrom?.riders).toContain("board");
  expect(boards(detached)).toBe(0);
  expect(boards(parsePlot(serializePlot(detached)))).toBe(0);
});
