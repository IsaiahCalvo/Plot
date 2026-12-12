import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { cloudDelta, cloudDeltaSvg, currentRevision } from "../src/document/cloud-delta.ts";
import { modernScaleLabel, scaleOfLabel } from "../src/document/scale.ts";
import { emptyRevisionRow, type RevisionRow } from "../src/document/sheet.ts";
import { titleFieldFit } from "../src/document/title-block-fit.ts";
import { renderDeleteDialogHtml } from "../src/sheet/stencil.ts";
import { revisionsFullWhy, revisionsSectionHtml } from "../src/shell/revisions-panel.ts";
import { panelAction } from "../src/shell/selection-panel.ts";

/** The four items docs/ui/build-v4/BUGHUNT-10.md left, one block each. */

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function apply(document: Doc, actions: readonly Action[]): Doc {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}
function floorDoc(): Doc {
  return apply(createProject({ name: "Left Ten" }), [{ type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 }]);
}
function rows(count: number): RevisionRow[] {
  return Array.from({ length: 5 }, (_, i) => (i < count ? { number: String(i), date: "10/04/26", description: `Rev ${i}`, by: "IC" } : emptyRevisionRow()));
}
function withRevisions(document: Doc, count: number): Doc {
  return apply(document, [{ type: "editTitleBlockField", sheetId: S, edit: { field: "revisions", value: rows(count) } }]);
}
const sheetOf = (document: Doc) => document.sections.flatMap((s) => s.sheets).find((sheet) => sheet.id === S)!;
const clouds = (document: Doc) => sheetOf(document).shapes.filter((shape) => shape.geom.kind === "cloud");
async function pdfText(document: Doc): Promise<string> {
  const text = Array.from(await renderIssuePdf(document), (b) => String.fromCharCode(b)).join("");
  return [...text.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
}

describe("1. a cloud carries its revision number in a delta", () => {
  it("takes the Sheet's current revision when drawn", () => {
    const doc = apply(withRevisions(floorDoc(), 3), [{ type: "drawCloud", sheetId: S, a: P(6, 7), b: P(9, 9) }]);
    expect(currentRevision(sheetOf(doc))).toBe("2");
    const [cloud] = clouds(doc);
    expect(cloud!.revision).toBe("2");
    expect(cloudDelta(cloud!)?.label).toBe("2");
    expect(cloudDeltaSvg(cloud!, 96)).toContain('data-cloud-delta="2"');
  });

  it("draws no delta on a set with no revision yet", () => {
    const doc = apply(floorDoc(), [{ type: "drawCloud", sheetId: S, a: P(6, 7), b: P(9, 9) }]);
    expect(clouds(doc)[0]!.revision).toBeUndefined();
    expect(cloudDeltaSvg(clouds(doc)[0]!, 96)).toBe("");
  });

  it("changes, clears and refuses a long number", () => {
    let doc = apply(withRevisions(floorDoc(), 1), [{ type: "drawCloud", sheetId: S, a: P(6, 7), b: P(9, 9) }]);
    const id = clouds(doc)[0]!.id;
    doc = apply(doc, [{ type: "setCloudRevision", sheetId: S, shapeId: id, revision: "3A" }]);
    expect(clouds(doc)[0]!.revision).toBe("3A");
    expect(() => apply(doc, [{ type: "setCloudRevision", sheetId: S, shapeId: id, revision: "12345" }])).toThrow("4 characters or fewer");
    doc = apply(doc, [{ type: "setCloudRevision", sheetId: S, shapeId: id, revision: " " }]);
    expect(clouds(doc)[0]!.revision).toBeUndefined();
  });

  it("keeps its number through save and open", () => {
    const doc = apply(withRevisions(floorDoc(), 2), [{ type: "drawCloud", sheetId: S, a: P(6, 7), b: P(9, 9) }]);
    expect(clouds(parsePlot(serializePlot(doc)))[0]!.revision).toBe("1");
  });

  it("prints the triangle and the number on the PDF", async () => {
    const plain = await pdfText(apply(floorDoc(), [{ type: "drawCloud", sheetId: S, a: P(6, 7), b: P(9, 9) }]));
    const doc = apply(withRevisions(floorDoc(), 3), [{ type: "drawCloud", sheetId: S, a: P(6, 7), b: P(9, 9) }]);
    const text = await pdfText(doc);
    expect(text).toMatch(/\(2\) Tj/);
    // The filled, outlined triangle ("b") is new; a cloud with no revision has none.
    const closedFills = (s: string) => (s.match(/ m [\d. -]+ l [\d. -]+ l b\b/g) ?? []).length;
    expect(closedFills(text)).toBeGreaterThan(closedFills(plain));
  });
});

describe("2. Add revision says why it stops at five", () => {
  it("stays hoverable with the reason in its tip and under it", () => {
    const stop = panelAction.provide(() => undefined);
    // Slice 14: the stop at five stays on a Sheet set by hand; a Sheet that reads the set's issues shows the newest five.
    const full = sheetOf(withRevisions(floorDoc(), 5));
    const html = revisionsSectionHtml({ ...full, titleBlock: { ...full.titleBlock, revisionsFrom: "hand" } });
    expect(revisionsSectionHtml(full)).not.toContain('aria-disabled="true"');
    expect(revisionsSectionHtml(full)).toContain("The title block shows the newest 5. The Drawing List keeps every revision.");
    const why = revisionsFullWhy();
    expect(why).toBe("The title block holds 5 revisions. Delete one to add another. When you issue the set and record it, Plot keeps the newest 5.");
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain(`title="${why}"`);
    expect(html).toContain("data-rev-full");
    stop();
  });

  it("is a plain button below five", () => {
    const html = revisionsSectionHtml(sheetOf(withRevisions(floorDoc(), 2)));
    expect(html).not.toContain('aria-disabled="true"');
    expect(html).not.toContain("data-rev-full");
  });
});

describe("3. dialog buttons run left to right in the page as on screen", () => {
  it("lays the actions out in markup order", () => {
    const css = readFileSync(path.join(ROOT, "src/styles/panels.css"), "utf8");
    const rule = css.slice(css.indexOf(".dialog-actions {"), css.indexOf("}", css.indexOf(".dialog-actions {")));
    expect(rule).toContain("flex-direction: row;");
    expect(rule).not.toContain("row-reverse");
  });

  it("puts Cancel first and the remembered choice last in Delete Device", () => {
    const html = renderDeleteDialogHtml({ name: "C-1-03", mode: "resequence" });
    const at = (word: string) => html.indexOf(`>${word}</button>`);
    expect(at("Cancel")).toBeLessThan(at("Leave a gap"));
    expect(at("Leave a gap")).toBeLessThan(at("Renumber"));
  });
});

describe("4. an old Drawing Scale label opens in the new words", () => {
  it("rewrites 26'-3/8\" as 26'-0 3/8\" and leaves the rest", () => {
    expect(modernScaleLabel(`1" = 26'-3/8"`)).toBe(`1" = 26'-0 3/8"`);
    expect(modernScaleLabel(`1" = 26'-6 3/8"`)).toBe(`1" = 26'-6 3/8"`);
    expect(modernScaleLabel(`1/8" = 1'-0"`)).toBe(`1/8" = 1'-0"`);
    expect(scaleOfLabel(modernScaleLabel(`1" = 26'-3/8"`))).not.toBeNull();
  });

  it("shrinks the long words into the Drawing Scale cell, as the other one-line fields do", () => {
    expect(titleFieldFit("drawingScale", `1" = 26'-0 3/8"`)).toEqual({ scale: 0.94, overflows: false });
    expect(titleFieldFit("drawingScale", `1/8" = 1'-0"`).scale).toBe(1);
  });

  it("rewrites a saved Sheet's label when the PLT opens", () => {
    const saved = JSON.parse(serializePlot(floorDoc()));
    const sheet = saved.sections.flatMap((s: { sheets: unknown[] }) => s.sheets).find((s: { id: string }) => s.id === S);
    sheet.viewport.drawingScale = `1" = 26'-3/8"`;
    const opened = parsePlot(JSON.stringify(saved));
    expect(sheetOf(opened).viewport.drawingScale).toBe(`1" = 26'-0 3/8"`);
  });
});
