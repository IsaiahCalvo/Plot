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
});
