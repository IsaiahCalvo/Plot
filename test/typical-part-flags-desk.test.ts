// The desk's Typical row editor shows the Each leaf and Part of the lock flags (KAL-625).
import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { BUILTIN_A1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalEditorHtml } from "../src/sheet/typical-editor.ts";
import { partsWith } from "../src/sheet/typicals-bind.ts";

function job(): PlotDocument {
  return applyAction({ document: createProject({ name: "Flags" }), action: { type: "copyLibraryTypical", typical: BUILTIN_A1, cableTypes: builtinTypicalsLibrary().cableTypes, id: "a1" } });
}

const box = (html: string, index: number, key: string): string | undefined =>
  html.match(new RegExp(`<input type="checkbox" data-ty-part="${index}" data-ty-key="part-${index}-${key}"[^>]*>`))?.[0];

describe("Each leaf and Part of the lock on a Typical row", () => {
  it("shows both boxes on each row with plain labels, ticked from the row", () => {
    let doc = job();
    const typical = doc.typicals[0]!;
    doc = applyAction({ document: doc, action: { type: "editTypical", typicalId: "a1", patch: { parts: partsWith(typical, 0, { perLeaf: true }) } } });
    const html = typicalEditorHtml(doc, doc.typicals[0]!, true);
    expect(html).toContain("<span>Each leaf</span>");
    expect(html).toContain("<span>Part of the lock</span>");
    expect(box(html, 0, "perLeaf")).toContain("checked");
    expect(box(html, 0, "partOfLock")).not.toContain("checked");
    expect(box(html, 1, "perLeaf")).not.toContain("checked");
    expect(box(typicalEditorHtml(doc, doc.typicals[0]!, false), 0, "perLeaf")).toContain("disabled");
  });

  it("turns a flag off without leaving it on the row", () => {
    const typical = job().typicals[0]!;
    const on = partsWith({ ...typical, parts: partsWith(typical, 0, { partOfLock: true }) }, 0, { partOfLock: undefined });
    expect(Object.keys(on[0]!)).not.toContain("partOfLock");
    expect(on.slice(1)).toEqual(typical.parts.slice(1));
  });
});
