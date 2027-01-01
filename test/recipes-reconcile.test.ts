import { viewportBoxInches } from "../src/document/sheet.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { shapeBox } from "../src/document/shapes.ts";
import type { Sheet } from "../src/document/sheet.ts";

/**
 * BUILD-PLAN slice 7, "Pages known by what they show; one numbering rule;
 * anchored notes". Pages match by key, so his notes and typed titles stay with
 * what the page shows; G numbers its wall layouts before the Cable Schedule;
 * Shapes on a riser or detail page follow the closet or Typical under them.
 */

let root = "";
const JOB = "Keys";
const FILE = "Keys/Keys School.plt";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

function doc(): PlotDocument {
  return readPlot(path.join(root, FILE)).document;
}

function sheets(document: PlotDocument): Sheet[] {
  return document.sections.flatMap((section) => section.sheets);
}

function sheet(document: PlotDocument, id: string): Sheet | undefined {
  return sheets(document).find((one) => one.id === id);
}

/** "G2 wall:<id>" for every page of a Section, in order. */
function section(document: PlotDocument, letter: string): string[] {
  return (document.sections.find((one) => one.letter === letter)?.sheets ?? []).map((one) => `${one.id} ${one.generated?.key ?? one.kind}`);
}

/** The Sheet holding a Text box with these words. */
function noteSheet(document: PlotDocument, text: string): Sheet | undefined {
  return sheets(document).find((one) => one.shapes.some((shape) => (shape.geom as { text?: string }).text === text));
}

function closetId(document: PlotDocument, name: string): string {
  return document.closets!.find((closet) => closet.name === name)!.id;
}

async function note(sheetId: string, text: string, x = 3, y = 3): Promise<void> {
  await ok("act", JOB, "--action", JSON.stringify({ type: "drawText", sheetId, origin: { xIn: x, yIn: y }, text }));
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-keys-"));
  await ok("job", "new", JOB, "--name", "Keys School");
  // Slice 12: the Cable Schedule and parts list print by themselves in G; these walks put the Cable Schedule in when they want it.
  for (const kind of ["cable", "bom"]) await ok("schedule", "sheets", JOB, kind, "--off");
  // These walks are about numbering whole Sheets, so the Cable Schedule keeps its own Sheet instead of sharing G01.
  await ok("schedule", "sheets", JOB, "cable", "--own-sheet");
  for (const name of ["MDF", "IDF 1", "IDF 2"]) await ok("closet", "add", JOB, "--floor", "1", "--name", name);
  // A box on each wall beside its rack: two closets that are a rack on a bare wall share one Sheet (wall-page-share.test.ts), and these walks are about a Sheet per closet.
  for (const name of ["MDF", "IDF 1", "IDF 2"]) await ok("gear", "add", JOB, name, "AL600");
  let x = 4;
  for (const name of ["MDF", "IDF 1", "IDF 2"]) {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", `${x},6`, "--closet", name);
    x += 4;
  }
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("one numbering rule in Section G", () => {
  it("numbers the wall layouts G02 to G05, then the Cable Schedule, after a closet added later", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "4,14", "--closet", "MDF", "--model", "AC42");
    await ok("schedule", "sheets", JOB, "cable");
    const before = doc();
    expect(section(before, "G").map((line) => line.split(" ")[1]!.split(":")[0])).toEqual(["enclosure", "wall", "wall", "wall", "schedule"]);
    await ok("sheet", "title", JOB, "G05", "--field", "drawingTitle", "--value", "Cable Schedule, All Floors");
    await ok("sheet", "title", JOB, "G02", "--field", "drawingTitle", "--value", "MDF Wall");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 3");
    const after = doc();
    // His titles stay, and go with their pages.
    expect(sheet(after, "G2")?.titleBlock.drawingTitle).toBe("MDF Wall");
    expect(sheet(after, "G6")?.titleBlock.drawingTitle).toBe("Cable Schedule, All Floors");
    expect(sheet(after, "G3")?.titleBlock.drawingTitle).toBe("Wall Layouts and Rack Elevations 2 of 3"); // a page with no rack is "Wall Layouts", as Galaxy SEC-G01-P1 (owner OK 2026-12-02)
    const g = section(after, "G");
    expect(g.map((line) => line.split(" ")[0])).toEqual(["G1", "G2", "G3", "G4", "G5", "G6"]);
    expect(g[0]).toBe("G1 enclosure");
    expect(g.slice(1, 5).every((line) => line.includes(" wall:"))).toBe(true);
    expect(g[4]).toBe(`G5 wall:${closetId(after, "IDF 3")}`);
    expect(g[5]).toBe("G6 schedule:cable:1");
    expect(sheet(after, "G6")?.generated?.title).toBe("Cable Schedule");
    expect(sheet(after, "G5")?.name).toBe("Wall Layouts"); // a page with no rack is "Wall Layouts", as Galaxy SEC-G01-P1 (owner OK 2026-12-02)
    const { pages } = await ok("page", "list", JOB);
    expect(pages.filter((page: { sheet: string }) => page.sheet.startsWith("G")).map((page: { sheet: string; kind: string }) => `${page.sheet} ${page.kind}`)).toEqual([
      "G01 enclosureSchedule",
      "G02 wallLayout",
      "G03 wallLayout",
      "G04 wallLayout",
      "G05 wallLayout",
      "G06 schedule",
    ]);
  });

  it("puts a schedule put on Sheets after every wall layout", async () => {
    await ok("schedule", "sheets", JOB, "cable");
    expect(section(doc(), "G").map((line) => line.split(" ")[0])).toEqual(["G1", "G2", "G3", "G4"]);
    expect(section(doc(), "G")[3]).toBe("G4 schedule:cable:1");
  });
});

