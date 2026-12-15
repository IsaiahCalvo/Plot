// A Description edited in Plot goes out to Survey (tester report Plot #956).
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

  it("a Device with no field evidence sends its Description", () => {
    expect(itemText({ description: " Pole mount ", fieldEvidence: undefined })).toEqual({ description: "Pole mount" });
    expect(itemText({ description: "", fieldEvidence: undefined })).toEqual({});
  });

  it("an evidence description and notes both untouched go out as they came", () => {
    const both = { description: "Lobby cam", notes: "Walk note." };
    expect(itemText({ description: "Lobby cam\n\nWalk note.", fieldEvidence: both })).toEqual(both);
  });
});
