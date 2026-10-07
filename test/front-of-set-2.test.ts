import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { coverFacts, drawingList } from "../src/document/front-data.ts";
import { frontItems, listOverflow } from "../src/document/front-layout.ts";
import type { FrontItem } from "../src/document/front-layout-kit.ts";
import { setWarnings } from "../src/document/issue-checks.ts";
import { issuedPdfName } from "../src/document/print.ts";
import { allSheets, viewportBoxInches, type Sheet } from "../src/document/sheet.ts";

/** The second wave of the front of the set: typed-once title facts, the cloud, long lists, PDF names. */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const words = (items: readonly FrontItem[]): string[] => items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
const listSheets = (doc: PlotDocument): Sheet[] => allSheets(doc).filter((sheet) => sheet.kind === "drawingList");

function job(floors: number): PlotDocument {
  let doc = act(createProject({ name: "Lincoln MS" }), { type: "createFrontSheets" });
  for (let floor = 1; floor <= floors; floor += 1) doc = act(doc, { type: "createSheet", section: "B", buildingFloor: floor });
  return doc;
}

/** Every item's box, to prove nothing on a front Sheet runs past its frame. */
function inside(items: readonly FrontItem[], sheet: Sheet): boolean {
  const box = viewportBoxInches(sheet);
  return items.every((item) => {
    if (item.kind === "hint") return true;
    const ys = item.kind === "rule" ? [item.y1, item.y2] : item.kind === "ring" ? item.points.map((p) => p.y) : item.kind === "circle" || item.kind === "figure" ? [item.cy] : item.kind === "box" || item.kind === "logo" ? [item.y, item.y + item.h] : [item.y];
    return ys.every((y) => y >= 0 && y <= box.h + 1e-6);
  });
}

describe("set-wide title facts", () => {
  it("types the site once for every Sheet, and leaves a Sheet typed differently alone", () => {
    let doc = job(3);
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B1", edit: { field: "site", value: "1000 Main Street" } });
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B1", edit: { field: "address", value: "Clifton, NJ 07011" } });
    // A campus job: B02 is the gym, with its own address.
    doc = act(doc, { type: "setSheetBuilding", sheetId: "B2", building: "Gym" });
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B2", edit: { field: "address", value: "Gym, 2 Oak Road" } });
    expect(new Set(allSheets(doc).map((sheet) => sheet.titleBlock.site))).toEqual(new Set(["1000 Main Street"]));
    const addresses = Object.fromEntries(allSheets(doc).map((sheet) => [sheet.id, sheet.titleBlock.address]));
    expect(addresses).toMatchObject({ A1: "Clifton, NJ 07011", B1: "Clifton, NJ 07011", B3: "Clifton, NJ 07011", B2: "Gym, 2 Oak Road" });
    // A change follows on every Sheet that matched; the drawing title stays per Sheet.
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B3", edit: { field: "site", value: "1001 Main Street" } });
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B3", edit: { field: "drawingTitle", value: "Floor Plan - Level 3" } });
    expect(new Set(allSheets(doc).filter((sheet) => sheet.id !== "B2").map((sheet) => sheet.titleBlock.site))).toEqual(new Set(["1001 Main Street"]));
    expect(allSheets(doc).filter((sheet) => sheet.titleBlock.drawingTitle === "Floor Plan - Level 3")).toHaveLength(1);
    expect(coverFacts(doc).site).toBe("1001 Main Street");
  });
});

