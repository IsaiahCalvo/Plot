import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { BUILTIN_A1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { libraryIdOf } from "../src/document/typicals-library.ts";
import { typicalEditorHtml } from "../src/sheet/typical-editor.ts";

function act(document: PlotDocument, action: PlotAction): PlotDocument {
  return applyAction({ document, action });
}

function job(): PlotDocument {
  const doc = createProject({ name: "Duplicate" });
  return act(doc, { type: "copyLibraryTypical", typical: BUILTIN_A1, cableTypes: builtinTypicalsLibrary().cableTypes, id: "a1" });
}

describe("Duplicate Typical", () => {
  it("copies parts, wiring and cable under the next free number in its family", () => {
    const doc = act(act(job(), { type: "editTypical", typicalId: "a1", patch: { pinned: true } }), { type: "duplicateTypical", typicalId: "a1", id: "a1-copy" });
    const source = doc.typicals.find((item) => item.id === "a1")!;
    const copy = doc.typicals.find((item) => item.id === "a1-copy")!;
    expect(`${copy.family}${copy.number}`).toBe(`A${source.number + 1}`);
    expect(copy.parts).toEqual(source.parts);
    expect(copy.wiring).toEqual(source.wiring);
    expect(copy.defaultCable).toEqual(source.defaultCable);
    expect(copy.pinned).toBe(false);
    // His own Typical: Save back to library adds it as a new one, and the source keeps its link.
    expect(copy.library).toBeUndefined();
    expect(libraryIdOf(copy)).toBe("a1-copy");
    expect(source.library).toBeDefined();
  });

  it("refuses a Typical that is not in the job", () => {
    expect(() => act(job(), { type: "duplicateTypical", typicalId: "nope" })).toThrow();
  });

  it("shows a Duplicate button on the open Typical", () => {
    const doc = job();
    const html = typicalEditorHtml(doc, doc.typicals[0]!, true);
    expect(html).toContain("data-ty-duplicate");
    expect(typicalEditorHtml(doc, doc.typicals[0]!, false)).toMatch(/data-ty-duplicate disabled/);
  });
});
