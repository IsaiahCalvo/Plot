import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { BUILTIN_A2 } from "../src/document/typicals-builtin-wiring.ts";
import { keyNumbers } from "../src/document/typical-gen/parts.ts";
import { GRI_4460A } from "../src/document/typical-gen/presets/verkada-alarm-parts.ts";
import { rowWords } from "../src/document/typical-actions.ts";

const NOW = new Date("2026-11-03T12:00:00Z");
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action, now: NOW });

describe("Use a library part", () => {
  it("moves the Typical's keyed row to the new part, so the key and Bill of Materials print it", () => {
    const lib = builtinTypicalsLibrary();
    let doc = act(createProject({ name: "Swap", now: NOW }), { type: "copyLibraryTypical", typical: BUILTIN_A2, cableTypes: lib.cableTypes, id: "a2" });
    const before = doc.typicals.find((t) => t.id === "a2")!;
    const contact = before.wiring!.parts.find((p) => p.kind === "doorContact")!;
    const key = keyNumbers(before.wiring!).get(contact.id)!;
    doc = act(doc, { type: "editTypicalWiring", typicalId: "a2", edit: { op: "replacePart", part: contact.id, with: GRI_4460A } });
    const after = doc.typicals.find((t) => t.id === "a2")!;
    const row = after.parts.find((p) => p.key === key)!;
    expect([row.maker, row.partNumber, row.description]).toEqual(["GRI", "4460A", "Door Position Contact, Surface Mount, Aluminum, Closed Loop"]);
    // The other rows stay as typed.
    expect(after.parts.filter((p) => p.key !== key)).toEqual(before.parts.filter((p) => p.key !== key));
  });

  it("keeps words with no maker and model whole, and drops a trailing (by others)", () => {
    expect(rowWords({ label: "x", keyText: "Door Position Contact, recessed, GRI 4460A" })).toEqual({ maker: "GRI", description: "Door Position Contact, recessed", partNumber: "4460A" });
    expect(rowWords({ label: "x", keyText: "Card Reader, Verkada AD34" })).toEqual({ maker: "Verkada", description: "Card Reader", partNumber: "AD34" });
    expect(rowWords({ label: "x", keyText: "Bogen, Speaker, Control 126WT" })).toEqual({ maker: "Bogen", description: "Speaker", partNumber: "Control 126WT" });
    // St John's gap 12: a part name first is the words, so the maker is Securitron, not "Magnetic Lock".
    expect(rowWords({ label: "x", keyText: "Magnetic Lock, 1200 lb, Securitron MG600DT" })).toEqual({ maker: "Securitron", description: "Magnetic Lock, 1200 lb", partNumber: "MG600DT" });
    expect(rowWords({ label: "Door Contact" })).toEqual({ maker: "", description: "Door Contact", partNumber: "" });
    expect(rowWords({ label: "x", keyText: "Electric Strike, fail-secure (by others)" })).toEqual({ maker: "", description: "Electric Strike, fail-secure", partNumber: "" });
  });
});
