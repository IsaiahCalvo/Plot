import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, applyActionsInOneSync, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { pageMarks } from "../src/document/recipes/page-marks.ts";
import { canDetach } from "../src/document/recipes/detach.ts";
import { markDiff } from "../src/document/recipes/compare.ts";
import { pageOutOfDate } from "../src/document/recipes/out-of-date.ts";
import { typicalsOnDetailSheet } from "../src/document/detail-sheets.ts";
import { renderIssuePdf, type PrintDocument } from "../src/document/print.ts";
import { distanceToShape, geomContainsPoint, type Shape } from "../src/document/shapes.ts";
import { listOverflow } from "../src/document/front-layout.ts";
import { LAYER_SHAPES } from "../src/document/layers.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { paintLiftedText } from "../src/document/print-lifted-text.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";

/** Slice 13 and 19 leftovers: the last generated pages detach, words keep their face, pictures stay, turned labels pick as they show. */

let school: PlotDocument;
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const sheet = (doc: PlotDocument, id: string): Sheet => allSheets(doc).find((one) => one.id === id)!;
const words = (shapes: readonly Shape[]) => shapes.flatMap((shape) => (shape.geom.kind === "text" ? [shape.geom.text] : []));
const pageIndex = (doc: PlotDocument, id: string) => allSheets(doc).filter((one) => one.inSet !== false).findIndex((one) => one.id === id) + 1;
const pdfOf = async (doc: PlotDocument, id: string) => Buffer.from(await renderIssuePdf(doc as unknown as PrintDocument, { kind: "range", from: pageIndex(doc, id), to: pageIndex(doc, id) })).toString("latin1");

beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

describe("the cover, Legend, Drawing List and Patching Schedule detach", () => {
  it("marks the front pages with a recipe and key, and keeps them through save and open", () => {
    expect(["A1", "A2", "A3"].map((id) => sheet(school, id).generated?.key)).toEqual(["cover", "legend", "drawingList"]);
    const reopened = parsePlot(serializePlot(school));
    expect(sheet(reopened, "A3").generated).toMatchObject({ recipe: "drawingList", key: "drawingList" });
    // An old job without the mark gets it on open, with Plot's title as Plot's.
    const old = JSON.parse(serializePlot(school));
    for (const section of old.sections) for (const one of section.sheets) if (one.id.startsWith("A")) delete one.generated;
    const marked = parsePlot(JSON.stringify(old));
    expect(sheet(marked, "A2").generated).toMatchObject({ recipe: "legend", key: "legend", title: sheet(school, "A2").titleBlock.drawingTitle });
  });

  for (const id of ["A1", "A2", "A3", "D1"]) {
    it(`detaches ${id} into Shapes grouped per item, with every word the page prints`, () => {
      expect(canDetach(sheet(school, id))).toBe(true);
      const printed = pageMarks(school, sheet(school, id)).flatMap((mark) => (mark.k === "text" ? [mark.text] : []));
      const detached = act(school, { type: "detachPage", sheetId: id });
      const plain = sheet(detached, id);
      expect(plain.generated).toBeUndefined();
      expect(plain.kind).toBe("plan");
      expect(plain.detachedFrom?.recipe).toBe(sheet(school, id).generated!.recipe);
      expect(words(plain.shapes).sort()).toEqual(printed.sort());
      // Save and open keep every word's size, the cover's big title too.
      const sizes = (shapes: readonly Shape[]) => shapes.map((shape) => (shape.geom.kind === "text" ? shape.geom.sizePt : 0));
      expect(sizes(sheet(parsePlot(serializePlot(detached)), id).shapes)).toEqual(sizes(plain.shapes));
      expect(detached.groups.filter((group) => group.sheetId === id).length).toBeGreaterThan(id === "A1" ? 0 : 3);
      // Plot does not draw that page again beside it.
      expect(allSheets(detached).length).toBe(allSheets(school).length);
      const again = act(detached, { type: "createFrontSheets" });
      expect(allSheets(again).length).toBe(allSheets(school).length);
    });
  }

  it("groups a Patching Schedule row as one item: its cells and words", () => {
    const marks = pageMarks(school, sheet(school, "D1"));
    const tag = marks.find((mark) => mark.k === "text" && mark.text === "C-1-05")!;
    const row = marks.filter((mark) => mark.item === tag.item);
    expect(row.filter((mark) => mark.k === "rect").length).toBeGreaterThan(5);
    expect(row.filter((mark) => mark.k === "text").map((mark) => (mark.k === "text" ? mark.text : ""))).toEqual(["C-1-05", "Verkada CD53", "Corridor", "SW-1-01", "9", "N3", "B01"]); // a blank Description prints the Block (UI audit 15)
  });

  it("groups the cover's logo as one item", () => {
    const marks = pageMarks(school, sheet(school, "A1"));
    const logo = marks.filter((mark) => mark.item.startsWith("item:mc"));
    expect(logo.length).toBeGreaterThan(10);
    expect(new Set(logo.map((mark) => mark.item)).size).toBe(1);
  });

  it("locks the Drawing List, marks it out of date when a row is added, and compares", () => {
    const locked = act(school, { type: "lockPages", sheetIds: ["A3"] });
    expect(pageOutOfDate(locked, sheet(locked, "A3"))).toBe(false);
    const changed = act(locked, { type: "editFront", edit: { field: "attachment", index: 0, attachment: { title: "Fire Alarm Narrative" } } });
    expect(pageOutOfDate(changed, sheet(changed, "A3"))).toBe(true);
    expect(markDiff(changed, sheet(changed, "A3")).added.some((mark) => mark.k === "text" && mark.text === "Fire Alarm Narrative")).toBe(true);
    // The locked page still prints as it was.
    expect(pageMarks(changed, sheet(changed, "A3")).some((mark) => mark.k === "text" && mark.text === "Fire Alarm Narrative")).toBe(false);
  });

  it("issues a detached Drawing List with the same words as Plot's page", async () => {
    const live = await pdfOf(school, "A3");
    const detached = await pdfOf(act(school, { type: "detachPage", sheetId: "A3" }), "A3");
    for (const word of ["Drawing List", "Revision Log", "Pending RFI Log"]) {
      expect(live).toContain(`(${word})`);
      expect(detached).toContain(`(${word})`);
    }
  });
});

