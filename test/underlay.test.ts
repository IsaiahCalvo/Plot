import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  classifyUnderlay,
  createProject,
  encodeUnderlayBytes,
  fitUnderlayInViewport,
  INTENDED_JOBS_ROOT,
  openPlot,
  savePlot,
  UNDERLAY_PDF_ANNOTATION_MODE,
  viewportBoxInches,
} from "../src/document/index.ts";
import { makePdfPage, makePng } from "./underlay-fixtures.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-underlay-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function projectWithSheet() {
  return applyAction({
    document: createProject({ name: "Adelphi Site" }),
    action: { type: "createSheet", section: "B" },
  });
}

describe("place and nudge an Underlay", () => {
  it("places a PNG, copies it into the PLT, and opens the same Underlay", () => {
    const png = makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 });
    const created = applyAction({
      document: projectWithSheet(),
      action: {
        type: "placeUnderlay",
        sheetId: "B1",
        fileName: "earth.png",
        mimeType: "image/png",
        bytesBase64: encodeUnderlayBytes(png),
        sourceWidth: 48,
        sourceHeight: 32,
      },
    });
    const sheet = created.sections[1]?.sheets[0];
    const underlay = sheet?.viewport.underlay;
    expect(underlay?.source.kind).toBe("image");
    expect(underlay?.source.fileName).toBe("earth.png");
    expect(underlay?.source.unit).toBe("px");
    expect(underlay?.source.page).toBe(1);
    expect(underlay?.source.bytesBase64).toBe(encodeUnderlayBytes(png));
    expect(underlay?.placement.widthIn).toBeGreaterThan(0);
    expect(underlay?.placement.heightIn).toBeGreaterThan(0);

    const filePath = savePlot({
      document: created,
      path: path.join(tempDir(), "Adelphi Site.plt"),
    });
    const reloaded = openPlot({ path: filePath });
    expect(reloaded.sections[1]?.sheets[0]?.viewport.underlay).toEqual(underlay);
    expect(reloaded.sections[1]?.sheets[0]?.titleBlock).toEqual(sheet?.titleBlock);
    expect(reloaded.sections[1]?.sheets[0]?.template.paper).toEqual({ name: "Arch D", widthIn: 36, heightIn: 24 });
  });

  it("places a PDF on the first page and keeps source units off the title block", () => {
    const pdf = makePdfPage({ text: "PLAN" });
    const created = applyAction({
      document: projectWithSheet(),
      action: {
        type: "placeUnderlay",
        sheetId: "B1",
        fileName: "architect.pdf",
        mimeType: "application/pdf",
        bytesBase64: encodeUnderlayBytes(pdf),
        sourceWidth: 300,
        sourceHeight: 200,
        page: 1,
      },
    });
    const sheet = created.sections[1]?.sheets[0];
    const underlay = sheet?.viewport.underlay;
    expect(underlay?.source.kind).toBe("pdf");
    expect(underlay?.source.unit).toBe("pdfUser");
    expect(underlay?.source.page).toBe(1);
    expect(underlay?.placement.widthIn).not.toBe(300);
    expect(underlay?.placement.heightIn).not.toBe(200);
    expect(JSON.stringify(sheet?.titleBlock)).not.toMatch(/pdfUser|MediaBox/);
    expect(sheet?.template.paper.widthIn).toBe(36);
    expect(underlay?.placement.widthIn).toBeLessThanOrEqual(viewportBoxInches(sheet!).w);
    expect(underlay?.placement.heightIn).toBeLessThanOrEqual(viewportBoxInches(sheet!).h);
  });

  it("nudges only the Underlay; paper and title block stay put", () => {
    const png = makePng({ width: 16, height: 16, r: 200, g: 40, b: 40 });
    const placed = applyAction({
      document: projectWithSheet(),
      action: {
        type: "placeUnderlay",
        sheetId: "B1",
        fileName: "mark.png",
        mimeType: "image/png",
        bytesBase64: encodeUnderlayBytes(png),
        sourceWidth: 16,
        sourceHeight: 16,
      },
    });
    const before = placed.sections[1]?.sheets[0];
    const nudged = applyAction({
      document: placed,
      action: { type: "nudgeUnderlay", sheetId: "B1", xIn: 1.25, yIn: -0.5 },
    });
    const after = nudged.sections[1]?.sheets[0];
    expect(after?.viewport.underlay?.placement.xIn).toBe(1.25);
    expect(after?.viewport.underlay?.placement.yIn).toBe(-0.5);
    expect(after?.viewport.underlay?.placement.widthIn).toBe(before?.viewport.underlay?.placement.widthIn);
    expect(after?.titleBlock).toEqual(before?.titleBlock);
    expect(after?.template).toEqual(before?.template);
    expect(after?.viewport.drawingScale).toBeNull();

    const filePath = savePlot({
      document: nudged,
      path: path.join(tempDir(), "Adelphi Site.plt"),
    });
    const reloaded = openPlot({ path: filePath });
    expect(reloaded.sections[1]?.sheets[0]?.viewport.underlay?.placement).toEqual({
      xIn: 1.25,
      yIn: -0.5,
      widthIn: after?.viewport.underlay?.placement.widthIn,
      heightIn: after?.viewport.underlay?.placement.heightIn,
    });
  });

  it("replaces an existing Underlay and resets placement", () => {
    let document = projectWithSheet();
    document = applyAction({
      document,
      action: {
        type: "placeUnderlay",
        sheetId: "B1",
        fileName: "old.png",
        mimeType: "image/png",
        bytesBase64: encodeUnderlayBytes(makePng({ width: 10, height: 10, r: 1, g: 2, b: 3 })),
        sourceWidth: 10,
        sourceHeight: 10,
      },
    });
    document = applyAction({
      document,
      action: { type: "nudgeUnderlay", sheetId: "B1", xIn: 4, yIn: 4 },
    });
    const nextPng = makePng({ width: 20, height: 8, r: 10, g: 200, b: 10 });
    document = applyAction({
      document,
      action: {
        type: "placeUnderlay",
        sheetId: "B1",
        fileName: "new.png",
        mimeType: "image/png",
        bytesBase64: encodeUnderlayBytes(nextPng),
        sourceWidth: 20,
        sourceHeight: 8,
      },
    });
    const underlay = document.sections[1]?.sheets[0]?.viewport.underlay;
    expect(underlay?.source.fileName).toBe("new.png");
    expect(underlay?.placement.xIn).not.toBe(4);
    expect(underlay?.source.bytesBase64).toBe(encodeUnderlayBytes(nextPng));
  });

  it("rejects empty files, junk, and a nudge with no Underlay", () => {
    const document = projectWithSheet();
    expect(() => classifyUnderlay({ fileName: "notes.txt", mimeType: "text/plain" })).toThrow(/still image/);
    expect(() =>
      applyAction({
        document,
        action: {
          type: "placeUnderlay",
          sheetId: "B1",
          fileName: "empty.png",
          mimeType: "image/png",
          bytesBase64: "",
          sourceWidth: 10,
          sourceHeight: 10,
        },
      }),
    ).toThrow(/empty/);
    expect(() =>
      applyAction({
        document,
        action: { type: "nudgeUnderlay", sheetId: "B1", xIn: 1, yIn: 1 },
      }),
    ).toThrow(/no floor plan/);
  });

  it("fits source aspect into the Viewport without using source units as paper inches", () => {
    const viewport = { w: 32.32, h: 23.44 };
    const wide = fitUnderlayInViewport({ viewport, sourceWidth: 4000, sourceHeight: 1000 });
    expect(wide.widthIn).toBeCloseTo(32.32);
    expect(wide.heightIn).toBeCloseTo(8.08);
    expect(wide.xIn).toBeCloseTo(0);
    expect(wide.yIn).toBeGreaterThan(0);
    const tall = fitUnderlayInViewport({ viewport, sourceWidth: 100, sourceHeight: 400 });
    expect(tall.heightIn).toBeCloseTo(23.44);
    expect(tall.widthIn).toBeLessThan(viewport.w);
  });
});

describe("pdf.js stays off images and off PDF annotations", () => {
  it("disables pdf.js annotationMode", () => {
    expect(UNDERLAY_PDF_ANNOTATION_MODE).toBe(0);
  });

  it("builds an annotated multi-page fixture in temp, not from a job folder", () => {
    const annotated = makePdfPage({ text: "PLAN", annotate: true, extraPage: true });
    expect(new TextDecoder().decode(annotated)).toContain("SECRET MARK");
    expect(new TextDecoder().decode(annotated)).toContain("PAGE TWO");
    const folder = tempDir();
    expect(folder.startsWith(INTENDED_JOBS_ROOT)).toBe(false);
  });
});