describe("a note on a wall layout follows its closet", () => {
  it("moves with IDF 2's page when the Enclosure Schedule takes G01, and back on undo", async () => {
    expect(section(doc(), "G")[2]).toBe(`G3 wall:${closetId(doc(), "IDF 2")}`);
    await note("G3", "NOTE ON IDF 2");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "4,14", "--closet", "MDF", "--model", "AC42");
    const after = doc();
    expect(noteSheet(after, "NOTE ON IDF 2")?.id).toBe("G4");
    expect(sheet(after, "G4")?.generated?.key).toBe(`wall:${closetId(after, "IDF 2")}`);
    expect(sheet(after, "G3")?.shapes).toEqual([]);
    await ok("undo", JOB);
    expect(noteSheet(doc(), "NOTE ON IDF 2")?.id).toBe("G3");
  });

  it("moves to G02 when IDF 1 before it is deleted, and keeps nothing of IDF 1's empty page", async () => {
    await note("G3", "NOTE ON IDF 2");
    const step = await ok("closet", "delete", JOB, "IDF 1");
    expect(step.changes.kept).toBeUndefined();
    const after = doc();
    expect(section(after, "G")).toEqual([`G1 wall:${closetId(after, "MDF")}`, `G2 wall:${closetId(after, "IDF 2")}`]);
    expect(noteSheet(after, "NOTE ON IDF 2")?.id).toBe("G2");
  });

  it("keeps IDF 1's page as a plain Sheet when it has a note, and IDF 2's page takes the next number", async () => {
    await note("G2", "NOTE ON IDF 1");
    await note("G3", "NOTE ON IDF 2");
    const step = await ok("closet", "delete", JOB, "IDF 1");
    expect(step.changes.kept).toBe("IDF 1 is gone. G02 had your notes, so Plot kept it as a plain Page.");
    const after = doc();
    expect(sheet(after, "G2")?.kind).toBe("plan");
    expect(sheet(after, "G2")?.generated).toBeUndefined();
    expect(noteSheet(after, "NOTE ON IDF 1")?.id).toBe("G2");
    expect(noteSheet(after, "NOTE ON IDF 2")?.id).toBe("G3");
    expect(sheet(after, "G3")?.generated?.key).toBe(`wall:${closetId(after, "IDF 2")}`);
    // One note each: nothing copied twice.
    expect(sheets(after).flatMap((one) => one.shapes)).toHaveLength(2);
  });
});

describe("a title he typed on a page Plot draws", () => {
  it("stays on L01 and C01 when Plot draws them again, and counts as his work", async () => {
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,15", "--typical", "A1");
    await ok("sheet", "title", JOB, "L01", "--field", "drawingTitle", "--value", "Door Hardware");
    await ok("sheet", "title", JOB, "C01", "--field", "drawingTitle", "--value", "Riser, Main Building");
    expect(sheet(doc(), "L1")?.titleBlock.drawingTitle).toBe("Door Hardware");
    expect(sheet(doc(), "C1")?.titleBlock.drawingTitle).toBe("Riser, Main Building");
    // More doors and a closet: both pages are drawn again.
    for (const code of ["A3", "A5", "A7"]) await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "6,15", "--typical", code);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 3");
    const after = doc();
    expect(sheet(after, "L1")?.titleBlock.drawingTitle).toBe("Door Hardware");
    expect(sheet(after, "L2")?.titleBlock.drawingTitle).toBe("Door Details 2 of 2");
    expect(sheet(after, "C1")?.titleBlock.drawingTitle).toBe("Riser, Main Building");
    const { pages } = await ok("page", "list", JOB);
    const by = (number: string) => pages.find((page: { sheet: string }) => page.sheet === number);
    expect(by("L01").handWork).toEqual(["typed title"]);
    expect(by("C01").handWork).toEqual(["typed title"]);
    expect(by("L02").handWork).toEqual([]);
  });

  it("keeps the riser as a plain Sheet with his title when the job needs no riser", async () => {
    await ok("sheet", "title", JOB, "C01", "--field", "drawingTitle", "--value", "Riser, Main Building");
    // One closet with Devices keeps a riser (shared gap S27): the riser goes with the last closet.
    await ok("closet", "delete", JOB, "IDF 2");
    await ok("closet", "delete", JOB, "IDF 1");
    const step = await ok("closet", "delete", JOB, "MDF");
    expect(step.changes.kept).toBe("MDF is gone. C01 had your title, so Plot kept it as a plain Page, off the issued set, as it has nothing else to print.");
    expect(sheet(doc(), "C1")).toMatchObject({ kind: "plan", name: "Riser, Main Building" });
  });
});

