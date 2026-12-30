import { describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { pagePicture } from "../src/document/print.ts";
import { allSheets } from "../src/document/sheet.ts";
import { BOARD_MIN_ZOOM, camToFitAll, layoutPages, screenRect } from "../src/shell/whole-set-layout.ts";
import { ART } from "../src/document/typical-gen/art-bundle.ts";
import { artFromPieces, artPieces } from "../src/document/typical-gen/art.ts";
import { PlanNumbers, jobPatch, sameDrawings, withPatch, withPlans, withoutPlans } from "../src/sheet/set-picture-job.ts";
import { SHARP_WIDTHS, baseWidth, sharpWidthFor } from "../src/sheet/set-pictures.ts";
import { PDFDocument } from "pdf-lib";
import { schoolJob } from "./riser-helpers.ts";

/** The whole set shows a picture of each Sheet, drawn off to the side (docs/ui/whole-set/DESIGN.md, "Pictures"). */

/** The job with a plan file on its first floor plan. */
function withPlan(doc: PlotDocument, bytesBase64: string): PlotDocument {
  let done = false;
  return {
    ...doc,
    sections: doc.sections.map((section) => ({
      ...section,
      sheets: section.sheets.map((sheet) => {
        if (done || section.letter !== "B") return sheet;
        done = true;
        return { ...sheet, viewport: { ...sheet.viewport, underlay: { source: { bytesBase64, fileName: "plan.pdf" } } } };
      }),
    })),
  } as unknown as PlotDocument;
}

describe("the job a picture worker gets", () => {
  it("leaves the plan files out and puts them back the same", () => {
    const doc = withPlan(schoolJob(1, { cameras: 3, doors: 1 }), "JVBERi0xLjcK");
    const slim = withoutPlans(doc, new PlanNumbers());
    expect(JSON.stringify(slim.document)).not.toContain("JVBERi0xLjcK");
    expect([...slim.plans.values()]).toEqual(["JVBERi0xLjcK"]);
    expect(withPlans(slim.document, slim.plans)).toEqual(doc);
  });

  it("sends only the fields an edit changed", () => {
    const doc = schoolJob(1, { cameras: 3, doors: 1 });
    const next = { ...doc, devices: doc.devices.slice(1) } as PlotDocument;
    const a = { ...doc, plansOut: true } as never;
    const b = { ...next, plansOut: true } as never;
    const patch = jobPatch(a, b);
    expect(Object.keys(patch.set)).toEqual(["devices"]);
    expect(withPatch(a, patch)).toEqual(b);
  });

  it("drops a field the job no longer has", () => {
    const a = { one: 1, two: 2 } as never;
    const b = { one: 1 } as never;
    expect(withPatch(a, jobPatch(a, b))).toEqual({ one: 1 });
  });

  it("knows a pick changes no drawing, and an edit does", () => {
    const doc = schoolJob(1, { cameras: 3, doors: 1 });
    expect(sameDrawings(doc, { ...doc, selection: { kind: "none" } } as never)).toBe(true);
    expect(sameDrawings(doc, { ...doc, devices: [...doc.devices] })).toBe(false);
  });
});

describe("how wide a picture is", () => {
  it("is smaller in a very big set", () => {
    expect([20, 121, 241].map(baseWidth)).toEqual([512, 384, 256]);
  });

  it("is the first width that is wide enough for the screen", () => {
    expect(sharpWidthFor(300, 512)).toBe(512);
    expect(sharpWidthFor(700, 512)).toBe(1024);
    expect(sharpWidthFor(1500, 512)).toBe(1728);
    expect(sharpWidthFor(20_000, 512)).toBe(SHARP_WIDTHS.at(-1));
  });
});

describe("a Page's picture", () => {
  it("is the whole drawing canvas, as the desk shows it, not the printed 11x17", async () => {
    const doc = schoolJob(1, { cameras: 3, doors: 1 });
    const sheet = allSheets(doc)[0]!;
    const pdf = await PDFDocument.load(await (await pagePicture(doc, sheet.id)).write());
    const { width, height } = pdf.getPage(0).getSize();
    expect(width / height).toBeCloseTo(sheet.template.paper.widthIn / sheet.template.paper.heightIn, 4);
  });

  it("keeps its mark until what that Page draws changes", async () => {
    const doc = schoolJob(1, { cameras: 3, doors: 1 });
    const [, second] = allSheets(doc);
    const retitled = {
      ...doc,
      sections: doc.sections.map((section) => ({
        ...section,
        sheets: section.sheets.map((sheet) => (sheet.id === second!.id ? { ...sheet, titleBlock: { ...sheet.titleBlock, drawingTitle: "Another title" } } : sheet)),
      })),
    } as PlotDocument;
    const markOf = async (job: PlotDocument, id: string) => (await pagePicture(job, id)).mark;
    expect(await markOf(doc, second!.id)).toBe(await markOf(doc, second!.id));
    expect(await markOf(retitled, second!.id)).not.toBe(await markOf(doc, second!.id));
  });
});

describe("a set of 100 Sheets", () => {
  it("fits the window whole", () => {
    const pages = Array.from({ length: 100 }, (_, i) => ({ sheetId: `S${i}`, section: "ABCDEFGHIJ"[Math.floor(i / 10)]!, widthIn: 36, heightIn: 24 }));
    const view = { width: 1132, height: 900 };
    const rects = layoutPages(pages, "grid");
    const cam = camToFitAll(rects, view);
    expect(cam.zoom).toBeGreaterThanOrEqual(BOARD_MIN_ZOOM);
    for (const rect of rects) {
      const s = screenRect(rect, cam);
      expect(s.left).toBeGreaterThanOrEqual(0);
      expect(s.left + s.width).toBeLessThanOrEqual(view.width);
      expect(s.top + s.height).toBeLessThanOrEqual(view.height);
    }
  });
});

describe("the drawing art a picture worker gets", () => {
  it("comes in small pieces, and is the same art once put together", () => {
    const pieces = artPieces(ART);
    expect(Math.max(...pieces.map((piece) => piece.entries.length))).toBeLessThanOrEqual(8);
    const again = artFromPieces(pieces);
    expect(Object.keys(again.symbols)).toEqual(Object.keys(ART.symbols));
    expect(again.stencils.length).toBe(ART.stencils.length);
    expect(again.stencils.every((stencil, at) => stencil === ART.stencils[at])).toBe(true);
    expect(again.scenes).toEqual(ART.scenes);
    expect(again.boards).toEqual(ART.boards);
  });
});