describe("a Sheet's own site and address", () => {
  it("lets one Sheet print another school's site and address, while Systems stays shared", () => {
    let doc = job(3);
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B1", edit: { field: "site", value: "Lincoln MS" } });
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B1", edit: { field: "address", value: "1000 Main Street" } });
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B1", edit: { field: "systemsDescription", value: "Access Control" } });
    // One set, several schools: B3 is Washington ES.
    doc = act(doc, { type: "setSheetOwnSite", sheetId: "B3", own: true });
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B3", edit: { field: "site", value: "Washington ES" } });
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B3", edit: { field: "address", value: "5 Elm Road" } });
    const site = (id: string) => allSheets(doc).find((sheet) => sheet.id === id)!.titleBlock;
    expect([site("B1").site, site("B2").site, site("B3").site]).toEqual(["Lincoln MS", "Lincoln MS", "Washington ES"]);
    expect(site("B2").address).toBe("1000 Main Street");
    // A change to the set's site skips B3.
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B2", edit: { field: "site", value: "Lincoln Middle School" } });
    expect([site("B1").site, site("A1").site, site("B3").site]).toEqual(["Lincoln Middle School", "Lincoln Middle School", "Washington ES"]);
    // Systems is shared even on B3.
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B3", edit: { field: "systemsDescription", value: "Access Control and CCTV" } });
    expect(site("B1").systemsDescription).toBe("Access Control and CCTV");
    // The cover reads the set's site, and the choice survives a save.
    expect(coverFacts(doc).site).toBe("Lincoln Middle School");
    expect(allSheets(parsePlot(serializePlot(doc))).find((sheet) => sheet.id === "B3")!.ownSite).toBe(true);
    // Back to the set: B3 takes the set's site and address again.
    doc = act(doc, { type: "setSheetOwnSite", sheetId: "B3", own: false });
    expect([site("B3").site, site("B3").address]).toEqual(["Lincoln Middle School", "1000 Main Street"]);
    expect(site("B3")).not.toHaveProperty("ownSite");
  });
});

describe("the Drawing List", () => {
  it("clouds the newest column and tags it with a delta", () => {
    let doc = job(2);
    expect(frontItems(doc, listSheets(doc)[0]!).some((item) => item.kind === "ring")).toBe(false);
    for (const number of ["0", "1"]) doc = act(doc, { type: "recordIssue", issue: { number, date: "10/02/26", description: "Submittal", basis: "", by: "IC" } });
    const items = frontItems(doc, listSheets(doc)[0]!);
    const rings = items.filter((item) => item.kind === "ring");
    expect(rings.length).toBe(2);
    expect(rings[0]!.kind === "ring" && rings[0]!.points.length).toBeGreaterThan(40);
    expect(words(items)).toEqual(expect.arrayContaining(["Revision Number", "Revision Log"]));
  });

  it("keeps a long list inside the frame and runs it on to a second Drawing List Sheet", () => {
    let doc = job(300);
    doc = act(doc, { type: "recordIssue", issue: { number: "0", date: "10/02/26", description: "Submittal", basis: "", by: "IC" } });
    expect(drawingList(doc).rows).toHaveLength(303);
    const short = listOverflow(doc);
    expect(short.sheets).toBeGreaterThan(0);
    expect(setWarnings(doc).some((item) => item.kind === "listShort")).toBe(true);
    const first = listSheets(doc)[0]!;
    expect(inside(frontItems(doc, first), first)).toBe(true);
    doc = act(doc, { type: "addListSheet" });
    const [a, b] = listSheets(doc);
    expect(b!.titleBlock.drawingTitle).toBe("Drawing List (continued)");
    expect(listOverflow(doc)).toMatchObject({ sheets: 0, attached: 0, log: true });
    const numbers = [a!, b!].flatMap((sheet) => words(frontItems(doc, sheet)).filter((word) => /^B\d+$/.test(word)));
    expect(new Set(numbers).size).toBe(300);
    expect(inside(frontItems(doc, b!), b!)).toBe(true);
    expect(setWarnings(doc).some((item) => item.kind === "listShort")).toBe(false);
  });

  it("refuses a second list Sheet while the list shares the Legend", () => {
    const doc = act(job(1), { type: "setFrontCombine", combine: true });
    expect(() => act(doc, { type: "addListSheet" })).toThrow(/own Sheet first/);
  });
});

describe("the issued PDF's name", () => {
  it("names the PDF by revision, and a check print by itself", () => {
    expect(issuedPdfName("Lincoln MS.plt", "B")).toBe("Lincoln MS Rev B.pdf");
    expect(issuedPdfName("Lincoln MS", " 2 ")).toBe("Lincoln MS Rev 2.pdf");
    expect(issuedPdfName("Lincoln MS.plt", null)).toBe("Lincoln MS Check Print.pdf");
    expect(issuedPdfName("Lincoln MS.plt", "1/2")).toBe("Lincoln MS Rev 1-2.pdf");
  });
});
