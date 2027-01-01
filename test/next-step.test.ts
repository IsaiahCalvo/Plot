import { describe, expect, it } from "vitest";
import { nextStep } from "../src/document/next-step.ts";
import { DEFAULT_TEXT_SIZE_PT, firstTextSizePt, NOTES_PAGE_TEXT_SIZE_PT } from "../src/document/text-size.ts";
import type { Sheet } from "../src/document/sheet.ts";

function plan(id: string, underlay: boolean, scale: string | null): Sheet {
  return { id, kind: "plan", viewport: { underlay: underlay ? {} : null, drawingScale: scale } } as unknown as Sheet;
}

describe("the next step of a new job", () => {
  it("walks plan, scale, Devices, closet, Issue in order", () => {
    expect(nextStep({ sheets: [plan("B1", false, null)], deviceCount: 0, closetCount: 0 })).toMatchObject({ kind: "plan", sheetId: "B1" });
    expect(nextStep({ sheets: [plan("B1", true, null)], deviceCount: 0, closetCount: 0 })).toMatchObject({ kind: "scale", sheetId: "B1" });
    expect(nextStep({ sheets: [plan("B1", true, '1/8" = 1\'-0"')], deviceCount: 0, closetCount: 0 })?.kind).toBe("devices");
    expect(nextStep({ sheets: [plan("B1", true, '1/8" = 1\'-0"')], deviceCount: 3, closetCount: 0 })?.kind).toBe("closet");
    expect(nextStep({ sheets: [plan("B1", true, '1/8" = 1\'-0"')], deviceCount: 3, closetCount: 1 })?.kind).toBe("issue");
  });

  it("names the open Sheet's scale first when several plans have none (Plot #541)", () => {
    const sheets = [plan("B3", true, null), plan("B4", true, null)];
    expect(nextStep({ sheets, deviceCount: 0, closetCount: 0, openSheetId: "B4" })).toMatchObject({ kind: "scale", sheetId: "B4" });
    expect(nextStep({ sheets, deviceCount: 0, closetCount: 0 })).toMatchObject({ kind: "scale", sheetId: "B3" });
  });

  it("asks for Blocks on the plan that is open, not always on the first (KAL-1016)", () => {
    const sheets = [plan("B1", true, null), plan("B2", true, '3/32" = 1\'-0"')];
    expect(nextStep({ sheets, deviceCount: 0, closetCount: 0, openSheetId: "B2" })).toMatchObject({ kind: "devices", sheetId: "B2" });
  });

  it("asks for the scale of a second floor once its plan is placed, not for its plan", () => {
    const sheets = [plan("B1", true, '1/8" = 1\'-0"'), plan("B2", false, null)];
    expect(nextStep({ sheets, deviceCount: 0, closetCount: 0 })?.kind).toBe("devices");
    expect(nextStep({ sheets: [sheets[0]!, plan("B2", true, " ")], deviceCount: 5, closetCount: 1 })).toMatchObject({ kind: "scale", sheetId: "B2" });
    expect(nextStep({ sheets, deviceCount: 5, closetCount: 1, barePlanHere: "B2" })).toMatchObject({ kind: "plan", label: "Place this floor's plan", sheetId: "B2" });
    expect(nextStep({ sheets, deviceCount: 5, closetCount: 1, barePlanHere: "B1" })?.kind).toBe("issue");
  });

  it("says the set is out while nothing has changed, and names the next issue once something has", () => {
    const sheets = [plan("B1", true, '1/8" = 1\'-0"')];
    const base = { sheets, deviceCount: 3, closetCount: 1, hasAddress: true };
    expect(nextStep({ ...base, lastIssue: { number: "0", changed: false } })).toMatchObject({ kind: "issue", word: "Issued", label: "Revision 0 is out" });
    expect(nextStep({ ...base, lastIssue: { number: "0", changed: true } })).toMatchObject({ kind: "issue", label: "Issue the changes" });
    expect(nextStep({ ...base, lastIssue: { number: "0", changed: true } })?.word).toBeUndefined();
    // An older job file kept no record to tell by.
    expect(nextStep({ ...base, lastIssue: { number: "2" } })?.label).toBe("Issue the set");
    expect(nextStep({ ...base, closetCount: 0, lastIssue: { number: "0", changed: false } })?.kind).toBe("closet");
  });

  it("asks for the site address before Issue when none is typed", () => {
    const sheets = [plan("B1", true, '1/8" = 1\'-0"')];
    expect(nextStep({ sheets, deviceCount: 3, closetCount: 1, hasAddress: false })?.kind).toBe("address");
    expect(nextStep({ sheets, deviceCount: 3, closetCount: 1, hasAddress: true })?.kind).toBe("issue");
    expect(nextStep({ sheets, deviceCount: 3, closetCount: 0, hasAddress: false })?.kind).toBe("closet");
  });

  it("says nothing on a job with no floor plan Sheet", () => {
    expect(nextStep({ sheets: [], deviceCount: 0, closetCount: 0 })).toBeNull();
  });

  it("asks for a panel when doors have no port, before the address and Issue", () => {
    const sheets = [plan("B1", true, '1/8" = 1\'-0"')];
    const step = nextStep({ sheets, deviceCount: 9, closetCount: 1, hasAddress: false, doorsWithNoPort: 2, fullPanel: "ACP-1-01" });
    expect(step).toMatchObject({ kind: "panel", label: "Add a panel for 2 doors" });
    expect(step?.why).toContain("ACP-1-01 is full");
    expect(nextStep({ sheets, deviceCount: 9, closetCount: 1, doorsWithNoPort: 1 })?.label).toBe("Add a panel for 1 door");
    expect(nextStep({ sheets, deviceCount: 9, closetCount: 1, doorsWithNoPort: 0 })?.kind).toBe("issue");
  });

  it("starts text on a blank Sheet at a notes-page size, and beside a plan at the plan note", () => {
    expect(firstTextSizePt({ id: "E1", viewport: { underlay: null } } as never)).toBe(NOTES_PAGE_TEXT_SIZE_PT);
    expect(firstTextSizePt({ id: "B2", viewport: { underlay: null } } as never)).toBe(DEFAULT_TEXT_SIZE_PT);
    expect(firstTextSizePt({ id: "E1", viewport: { underlay: {} } } as never)).toBe(DEFAULT_TEXT_SIZE_PT);
    expect(firstTextSizePt(null)).toBe(DEFAULT_TEXT_SIZE_PT);
  });
});

