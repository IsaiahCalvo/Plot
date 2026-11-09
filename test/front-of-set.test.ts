import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { abbreviationsFor, cablesInSet, coverFacts, drawingList, legendSymbols, typicalIndex } from "../src/document/front-data.ts";
import { frontItems } from "../src/document/front-layout.ts";
import type { FrontItem } from "../src/document/front-layout-kit.ts";
import { addressLines as addressLinesForTest, coverItems as coverItemsForTest, coverLines, coverLines as coverLinesForTest } from "../src/document/front-layout-cover.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { sheetRevisionRows } from "../src/document/revisions.ts";
import { inspectIssuePdf } from "../src/document/pdf-write.ts";
import { allSheets, stampWord as stampOf, titleBlockScaleLabel, type Sheet } from "../src/document/sheet.ts";

const stampWord = (sheet: Sheet): string => stampOf(sheet.titleBlock);
import { BUILTIN_A1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const sheetsOf = (doc: PlotDocument, letter: string): readonly Sheet[] => doc.sections.find((item) => item.letter === letter)!.sheets;
const words = (items: readonly FrontItem[]): string[] => items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
const hints = (items: readonly FrontItem[]): string[] => items.flatMap((item) => (item.kind === "hint" ? [item.text] : []));
const sheetOfKind = (doc: PlotDocument, kind: Sheet["kind"]): Sheet => allSheets(doc).find((sheet) => sheet.kind === kind)!;

/** A new job the way the app makes one: the front Sheets, then B01. */
function newJob(name = "Woodland Park Public Library"): PlotDocument {
  return act(act(noAutoSchedules(createProject({ name })), { type: "createFrontSheets" }), { type: "createSheet", section: "B", buildingFloor: 1 });
}

/** A K-12 job with only cameras: three on B01, no Typicals. */
function camerasOnly(): PlotDocument {
  let doc = newJob("Lincoln Elementary");
  for (const x of [3, 6, 9]) doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: x, yIn: 5 });
  return doc;
}

/** An access job: two doors on Typical A1, a card reader with no Typical. */
function accessOnly(): PlotDocument {
  let doc = newJob("Hackensack Middle School");
  doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_A1, cableTypes: builtinTypicalsLibrary().cableTypes, id: "a1" });
  for (const x of [3, 6]) {
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-d", xIn: x, yIn: 5 });
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: "a1" } });
  }
  return act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-cr", xIn: 9, yIn: 5 });
}

describe("the front Sheets", () => {
  it("starts a new job with A01 Cover, A02 Legend and A03 Drawing List, scale None", () => {
    const doc = newJob();
    expect(sheetsOf(doc, "A").map((sheet) => [sheet.id, sheet.kind, sheet.titleBlock.drawingTitle])).toEqual([
      ["A1", "cover", "Cover Page"],
      ["A2", "legend", "Legend"],
      ["A3", "drawingList", "Drawing List"],
    ]);
    expect(sheetsOf(doc, "A").map((sheet) => titleBlockScaleLabel(sheet))).toEqual(["None", "None", "None"]);
    // Asking again adds nothing.
    expect(sheetsOf(act(doc, { type: "createFrontSheets" }), "A")).toHaveLength(3);
  });

  it("fills the cover from the title blocks and prints only the lines the job has", () => {
    let doc = newJob();
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B1", edit: { field: "site", value: "1000 Main Street" } });
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B1", edit: { field: "systemsDescription", value: "Security System" } });
    let lines = coverLines(coverFacts(doc)).map((line) => line.value);
    expect(lines).toEqual(["Woodland Park Public Library", "1000 Main Street", "Security System"]);
    expect(lines.join(" ")).not.toMatch(/Submittal|Project Number|Revision/);
    doc = act(doc, { type: "editFront", edit: { field: "submittalNumber", value: "SE-011" } });
    doc = act(doc, { type: "editFront", edit: { field: "jobNumber", value: "EDC-2291" } });
    doc = act(doc, { type: "editFront", edit: { field: "basisLine", value: "Up to Bulletin 8" } });
    lines = coverLines(coverFacts(doc)).map((line) => line.value);
    expect(lines).toContain("Submittal Number: SE-011");
    expect(lines).toContain("Project Number: EDC-2291");
    expect(lines).toContain("(Up to Bulletin 8)");
  });

  it("gives a cameras-only K-12 job a one-row Legend with no cable or Typical tables", () => {
    const doc = camerasOnly();
    expect(legendSymbols(doc).map((row) => [row.code, row.name])).toEqual([["C", "Camera"]]);
    expect(abbreviationsFor(doc).map((item) => item.code)).toEqual(["C"]);
    expect(cablesInSet(doc)).toEqual([]);
    expect(typicalIndex(doc)).toEqual([]);
    const items = frontItems(doc, sheetOfKind(doc, "legend"));
    expect(words(items)).not.toContain("Typicals");
    expect(hints(items).join(" ")).toMatch(/cable codes list here/);
  });

  it("gives an access job its door symbols, the L cable and its parts, and the Typical index", () => {
    const doc = accessOnly();
    expect(legendSymbols(doc).map((row) => row.code)).toEqual(["CR", "D"]);
    const codes = cablesInSet(doc).map((type) => type.code);
    expect(codes).toEqual(expect.arrayContaining(["L"]));
    expect(typicalIndex(doc)).toEqual([expect.objectContaining({ code: "A1", sheet: "L01" })]);
    const text = words(frontItems(doc, sheetOfKind(doc, "legend")));
    expect(text).toEqual(expect.arrayContaining(["Symbols", "Abbreviations", "Device Labeling", "Cable Types", "Typicals", "A1", "L01"]));
  });

  it("lets him hide a placed row and add an unplaced one", () => {
    let doc = camerasOnly();
    doc = act(doc, { type: "editFront", edit: { field: "legendRow", blockId: "block-c", shown: false } });
    expect(legendSymbols(doc)).toEqual([]);
    doc = act(doc, { type: "editFront", edit: { field: "legendRow", blockId: "block-wap", shown: true } });
    doc = act(doc, { type: "editFront", edit: { field: "legendRow", blockId: "block-c", shown: true } });
    expect(legendSymbols(doc).map((row) => row.code)).toEqual(["C", "WAP"]);
  });

  it("prints only the abbreviations the set uses, plus his own, and hides one on request", () => {
    let doc = accessOnly();
    doc = act(doc, { type: "editFront", edit: { field: "abbreviation", code: "EOL", meaning: "End of Line Resistor" } });
    doc = act(doc, { type: "editFront", edit: { field: "abbreviationShown", code: "CR", shown: false } });
    const codes = abbreviationsFor(doc).map((item) => item.code);
    expect(codes).toContain("EOL");
    expect(codes).toContain("D");
    expect(codes).not.toContain("CR");
    expect(codes).not.toContain("NVR");
  });
});

