import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { HIGHLIGHTER_STROKE } from "../src/document/shapes.ts";
import { filterMarkRows, markRows, renderMarkupsListHtml } from "../src/sheet/markups-panel.ts";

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
    // A text box goes by its own words, as in Survey (KAL-1001).
    // The list opens grouped by kind, Text boxes first, as Survey's does.
    expect(names).toEqual(["Owner's note", "Highlight 1", "Highlight 2", "Highlight 3"]);
  });

  it("shows each mark's own ink beside its name", () => {
    // KAL-1076, as Survey: the mark's own icon in its ink, then the name with who drew it under it.
    expect(html).toMatch(/<span class="ml-ink" style="--ink-of-mark:#ffff00" aria-hidden="true"><svg[\s\S]*?<\/svg><\/span>\s*<span class="ml-main"><span class="ml-type">Highlight 1<\/span>/);
  });

  it("lets the filter find a mark by its numbered name", () => {
    expect(filterMarkRows(markRows(doc), { text: "highlight 2" }).map((row) => row.name)).toEqual(["Highlight 2"]);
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

  // KAL-1001: Survey's row has two lines, so the name has the first to itself and the Layer moved under it.
  it("gives the name its own line, cut short with an ellipsis", () => {
    expect(css).toMatch(/\.ml-main \{\s*display: flex;\s*flex: 1;\s*flex-direction: column;\s*min-width: 0;/);
    expect(css).toMatch(/\.ml-type \{[^}]*text-overflow: ellipsis;/);
  });

  it("keeps the second line to one line too, so every row without a note is one height", () => {
    expect(css).toMatch(/\.ml-meta \{[^}]*text-overflow: ellipsis;/);
  });

  it("draws an ink the panel would hide in the panel's own grey, so white and navy ink still show", () => {
    expect(css).toMatch(/html:not\(\[data-theme="light"\]\) \.ml-ink\.hides-on-dark,\s*html\[data-theme="light"\] \.ml-ink\.hides-on-light \{\s*color: var\(--ink-muted\);/);
  });
});