describe("detached words, pictures and turned labels", () => {
  it("keeps a detail page's Calibri, and prints it in Carlito, not the app's face", async () => {
    const detached = act(school, { type: "detachPage", sheetId: "L1" });
    const texts = sheet(detached, "L1").shapes.flatMap((shape) => (shape.geom.kind === "text" ? [shape.geom] : []));
    expect(texts.filter((geom) => geom.family === "calibri").length).toBeGreaterThan(texts.length / 2);
    const pdf = await pdfOf(detached, "L1");
    expect(pdf).toMatch(/\/PF0 [\d.]+ Tf/);
  });

  it("prints an italic word in the italic face", () => {
    const page = new PdfPageBuilder();
    const geom = { kind: "text" as const, origin: { xIn: 1, yIn: 1 }, widthIn: 1, heightIn: 0.2, text: "Typical", sizePt: 8, face: "regular" as const, family: "calibri" as const, italic: true as const, background: "none" as const };
    paintLiftedText(page, { id: "t", layerId: LAYER_SHAPES, stroke: { weightIn: 0.01, dash: [], color: "#000000" }, geom }, geom, 1, 1);
    const built = page.build();
    expect([...(built.paperFonts ?? [])]).toEqual(["carlito-italic"]);
    expect(built.operators).toContain("(Typical) Tj");
  });

  it("keeps a picture on a detail page as a picture Shape that prints", async () => {
    const typical = typicalsOnDetailSheet(school as never, sheet(school, "O2"))[0]!;
    const jpeg = readFileSync("scripts/typicals/se011-n1.jpg");
    const picture = { kind: "image" as const, mimeType: "image/jpeg" as const, bytesBase64: encodeUnderlayBytes(jpeg), widthPx: 400, heightPx: 300, source: "test" };
    const withPicture = act(school, { type: "editTypical", typicalId: typical.id, patch: { drawing: picture } } as PlotAction);
    const page = allSheets(withPicture).find((one) => one.generated?.recipe === "detail" && pageMarks(withPicture, one).some((mark) => mark.k === "image"))!;
    expect(page).toBeDefined();
    const detached = act(withPicture, { type: "detachPage", sheetId: page.id });
    const images = sheet(detached, page.id).shapes.filter((shape) => shape.geom.kind === "image");
    expect(images).toHaveLength(1);
    // It survives save and open, and prints.
    const reopened = parsePlot(serializePlot(detached));
    expect(sheet(reopened, page.id).shapes.filter((shape) => shape.geom.kind === "image")).toHaveLength(1);
    expect(await pdfOf(detached, page.id)).toMatch(/\/Im\d+ Do/);
  });

  it("picks a turned label along its turned box, not its unturned one", () => {
    const geom = { kind: "text" as const, origin: { xIn: 2, yIn: 2 }, widthIn: 1, heightIn: 0.15, text: "18/2 SHLD", sizePt: 6, face: "regular" as const, rotDeg: -90, background: "none" as const };
    const label: Shape = { id: "l", layerId: LAYER_SHAPES, stroke: { weightIn: 0.007, dash: [], color: "#000000" }, geom };
    // Turned up the page: the words run from about (2.05, 2.1) up to (2.05, 1.1).
    expect(distanceToShape({ xIn: 2.05, yIn: 1.4 }, label)).toBe(0);
    expect(geomContainsPoint(geom, { xIn: 2.05, yIn: 1.4 })).toBe(true);
    // Where the unturned box would be, there is nothing.
    expect(distanceToShape({ xIn: 2.8, yIn: 2.08 }, label)).toBeGreaterThan(0.3);
    expect(geomContainsPoint(geom, { xIn: 2.8, yIn: 2.08 })).toBe(false);
  });
});

describe("the Drawing List counts Sheets and attached documents apart", () => {
  it("does not count Attached rows as Sheets when the list runs out of room", () => {
    // The 200 edits laid out together, as walk import does: one by one they took 4 s, past 5 s on GitHub (PR 912).
    // The job comes out the same as 200 edits each worked in full (checked on the sample school: only the save time differs).
    const doc = applyActionsInOneSync(school, Array.from({ length: 200 }, (_, n): PlotAction => ({ type: "editFront", edit: { field: "attachment", index: n, attachment: { title: `Cut sheet ${n + 1}` } } })));
    const over = listOverflow(doc as never);
    expect(over.attached).toBeGreaterThan(0);
    expect(over.sheets).toBe(0);
    expect(over.words).toMatch(/^\d+ attached documents?$/);
  });
});
