import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { HIGHLIGHTER_STROKE } from "../src/document/shapes.ts";
import { renderMarkupsListHtml } from "../src/sheet/markups-panel.ts";

/** Issue 751: six rows of "Line · Annotations · Earlier" could not be told apart. */
function job(): PlotDocument {
  let doc = newProjectDocument({ name: "Maple" });
  const sheetId = allSheets(doc)[0]!.id;
  const pen = (x: number): PlotAction => ({ type: "drawPen", sheetId, points: [{ xIn: x, yIn: 6 }, { xIn: x + 2, yIn: 6 }], stroke: HIGHLIGHTER_STROKE });
  const actions: PlotAction[] = [pen(2), pen(5), pen(8), { type: "drawText", sheetId, origin: { xIn: 5, yIn: 5 }, widthIn: 4, heightIn: 1, text: "Owner's note" }];
  for (const action of actions) doc = applyAction({ document: doc, action });
  return doc;
}

describe("the Annotations list names each mark", () => {
  const doc = job();
  const html = renderMarkupsListHtml({ document: doc, sheet: allSheets(doc)[0]! });
  const names = [...html.matchAll(/<span class="ml-type">([^<]*)<\/span>/g)].map((m) => m[1]);

  it("numbers marks of the same kind in drawing order, and leaves a lone one bare", () => {
    expect(names).toEqual(["Highlight 1", "Highlight 2", "Highlight 3", "Text"]);
  });

  it("shows each mark's own ink beside its name", () => {
    expect(html).toContain('<i class="pp-pill ml-ink" style="background:#ffd400" aria-hidden="true"></i><span class="ml-type">Highlight 1</span>');
  });

  it("lets the filter find a mark by its numbered name", () => {
    expect(html).toContain('data-markup-hay="highlight 2 ');
  });

  it("no longer says Earlier on every mark that was already there", () => {
    expect(html).not.toContain(">Earlier<");
  });

  it("keeps no time slot when no mark has a time", () => {
    expect(html).toContain('<ol class="ml-list">');
  });
});

describe("the Annotations list lines up (tester, PR 879)", () => {
  const css = readFileSync(new URL("../src/styles/sheets-history.css", import.meta.url), "utf8");

  it("keeps one time slot width on every row once any row has a time", () => {
    expect(css).toMatch(/\.ml-list\.has-times \.ml-time \{\s*min-width: 6\.75ch;\s*text-align: right;/);
  });

  it("lets a long name give way after its detail, so the Layer column never moves", () => {
    expect(css).toMatch(/\.ml-type \{\s*flex: 0 0 auto;\s*min-width: 0;\s*max-width: calc\(100% - 107px\);/);
    expect(css).toMatch(/\.ml-list\.has-times \.ml-type \{\s*max-width: calc\(100% - 145px\);/);
    expect(css).toMatch(/\.ml-detail \{\s*flex: 1 1 auto;/);
  });

  it("keeps the Layer one width at the right of every row, and lets it cut short before a name does", () => {
    expect(css).toMatch(/\.ml-layer \{\s*flex: none;\s*width: 68px;\s*margin-left: auto;/);
    expect(css).toMatch(/\.ml-list\.has-times \.ml-layer \{\s*width: 52px;/);
    expect(css).toMatch(/\.ml-detail:empty \{\s*display: none;/);
  });

  it("rings a mark's ink pill in the edge grey, so white and navy ink still show", () => {
    expect(css).toMatch(/\.ml-ink \{\s*box-shadow: 0 0 0 1px var\(--edge\);/);
  });
});
