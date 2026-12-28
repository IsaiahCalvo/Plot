import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { pageMarks } from "../src/document/recipes/page-marks.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { paintLiftedText } from "../src/document/print-lifted-text.ts";
import type { Shape } from "../src/document/shapes.ts";

/** KAL-1016: a detail page's wire colors break their wire with a white edge. The copy Detach and Duplicate made drew the wire through them. */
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