describe("the Next card leads through the closet's tag and its cables", () => {
  const sheets = [plan("B1", true, '1/8" = 1\'-0"')];
  const done = { sheets, deviceCount: 6, closetCount: 1, hasAddress: false };

  it("asks for the closet on the plan, then the cables, then the address", () => {
    expect(nextStep({ ...done, closetOffPlan: "MDF", cablesToLand: 6, landOn: "SW-MDF" })).toMatchObject({ kind: "spot", label: "Show MDF on the plan" });
    expect(nextStep({ ...done, cablesToLand: 6, landOn: "SW-MDF" })).toMatchObject({ kind: "land", label: "Land 6 cables on SW-MDF" });
    expect(nextStep({ ...done, cablesToLand: 1 })).toMatchObject({ kind: "land", label: "Land 1 cable" });
    expect(nextStep({ ...done, cablesToLand: 0 })?.kind).toBe("address");
  });

  it("asks for the closet's tag on a plan whose cables have nothing to measure to", () => {
    const closetOffSheet = { closet: "MDF", sheetId: "B3", number: "B03" };
    expect(nextStep({ ...done, closetOffSheet, cablesToLand: 4 })).toMatchObject({ kind: "spot", label: "Show MDF on B03", sheetId: "B3" });
    expect(nextStep({ ...done, closetOffPlan: "MDF", closetOffSheet })?.label).toBe("Show MDF on the plan");
  });
});