describe("anchored notes on detail and riser pages", () => {
  it("a note over A3 follows A3 from L01 to L02 when A2 comes in before it", async () => {
    for (const code of ["A1", "A3", "A5", "A7"]) await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "6,15", "--typical", code);
    // Two door details to L01: a third would print their words under 5.04 pt (UI audit 21).
    const { typicals: first } = await ok("page", "show", JOB, "L01");
    expect(first.map((item: { code: string }) => item.code)).toEqual(["A1", "A3"]);
    await note("L1", "CHECK A3 HINGE", 25, 10);
    const drawn = noteSheet(doc(), "CHECK A3 HINGE")!.shapes[0]!;
    expect(drawn.anchor?.key).toBe(`detail/${first[1].ref}`);
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "7,15", "--typical", "A2");
    const { typicals: second } = await ok("page", "show", JOB, "L02");
    expect(second.map((item: { code: string }) => item.code)[0]).toBe("A3");
    const moved = noteSheet(doc(), "CHECK A3 HINGE")!;
    expect(moved.id).toBe("L2");
    // Same spot inside A3's column, now the first column.
    const box = shapeBox(moved.shapes[0]!);
    expect(box.xIn).toBeCloseTo(drawn.anchor!.dxIn + 0, 1);
    await ok("undo", JOB);
    expect(noteSheet(doc(), "CHECK A3 HINGE")?.id).toBe("L1");
  });

  it("a note beside IDF 2's riser box follows it when the riser draws another closet", async () => {
    const { closets } = await ok("page", "show", JOB, "C01");
    const idf2 = closets.find((item: { label: string }) => item.label.startsWith("IDF 2"));
    expect(idf2).toBeTruthy();
    const boxOf = (document: PlotDocument) => {
      const one = sheet(document, "C1")!;
      return one.shapes[0] ? shapeBox(one.shapes[0]) : null;
    };
    // Beside IDF 2's box, wherever the riser draws it (risers fill their Sheets since Nov 9, so no fixed spot).
    const drawn = riserItemsForSheet(doc(), sheet(doc(), "C1")!).find((item) => item.kind === "box" && item.trace?.kind === "closet" && item.trace.id === closetId(doc(), "IDF 2")) as { x: number; y: number; w: number; h: number };
    const view = viewportBoxInches(sheet(doc(), "C1")!);
    await note("C1", "IDF 2 IN ROOM 114", view.x + drawn.x + drawn.w + 0.6, view.y + drawn.y + drawn.h / 2);
    const anchor = sheet(doc(), "C1")!.shapes[0]!.anchor!;
    expect(anchor.key).toBe(`riser/${closetId(doc(), "IDF 2")}`);
    const at = boxOf(doc())!;
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 3");
    const now = boxOf(doc())!;
    expect(now.xIn).not.toBeCloseTo(at.xIn, 2);
    expect(sheet(doc(), "C1")!.shapes[0]!.anchor).toEqual(anchor);
  });
});

describe("a PLT saved before pages carried keys", () => {
  it("opens numbered by the rule, and keeps his note on its closet's page", async () => {
    await ok("schedule", "sheets", JOB, "cable");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 3");
    // As the old code saved it: no marks, and the Cable Schedule at G04 between the wall layouts.
    const raw = JSON.parse(serializePlot(doc()));
    const g = raw.sections.find((one: { letter: string }) => one.letter === "G");
    const byKey = (key: string) => g.sheets.find((one: { generated?: { key: string } }) => one.generated?.key.startsWith(key));
    const idf3 = byKey(`wall:${closetId(doc(), "IDF 3")}`);
    byKey("schedule:cable").id = "G4";
    idf3.id = "G5";
    idf3.shapes = sheet(doc(), "G1")!.shapes;
    for (const one of raw.sections.flatMap((item: { sheets: unknown[] }) => item.sheets)) delete one.generated;
    g.sheets.sort((a: { id: string }, b: { id: string }) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
    const text = `${JSON.stringify(raw, null, 2)}\n`;
    const opened = parsePlot(text);
    expect(section(opened, "G").map((line) => line.split(" ")[0])).toEqual(["G1", "G2", "G3", "G4", "G5"]);
    // Opening lays the schedule Sheets out again (short ones share), so G is numbered by the rule from the first look.
    expect(sheet(opened, "G5")?.name).toBe("Cable Schedule");
    expect(sheet(opened, "G4")?.generated?.key).toBe(`wall:${closetId(opened, "IDF 3")}`);
    writeFileSync(path.join(root, FILE), text);
    await note("G4", "NOTE ON IDF 3");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "20,6", "--closet", "IDF 3");
    const after = doc();
    expect(section(after, "G").at(-1)).toBe("G5 schedule:cable:1");
    expect(noteSheet(after, "NOTE ON IDF 3")?.id).toBe("G4");
    expect(sheet(after, "G4")?.generated?.key).toBe(`wall:${closetId(after, "IDF 3")}`);
  });
});
