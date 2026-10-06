// Revisions in one place (docs/ui/ux-architecture/BUILD-PLAN.md, slice 14).
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { drawingList } from "../src/document/front-data.ts";
import { historyLabel, nameTheStep } from "../src/document/history.ts";
import { currentRevision } from "../src/document/cloud-delta.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { revisionsByHand, sheetRevisionRows, sheetRevisions } from "../src/document/revisions.ts";
import { allSheets, drawingNumber, type Sheet } from "../src/document/sheet.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action, now: new Date(2026, 9, 4) }), document);
const sheet = (doc: PlotDocument, id: string): Sheet => allSheets(doc).find((item) => item.id === id)!;
const strip = (doc: PlotDocument, id: string) => sheetRevisions(sheet(doc, id), doc.issues).map((item) => [item.row.number, item.row.date, item.row.description, item.row.by]);
const words = (doc: PlotDocument, id: string) => sheetRevisions(sheet(doc, id), doc.issues).map((item) => item.row.description);
const marks = (doc: PlotDocument) => drawingList(doc).rows.map((row) => [row.number, row.marks]);

/** The app's new job: the front Sheets, B01 and B02, revision 0 recorded on every Sheet. */
function issuedJob(): PlotDocument {
  let doc = act(noAutoSchedules(createProject({ name: "Lincoln Elementary" })), { type: "createFrontSheets" }, { type: "createSheet", section: "B", buildingFloor: 1 }, { type: "createSheet", section: "B", buildingFloor: 2 });
  doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 });
  return act(doc, { type: "recordIssue", issue: { number: "0", date: "10/01/26", description: "Submittal", basis: "Bid set", by: "IC" } });
}

/** A PLT as Plot saved it before slice 14: every Sheet keeps its own copy of the rows. */
function asOldFile(doc: PlotDocument): string {
  const raw = JSON.parse(serializePlot(doc)) as { sections: { sheets: { id: string; titleBlock: Record<string, unknown> }[] }[] };
  for (const section of raw.sections) {
    for (const item of section.sheets) {
      item.titleBlock.revisions = sheetRevisionRows(sheet(doc, item.id), doc.issues);
      delete item.titleBlock.revisionsFrom;
    }
  }
  return JSON.stringify(raw);
}