describe("the Next card leads a door job to its Typical and its panel", () => {
  const sheets = [plan("B1", true, '1/8" = 1\'-0"')];
  const done = { sheets, deviceCount: 10, closetCount: 1, hasAddress: false };

  it("asks for a Typical before the closet, naming the Devices", () => {
    const noTypical = { sheetId: "B1", deviceIds: ["a", "b", "c"], kindWord: "door" };
    expect(nextStep({ ...done, closetCount: 0, noTypical })).toMatchObject({ kind: "typical", label: "Pick a Typical for 3 doors", sheetId: "B1" });
    expect(nextStep({ ...done, noTypical: { ...noTypical, deviceIds: ["a"] } })?.label).toBe("Pick a Typical for the door");
    // One door is "it", not "them" (first-use walk on the test site, 2026-11-10).
    expect(nextStep({ ...done, noTypical: { ...noTypical, deviceIds: ["a"] } })?.why).toContain("gives it its parts");
    expect(nextStep({ ...done, noTypical })?.why).toContain("gives them their parts");
    expect(nextStep({ ...done, noTypical: { ...noTypical, deviceIds: [] } })?.kind).toBe("address");
  });

  it("asks for an access panel once the cables are landed", () => {
    expect(nextStep({ ...done, cablesToLand: 2, doorsWithNoPanel: 10 })?.kind).toBe("land");
    expect(nextStep({ ...done, doorsWithNoPanel: 10 })).toMatchObject({ kind: "panel", label: "Add an access panel for 10 doors" });
    expect(nextStep({ ...done, doorsWithNoPanel: 1 })?.label).toBe("Add an access panel for 1 door");
    expect(nextStep({ ...done, doorsWithNoPanel: 0 })?.kind).toBe("address");
  });

  it("offers to place the panels itself once the job has closets (KAL-1008)", () => {
    const place = (doors: number, closets: string[], full: string[] = []) => nextStep({ ...done, doorsWithNoPanel: doors, panelsToPlace: { doors, closets, full } });
    expect(place(12, ["MDF", "IDF 1"])).toEqual({ kind: "panel", label: "Place panels for 12 doors", why: "Plot puts one each in MDF and IDF 1, by each closet's tag. Each door lands in its own closet." });
    expect(place(1, ["MDF"])).toEqual({ kind: "panel", label: "Place a panel for 1 door", why: "Plot puts one in MDF, by the closet's tag. The doors land on its ports." });
    expect(place(8, ["MDF"], ["ACP-1-01"])).toEqual({ kind: "panel", label: "Add a panel for 8 doors", why: "ACP-1-01 is full. Plot adds one in MDF." });
    // Before the cables: each new panel brings one, so one landing covers them all.
    expect(nextStep({ ...done, cablesToLand: 2, panelsToPlace: { doors: 3, closets: ["IDF 1"], full: [] } })?.kind).toBe("panel");
    expect(place(40, ["A", "B", "C", "D"])?.why).toContain("one in each of 4 closets");
  });
});

describe("the Next card leads a paging job to its zones and its amplifier", () => {
  const sheets = [plan("B1", true, '1/8" = 1\'-0"')];
  const done = { sheets, deviceCount: 3, closetCount: 1, hasAddress: false };

  it("asks for a Zone, then an amplifier, before the address", () => {
    const speakersWithNoZone = { sheetId: "B1", deviceIds: ["a", "b", "c"] };
    expect(nextStep({ ...done, speakersWithNoZone, speakersWithNoAmp: 3 })).toMatchObject({ kind: "zone", label: "Give 3 speakers a Zone", sheetId: "B1" });
    expect(nextStep({ ...done, speakersWithNoZone: { sheetId: "B1", deviceIds: ["a"] } })?.label).toBe("Give the speaker a Zone");
    expect(nextStep({ ...done, speakersWithNoAmp: 3 })).toMatchObject({ kind: "amp", label: "Add an amplifier for 3 speakers" });
    expect(nextStep({ ...done, speakersWithNoAmp: 1 })?.label).toBe("Add an amplifier for 1 speaker");
    expect(nextStep({ ...done, speakersWithNoZone: { sheetId: "B1", deviceIds: [] }, speakersWithNoAmp: 0 })?.kind).toBe("address");
  });

  it("asks for a master clock when clocks have none", () => {
    expect(nextStep({ ...done, clocksWithNoMaster: 2 })).toMatchObject({ kind: "master", label: "Add a master clock for 2 clocks" });
    expect(nextStep({ ...done, clocksWithNoMaster: 1 })?.why).toContain("It takes its time");
    expect(nextStep({ ...done, speakersWithNoAmp: 1, clocksWithNoMaster: 2 })?.kind).toBe("amp");
  });

  it("asks for a LENS head end when strobes and buttons have none", () => {
    expect(nextStep({ ...done, lensWithNoHead: 4 })).toMatchObject({ kind: "lens", label: "Add a LENS head end for 4 Blocks" });
    expect(nextStep({ ...done, lensWithNoHead: 1 })?.label).toBe("Add a LENS head end for 1 Block");
  });

  it("comes after the cables and the access panel", () => {
    expect(nextStep({ ...done, cablesToLand: 2, speakersWithNoAmp: 3 })?.kind).toBe("land");
    expect(nextStep({ ...done, doorsWithNoPanel: 2, speakersWithNoAmp: 3 })?.kind).toBe("panel");
  });
});