describe("the Drawing List and issues", () => {
  it("lists every Sheet of the set, detail Sheets too, and says when nothing is issued", () => {
    const doc = accessOnly();
    const list = drawingList(doc);
    expect(list.rows.map((row) => row.number)).toEqual(["A01", "A02", "A03", "B01", "L01"]);
    expect(list.issues).toEqual([]);
    expect(hints(frontItems(doc, sheetOfKind(doc, "drawingList"))).join(" ")).toMatch(/No issue yet/);
  });

  it("records an issue as an X column and a revision row on every title block", () => {
    let doc = camerasOnly();
    doc = act(doc, { type: "recordIssue", issue: { number: "0", date: "10/02/26", description: "Submittal", basis: "Bid set", by: "IC", sheetIds: ["A1", "A2", "B1"] } });
    doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
    doc = act(doc, { type: "recordIssue", issue: { number: "1", date: "10/09/26", description: "Revision 1", basis: "Up to Bulletin 2", by: "IC" } });
    const list = drawingList(doc);
    expect(list.issues.map((issue) => issue.number)).toEqual(["0", "1"]);
    expect(list.rows.map((row) => [row.number, row.marks])).toEqual([
      ["A01", [true, true]],
      ["A02", [true, true]],
      ["A03", [false, true]],
      ["B01", [true, true]],
      ["B02", [false, true]],
    ]);
    const rows = sheetRevisionRows(sheetOfKind(doc, "cover"), doc.issues).filter((row) => row.number);
    expect(rows.map((row) => row.number)).toEqual(["0", "1"]);
    expect(coverFacts(doc)).toMatchObject({ revision: "1", date: "10/09/26", basis: "Up to Bulletin 2" });
    expect(() => act(doc, { type: "recordIssue", issue: { number: "1", date: "", description: "", basis: "", by: "" } })).toThrow(/already in the Drawing List. Use 2/);
  });

  it("folds the Drawing List onto the Legend for a small job, and back", () => {
    let doc = camerasOnly();
    doc = act(doc, { type: "setFrontCombine", combine: true });
    expect(sheetsOf(doc, "A").map((sheet) => sheet.titleBlock.drawingTitle)).toEqual(["Cover Page", "Drawing List and Legend"]);
    expect(words(frontItems(doc, sheetOfKind(doc, "legend")))).toEqual(expect.arrayContaining(["Drawing List", "Symbols"]));
    doc = act(doc, { type: "setFrontCombine", combine: false });
    expect(sheetsOf(doc, "A").map((sheet) => sheet.titleBlock.drawingTitle)).toEqual(["Cover Page", "Legend", "Drawing List"]);
  });

  it("prints the set's status word in every Sheet's strip, and none for None", () => {
    let doc = camerasOnly();
    doc = act(doc, { type: "editFront", edit: { field: "status", value: "For Record" } });
    expect(allSheets(doc).map(stampWord)).toEqual(allSheets(doc).map(() => "For Record"));
    doc = act(doc, { type: "editFront", edit: { field: "status", value: "Submitted" } });
    expect(new Set(allSheets(doc).map(stampWord))).toEqual(new Set(["Submitted"]));
    doc = act(doc, { type: "editFront", edit: { field: "status", value: "Custom" } });
    doc = act(doc, { type: "editFront", edit: { field: "customStatus", value: "For Review" } });
    expect(new Set(allSheets(doc).map(stampWord))).toEqual(new Set(["For Review"]));
    // A Sheet made later stamps like the rest, and the word survives a reopen.
    doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
    expect(stampWord(parsePlot(serializePlot(doc)).sections.find((item) => item.letter === "B")!.sheets.at(-1)!)).toBe("For Review");
    doc = act(doc, { type: "editFront", edit: { field: "status", value: "None" } });
    expect(allSheets(doc).every((sheet) => !sheet.titleBlock.forRecord && !sheet.titleBlock.stamp)).toBe(true);
  });

  it("saves and reopens the front record; an old PLT opens without one", () => {
    let doc = accessOnly();
    doc = act(doc, { type: "editFront", edit: { field: "submittalNumber", value: "SE-004" } });
    doc = act(doc, { type: "recordIssue", issue: { number: "0", date: "10/02/26", description: "Submittal", basis: "", by: "IC" } });
    const back = parsePlot(serializePlot(doc));
    expect(back.front?.submittalNumber).toBe("SE-004");
    expect(back.issues?.map((issue) => issue.sheetIds.length)).toEqual([5]);
    const old = JSON.parse(serializePlot(doc)) as Record<string, unknown>;
    delete old.front;
    delete old.issues;
    const reopened = parsePlot(JSON.stringify(old));
    expect(reopened.front).toBeUndefined();
    expect(drawingList(reopened).issues).toEqual([]);
  });

  it("prints the front Sheets in the issued PDF, and never the screen hints", async () => {
    let doc = accessOnly();
    doc = act(doc, { type: "recordIssue", issue: { number: "0", date: "10/02/26", description: "Submittal", basis: "", by: "IC" } });
    const bytes = await renderIssuePdf(doc);
    expect(inspectIssuePdf(bytes).pageCount).toBe(5);
    const raw = new TextDecoder("latin1").decode(bytes);
    for (const word of ["(Hackensack Middle School)", "(Drawing List)", "(Cable Types)", "(Device Labeling)", "(Revision 0)"]) expect(raw).toContain(word);
    expect(raw).not.toContain("No issue yet");
  });
});