describe("a title block reads its rows from the set's issues", () => {
  it("shows a revision described on B01's title block the same on A03 and every Sheet", () => {
    let doc = issuedJob();
    doc = act(doc, { type: "editSheetRevision", sheetId: "B1", slot: 0, column: "description", value: "Issued for Submittal" });
    expect(doc.issues!.map((issue) => issue.description)).toEqual(["Issued for Submittal"]);
    for (const item of allSheets(doc)) expect(strip(doc, item.id), drawingNumber(item.id)).toEqual([["0", "10/01/26", "Issued for Submittal", "IC"]]);
    // Nothing is copied: every Sheet's own rows stay blank.
    for (const item of allSheets(doc)) expect(item.titleBlock.revisions.every((row) => !row.number && !row.description)).toBe(true);
  });

  it("adds a revision from one title block to every Sheet and the Drawing List, as one step", () => {
    let doc = issuedJob();
    const before = doc;
    const add: PlotAction = { type: "addSheetRevision", sheetId: "B2" };
    doc = act(doc, add);
    expect(nameTheStep(historyLabel(add)!, add, before, doc)).toBe("Add revision 1");
    expect(doc.issues!.map((issue) => [issue.number, issue.description, issue.by, issue.basis])).toEqual([["0", "Submittal", "IC", "Bid set"], ["1", "Revision 1", "IC", "Bid set"]]);
    for (const item of allSheets(doc)) expect(words(doc, item.id)).toEqual(["Submittal", "Revision 1"]);
    expect(marks(doc).every(([, row]) => (row as boolean[]).every(Boolean))).toBe(true);
  });

  it("takes a row off one Sheet by taking that Sheet out of the issue (its X)", () => {
    let doc = act(issuedJob(), { type: "addSheetRevision" });
    const before = doc;
    const off: PlotAction = { type: "deleteSheetRevision", sheetId: "B2", slot: 1 };
    doc = act(doc, off);
    expect(nameTheStep(historyLabel(off)!, off, before, doc)).toBe("Take revision 1 off B02");
    expect(doc.issues![1]!.sheetIds).not.toContain("B2");
    expect(words(doc, "B2")).toEqual(["Submittal"]);
    expect(words(doc, "B1")).toEqual(["Submittal", "Revision 1"]);
    expect(marks(doc).find(([number]) => number === "B02")).toEqual(["B02", [true, false]]);
    // Back in: the X and the row come back.
    doc = act(doc, { type: "setIssueSheet", number: "1", sheetId: "B2", on: true });
    expect(words(doc, "B2")).toEqual(["Submittal", "Revision 1"]);
    expect(doc.issues![1]!.sheetIds.map(drawingNumber)).toEqual(["A01", "A02", "A03", "B01", "B02"]);
  });

  it("keeps a revision on at least one Sheet", () => {
    let doc = act(issuedJob(), { type: "recordIssue", issue: { number: "1", date: "", description: "Moved C-1-01", basis: "", by: "IC", sheetIds: ["B1"] } });
    expect(words(doc, "B2")).toEqual(["Submittal"]);
    expect(words(doc, "B1")).toEqual(["Submittal", "Moved C-1-01"]);
    expect(() => act(doc, { type: "deleteSheetRevision", sheetId: "B1", slot: 1 })).toThrow("Revision 1 went out on this Sheet alone, so it stays. Every revision goes out on at least one Sheet.");
    doc = act(doc, { type: "setIssueSheet", number: "1", sheetId: "B2", on: true });
    expect(words(doc, "B2")).toEqual(["Submittal", "Moved C-1-01"]);
  });

  it("keeps a row set by hand on one Sheet, marks it, and puts it back on the set's row", () => {
    let doc = issuedJob();
    doc = act(doc, { type: "editSheetRevision", sheetId: "B2", slot: 0, column: "description", value: "Submittal, second floor", thisSheetOnly: true });
    expect(words(doc, "B2")).toEqual(["Submittal, second floor"]);
    expect(sheetRevisions(sheet(doc, "B2"), doc.issues)[0]!.source).toBe("override");
    expect(words(doc, "B1")).toEqual(["Submittal"]);
    // A change to the issue reaches every Sheet but the one set by hand.
    doc = act(doc, { type: "editIssue", number: "0", patch: { date: "10/02/26" } });
    expect(strip(doc, "B1")[0]![1]).toBe("10/02/26");
    expect(strip(doc, "B2")[0]![1]).toBe("10/01/26");
    doc = act(doc, { type: "useSetRevisions", sheetId: "B2", number: "0" });
    expect(strip(doc, "B2")).toEqual([["0", "10/02/26", "Submittal", "IC"]]);
    expect(sheetRevisions(sheet(doc, "B2"), doc.issues)[0]!.source).toBe("issue");
  });

  it("renames a revision everywhere, and refuses a number the Drawing List has", () => {
    let doc = act(issuedJob(), { type: "addSheetRevision" });
    expect(() => act(doc, { type: "editSheetRevision", sheetId: "A3", slot: 1, column: "number", value: "0" })).toThrow("Revision 0 is already in the Drawing List.");
    expect(() => act(doc, { type: "editSheetRevision", sheetId: "A3", slot: 1, column: "number", value: " " })).toThrow("Type a revision number. The Drawing List names each revision by it.");
    doc = act(doc, { type: "editSheetRevision", sheetId: "A3", slot: 1, column: "number", value: "1A" });
    expect(drawingList(doc).issues.map((issue) => issue.number)).toEqual(["0", "1A"]);
    expect(strip(doc, "B2").map((row) => row[0])).toEqual(["0", "1A"]);
  });

  it("starts a new revision when he types in a blank row of the strip", () => {
    let doc = issuedJob();
    doc = act(doc, { type: "editSheetRevision", sheetId: "B1", slot: 1, column: "description", value: "A" });
    doc = act(doc, { type: "editSheetRevision", sheetId: "B1", slot: 1, column: "description", value: "Added cameras" });
    expect(doc.issues!.map((issue) => [issue.number, issue.description, issue.date])).toEqual([["0", "Submittal", "10/01/26"], ["1", "Added cameras", "10/04/26"]]);
    expect(words(doc, "A1")).toEqual(["Submittal", "Added cameras"]);
  });

  it("shows the newest five, and the cloud takes the newest the Sheet shows", () => {
    let doc = issuedJob();
    for (let i = 0; i < 6; i += 1) doc = act(doc, { type: "addSheetRevision" });
    expect(strip(doc, "B1").map((row) => row[0])).toEqual(["2", "3", "4", "5", "6"]);
    expect(drawingList(doc).issues).toHaveLength(7);
    expect(currentRevision(sheet(doc, "B1"), doc.issues)).toBe("6");
  });

  it("keeps an issue's Sheets when the Sheets are renumbered", () => {
    let doc = act(issuedJob(), { type: "createSheet", section: "B", buildingFloor: 3 });
    doc = act(doc, { type: "recordIssue", issue: { number: "1", date: "", description: "Third floor", basis: "", by: "", sheetIds: ["B3"] } });
    doc = act(doc, { type: "deleteSheet", sheetId: "B2", devices: "unplace" } as PlotAction);
    doc = act(doc, { type: "renumberSheets", section: "B" } as PlotAction);
    expect(allSheets(doc).filter((item) => item.id.startsWith("B")).map((item) => item.id)).toEqual(["B1", "B2"]);
    expect(words(doc, "B2")).toEqual(["Third floor"]);
    expect(doc.issues![1]!.sheetIds).toEqual(["B2"]);
  });
});

