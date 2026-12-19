import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../../src/document/model.ts";
import { builtinTypicalsLibrary } from "../../src/document/typicals-builtin.ts";
import { typicalCode } from "../../src/document/typicals.ts";
import { modelFindings } from "../../src/document/links/document.ts";

describe("every built-in Typical passes the model checker", () => {
  it("copies the whole EDC library into a job with no Missing or No terminal finding", () => {
    const lib = builtinTypicalsLibrary();
    let doc: PlotDocument = createProject({ name: "Library" });
    for (const typical of lib.typicals) doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical, cableTypes: lib.cableTypes, id: `t-${typicalCode(typical)}` } });
    expect(doc.typicals).toHaveLength(lib.typicals.length);
    expect(modelFindings(doc).map((item) => item.text)).toEqual([]);
  });
});
