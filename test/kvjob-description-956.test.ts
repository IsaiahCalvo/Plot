// A Description written or edited in Plot goes out to Survey as the item's notes (tester report Plot #956, KAL-958).
import { describe, expect, it } from "vitest";
import { itemText } from "../src/document/kvjob.ts";

describe("itemText (#956)", () => {
  const evidence = { notes: "D-CAM1 note: walk note.", checklistSummary: "Mount: wall" };
  const composed = "D-CAM1 note: walk note.\n\nChecklist: Mount: wall";

  it("sends the field evidence as it came while the Description is untouched", () => {
    expect(itemText({ description: composed, fieldEvidence: evidence })).toEqual(evidence);
  });

  it("sends an edited Description as the item's notes, without the checklist line", () => {
    const out = itemText({ description: "D-CAM1 note: walk note. Plot edit 1214D.\n\nChecklist: Mount: wall", fieldEvidence: evidence });
    expect(out.notes).toBe("D-CAM1 note: walk note. Plot edit 1214D.");
    expect(out.checklistSummary).toBe("Mount: wall");
    expect(out.description).toBeUndefined();
  });

  it("a Device with no field evidence sends its Description as notes, which Survey shows (pass 1217B)", () => {
    expect(itemText({ description: " Pole mount ", fieldEvidence: undefined })).toEqual({ notes: "Pole mount" });
    expect(itemText({ description: "", fieldEvidence: undefined })).toEqual({});
  });

  it("leaves out the checklist line wherever the Description puts it", () => {
    const out = itemText({ description: "Checklist: Mount: wall\n\nPlot edit after the list.", fieldEvidence: { checklistSummary: "Mount: wall" } });
    expect(out).toEqual({ checklistSummary: "Mount: wall", notes: "Plot edit after the list." });
  });

  it("an edit that empties the Description sends no notes", () => {
    expect(itemText({ description: "", fieldEvidence: evidence })).toEqual({ checklistSummary: "Mount: wall" });
  });

  it("an evidence description and notes both untouched go out as they came", () => {
    const both = { description: "Lobby cam", notes: "Walk note." };
    expect(itemText({ description: "Lobby cam\n\nWalk note.", fieldEvidence: both })).toEqual(both);
  });
});
