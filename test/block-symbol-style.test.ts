import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot } from "../src/document/model.ts";
import { symbolStyleOf } from "../src/document/plan-symbols.ts";
import { legendSymbolRows } from "../src/document/front-data.ts";

describe("one symbol in its own set", () => {
  it("prints one Block as a line symbol while the job stays in EDC colors, and survives a reopen", () => {
    // A new job starts in the Line set (2026-11-09); this one is about a job in EDC colors.
    const doc = applyAction({ document: createProject({ name: "Sets" }), action: { type: "setSymbolStyle", lineSymbols: false } });
    const blockId = doc.stencil.blocks[0]!.id;
    const other = doc.stencil.blocks[1]!.id;
    const lined = applyAction({ document: doc, action: { type: "setBlockSymbolStyle", blockId, style: "line" } });
    expect(symbolStyleOf(lined, blockId)).toBe("line");
    expect(symbolStyleOf(lined, other)).toBe("edc");
    const back = parsePlot(serializePlot(lined));
    expect(symbolStyleOf(back, blockId)).toBe("line");
    const shown = applyAction({ document: back, action: { type: "editFront", edit: { field: "legendRow", blockId, shown: true } } });
    expect(legendSymbolRows(shown).rows.find((row) => row.blockId === blockId)?.style).toBe("line");
    const reset = applyAction({ document: lined, action: { type: "setBlockSymbolStyle", blockId, style: "edc" } });
    expect(reset.symbolStyles).toBeUndefined();
  });
});