async function pdfText(document: PlotDocument): Promise<string> {
  const text = Array.from(await renderIssuePdf(document), (b) => String.fromCharCode(b)).join("");
  return [...text.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
}

describe("an old job opens unchanged", () => {
  it("drops copies that match the set's issues and prints the same pages", async () => {
    const doc = act(issuedJob(), { type: "addSheetRevision" }, { type: "recordIssue", issue: { number: "2", date: "10/05/26", description: "B01 only", basis: "", by: "IC", sheetIds: ["B1"] } });
    const opened = parsePlot(asOldFile(doc));
    for (const item of allSheets(opened)) {
      expect(item.titleBlock.revisionsFrom, item.id).toBe("set");
      expect(item.titleBlock.revisions.every((row) => !row.number), item.id).toBe(true);
      expect(strip(opened, item.id)).toEqual(strip(doc, item.id));
    }
    expect(await pdfText(opened)).toBe(await pdfText(doc));
  });

  it("keeps a row he typed that differs as this Sheet's own, marked", () => {
    const doc = act(issuedJob(), { type: "addSheetRevision" });
    const raw = JSON.parse(asOldFile(doc));
    const b2 = raw.sections.flatMap((s: { sheets: unknown[] }) => s.sheets).find((s: { id: string }) => s.id === "B2");
    b2.titleBlock.revisions[1].description = "Revision 1, cameras moved";
    b2.titleBlock.revisions[2] = { number: "X", date: "10/03/26", description: "Field note", by: "IC" };
    const opened = parsePlot(JSON.stringify(raw));
    expect(revisionsByHand(sheet(opened, "B2"))).toBe(false);
    expect(sheetRevisions(sheet(opened, "B2"), opened.issues).map((item) => [item.row.number, item.row.description, item.source])).toEqual([
      ["0", "Submittal", "issue"],
      ["1", "Revision 1, cameras moved", "override"],
      ["X", "Field note", "hand"],
    ]);
    expect(words(opened, "B1")).toEqual(["Submittal", "Revision 1"]);
    // Saved and opened again, it reads the same.
    expect(strip(parsePlot(serializePlot(opened)), "B2")).toEqual(strip(opened, "B2"));
  });

  it("keeps a whole copy set by hand when its rows can't be read back from the set", () => {
    const doc = act(issuedJob(), { type: "addSheetRevision" });
    const raw = JSON.parse(asOldFile(doc));
    const b1 = raw.sections.flatMap((s: { sheets: unknown[] }) => s.sheets).find((s: { id: string }) => s.id === "B1");
    // He moved revision 1 above revision 0 on B01, and deleted the cover's revision 0.
    b1.titleBlock.revisions = [b1.titleBlock.revisions[1], b1.titleBlock.revisions[0], ...b1.titleBlock.revisions.slice(2)];
    const a1 = raw.sections[0].sheets[0];
    a1.titleBlock.revisions = [a1.titleBlock.revisions[1], ...a1.titleBlock.revisions.slice(2), { number: "", date: "", description: "", by: "" }];
    const opened = parsePlot(JSON.stringify(raw));
    expect(revisionsByHand(sheet(opened, "B1"))).toBe(true);
    expect(words(opened, "B1")).toEqual(["Revision 1", "Submittal"]);
    expect(words(opened, "A1")).toEqual(["Revision 1"]);
    expect(drawingList(opened).rows[0]).toMatchObject({ number: "A01", marks: [true, true] });
    // A change to the issue reaches a hand copy's row that agreed with it.
    const edited = act(opened, { type: "editIssue", number: "1", patch: { description: "Cameras moved" } });
    expect(words(edited, "B1")).toEqual(["Cameras moved", "Submittal"]);
    // "Use the set's revisions" ends the hand copy.
    const reset = act(opened, { type: "useSetRevisions", sheetId: "A1" });
    expect(words(reset, "A1")).toEqual(["Submittal", "Revision 1"]);
  });

  it("reads a job with rows typed by hand and no issue the same as before", () => {
    let doc = act(noAutoSchedules(createProject({ name: "Maple" })), { type: "createSheet", section: "B", buildingFloor: 1 });
    const rows = [{ number: "0", date: "09/01/26", description: "Bid", by: "IC" }, { number: "1", date: "09/15/26", description: "Addendum 1", by: "IC" }, ...Array.from({ length: 3 }, () => ({ number: "", date: "", description: "", by: "" }))];
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B1", edit: { field: "revisions", value: rows } });
    const opened = parsePlot(asOldFile(doc));
    expect(words(opened, "B1")).toEqual(["Bid", "Addendum 1"]);
    expect(sheetRevisions(sheet(opened, "B1"), opened.issues).every((item) => item.source === "hand")).toBe(true);
  });
});

describe("plot front revision --edit", () => {
  const { ok, fails, root } = useJob(async (cli) => {
    await cli.ok("front", "add", JOB);
    await cli.ok("front", "revision", JOB, "--description", "Submittal", "--date", "10/01/26", "--by", "IC");
  });
  const doc = () => readPlot(path.join(root(), FILE)).document;

  it("changes a recorded revision on every title block at once", async () => {
    await ok("front", "revision", JOB, "--edit", "0", "--description", "Issued for Submittal", "--by", "TNG");
    for (const item of allSheets(doc())) expect(strip(doc(), item.id)).toEqual([["0", "10/01/26", "Issued for Submittal", "TNG"]]);
    expect((await ok("front", "show", JOB)).issues[0]).toMatchObject({ revision: "0", description: "Issued for Submittal", by: "TNG" });
  });

  it("leaves a Sheet out, puts it back, and keeps a row on one Sheet", async () => {
    await ok("front", "revision", JOB, "--description", "Revision 1");
    await ok("front", "revision", JOB, "--edit", "1", "--leave-out", "B02");
    expect(words(doc(), "B2")).toEqual(["Submittal"]);
    expect((await ok("front", "show", JOB)).drawingList.rows.find((row: { sheet: string }) => row.sheet === "B02").issued).toEqual(["0"]);
    expect((await fails("front", "revision", JOB, "--edit", "1", "--sheet", "B02", "--description", "x")).error).toBe("B02's title block doesn't show revision 1. Put it in first: --put-in B02.");
    await ok("front", "revision", JOB, "--edit", "1", "--put-in", "B02");
    await ok("front", "revision", JOB, "--edit", "1", "--sheet", "B02", "--description", "Revision 1, second floor");
    expect(words(doc(), "B2")).toEqual(["Submittal", "Revision 1, second floor"]);
    expect(words(doc(), "B1")).toEqual(["Submittal", "Revision 1"]);
    expect((await ok("front", "show", JOB)).ownRows).toEqual([{ sheet: "B02", revision: "1", date: expect.any(String), description: "Revision 1, second floor", by: "" }]);
    await ok("front", "revision", JOB, "--edit", "1", "--use-set", "B02");
    expect(words(doc(), "B2")).toEqual(["Submittal", "Revision 1"]);
  });

  it("says what is wrong and writes nothing", async () => {
    expect((await fails("front", "revision", JOB, "--edit", "4", "--description", "x")).error).toBe("There is no revision 4 in the Drawing List. It has: 0.");
    expect((await fails("front", "revision", JOB, "--edit", "0")).error).toMatch(/^Say what to change/);
    expect((await fails("front", "revision", JOB, "--edit", "0", "--leave-out", "A01,A02,A03,B01,B02")).error).toMatch(/went out on this Sheet alone/);
    expect(words(doc(), "B2")).toEqual(["Submittal"]);
  });
});