describe("the cover fills from the job (polish plan item 11)", () => {
  const facts = (over: Partial<Parameters<typeof coverItemsForTest>[0]> = {}) => ({
    projectName: "Lincoln Elementary", site: "", address: "", moreAddresses: [], submittal: "", systems: "Access Control", date: "", jobNumber: "", revision: "", basis: "", status: "",
    company: { address: "44 Commerce Way, Hackensack, NJ 07601", phone: "888-902-4091", site: "easterndatacomm.com" },
    ...over,
  });

  it("prints the street over the town, as Schneider's cover does", () => {
    expect(addressLinesForTest("32 West 48th Street, New York, NY 10036")).toEqual(["32 West 48th Street", "New York, NY 10036"]);
    expect(addressLinesForTest("1 Main St, Suite 2, Summit, NJ")).toEqual(["1 Main St, Suite 2", "Summit, NJ"]);
    // No state at the end: one line, as typed.
    expect(addressLinesForTest("North Campus, Building 4")).toEqual(["North Campus, Building 4"]);
    expect(addressLinesForTest("")).toEqual([]);
  });

  it("prints a site line that repeats the street once", () => {
    const lines = coverLinesForTest(facts({ site: "41 Grand Avenue", address: "41 Grand Avenue, River Edge, NJ 07661" })).map((line) => line.value);
    expect(lines).toEqual(["Lincoln Elementary", "41 Grand Avenue", "River Edge, NJ 07661", "Access Control"]);
  });

  it("says on screen what is missing, and each hint names the field it opens", () => {
    const items = coverItemsForTest(facts(), 32.25, 22.9);
    const hints = items.filter((item) => item.kind === "hint");
    expect(hints.map((item) => item.kind === "hint" && item.field)).toContain("tb:address");
    expect(items.some((item) => item.kind === "slot" && item.field === "front-coverPicture")).toBe(true);
    const full = coverItemsForTest(facts({ address: "1 Main St, Summit, NJ 07901", date: "11/09/26", revision: "0", picture: { kind: "image", mimeType: "image/png", bytesBase64: "AA==", widthPx: 400, heightPx: 300, source: "aerial.png" } }), 32.25, 22.9);
    expect(full.some((item) => item.kind === "hint" || item.kind === "slot")).toBe(false);
  });

  it("keeps the picture where it is when a hint goes", () => {
    const picture = { kind: "image" as const, mimeType: "image/png" as const, bytesBase64: "AA==", widthPx: 400, heightPx: 300, source: "aerial.png" };
    const yOf = (over: object) => {
      const items = coverItemsForTest(facts({ picture, address: "1 Main St, Summit, NJ 07901", ...over }), 32.25, 22.9);
      const lastLine = Math.max(...items.filter((item) => item.kind === "text" && item.anchor === "middle").map((item) => (item.kind === "text" ? item.y : 0)));
      const image = items.find((item) => item.kind === "picture");
      return image && image.kind === "picture" ? image.y - lastLine : NaN;
    };
    expect(yOf({ systems: "" })).toBeCloseTo(yOf({}), 6);
  });
});
