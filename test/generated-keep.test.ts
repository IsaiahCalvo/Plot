import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand, type CommandReply } from "../src/agent/commands.ts";
import { handWorkOf, isGeneratedSheet, keepHandWork, keptWords } from "../src/document/generated-keep.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { keptStepWords } from "../src/shell/kept-toast.ts";

/**
 * BUILD-PLAN slice 1, "Never drop his notes with a page": the CLI walks of
 * wall-layouts.md gap 1 and panel-layouts.md gap 1. A generated Sheet the job
 * no longer needs that holds his work stays as a plain Sheet and the step says so.
 */

let root = "";
const JOB = "Keep";
const FILE = "Keep/Keep School.plt";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

async function fails(...argv: string[]): Promise<Extract<CommandReply, { ok: false }>> {
  const reply = await runCommand(root, argv);
  expect(reply.ok).toBe(false);
  return reply as Extract<CommandReply, { ok: false }>;
}

function doc(): PlotDocument {
  return readPlot(path.join(root, FILE)).document;
}

function sheet(document: PlotDocument, id: string) {
  return document.sections.flatMap((section) => section.sheets).find((one) => one.id === id);
}

async function note(sheetId: string, text: string): Promise<void> {
  await ok("act", JOB, "--action", JSON.stringify({ type: "drawText", sheetId, origin: { xIn: 3, yIn: 3 }, text }));
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-keep-"));
  await ok("job", "new", JOB, "--name", "Keep School");
  // Slice 12: the Cable Schedule and parts list print by themselves in G; these walks are about the wall layouts alone.
  for (const kind of ["cable", "bom"]) await ok("schedule", "sheets", JOB, kind, "--off");
  for (const name of ["MDF", "IDF 1", "IDF 2", "IDF 3"]) await ok("closet", "add", JOB, "--floor", "1", "--name", name);
  // A box on each wall beside its rack: two closets that are a rack on a bare wall share one Sheet (wall-page-share.test.ts), and these walks are about a Sheet per closet.
  for (const name of ["MDF", "IDF 1", "IDF 2", "IDF 3"]) await ok("gear", "add", JOB, name, "AL600");
  let x = 4;
  for (const name of ["MDF", "IDF 1", "IDF 2", "IDF 3"]) {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", `${x},6`, "--closet", name);
    x += 4;
  }
  await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "4,14", "--closet", "MDF", "--model", "AC42");
  await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,14", "--closet", "IDF 1", "--model", "LP1502");
  await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,15", "--panel", "ACP-1-01", "--typical", "A1");
  await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "21,15", "--panel", "ACP-1-02", "--typical", "A1");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("a closet deleted with notes on its wall layout", () => {
  it("keeps G05 as a plain Sheet with the Text box, and the reply says so", async () => {
    expect(sheet(doc(), "G5")?.name).toBe("Wall Layouts and Rack Elevations 4 of 4");
    await note("G5", "HAND NOTE ON G05");
    const step = await ok("closet", "delete", JOB, "IDF 3");
    expect(step.changes.kept).toBe("IDF 3 is gone. G05 had your notes, so Plot kept it as a plain Sheet.");
    expect(step.changes.removed).not.toContain("Sheet G05");
    const kept = sheet(doc(), "G5")!;
    expect(kept.kind).toBe("plan");
    expect(isGeneratedSheet(kept)).toBe(false);
    expect(kept.shapes.map((shape) => (shape.geom as { text?: string }).text)).toEqual(["HAND NOTE ON G05"]);
    // Section G draws the three closets left on G02 to G04, around the kept page.
    expect(sheet(doc(), "G4")?.name).toBe("Wall Layouts and Rack Elevations 3 of 3");
    expect(sheet(doc(), "G4")?.kind).toBe("detail");
  });

  it("undo takes the closet back and the kept Sheet away in one step; redo keeps it again", async () => {
    await note("G5", "HAND NOTE ON G05");
    await ok("closet", "delete", JOB, "IDF 3");
    const undone = await ok("undo", JOB);
    expect(undone.changes.kept).toBeUndefined();
    expect(undone.changes.added).toContain("Closet IDF 3");
    expect(sheet(doc(), "G5")?.kind).toBe("detail");
    expect(sheet(doc(), "G5")?.shapes).toHaveLength(1);
    const redone = await ok("redo", JOB);
    expect(redone.changes.kept).toBe("IDF 3 is gone. G05 had your notes, so Plot kept it as a plain Sheet.");
    expect(sheet(doc(), "G5")?.kind).toBe("plan");
  });

  it("drops a wall layout with nothing of his on it, as before", async () => {
    const step = await ok("closet", "delete", JOB, "IDF 3");
    expect(step.changes.kept).toBeUndefined();
    expect(step.changes.removed).toContain("Sheet G05");
    expect(sheet(doc(), "G5")).toBeUndefined();
  });

  it("keeps a page whose only work is a title he typed (name and title differ, as in an older file)", async () => {
    const before = doc();
    const g5 = sheet(before, "G5")!;
    const typed = { ...before, sections: before.sections.map((section) => ({ ...section, sheets: section.sheets.map((one) => (one.id === "G5" ? { ...one, titleBlock: { ...one.titleBlock, drawingTitle: "IDF 3 Existing Rack" } } : one)) })) };
    expect(handWorkOf(g5)).toBeNull();
    expect(handWorkOf(sheet(typed, "G5")!)).toBe("title");
    const closet = typed.closets!.find((one) => one.name === "IDF 3")!;
    const after = applyAction({ document: typed, action: { type: "deleteCloset", closetId: closet.id } });
    expect(sheet(after, "G5")?.kind).toBe("plan");
    expect(sheet(after, "G5")?.titleBlock.drawingTitle).toBe("IDF 3 Existing Rack");
    expect(sheet(after, "G5")?.inSet).toBe(false);
    expect(keptWords(typed, after)).toBe("IDF 3 is gone. G05 had your title, so Plot kept it as a plain Sheet, off the issued set, as it has nothing else to print.");
  });

  it("a later closet takes the next number, not the kept page's", async () => {
    await note("G5", "HAND NOTE ON G05");
    await ok("closet", "delete", JOB, "IDF 3");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 4");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "18,6", "--closet", "IDF 4");
    expect(sheet(doc(), "G5")?.kind).toBe("plan");
    expect(sheet(doc(), "G6")?.kind).toBe("detail");
  });
});

describe("a panel deleted with notes on its panel layout", () => {
  it("keeps H02 as a plain Sheet with the Text box", async () => {
    await note("H2", "HAND NOTE ON H02");
    const step = await ok("device", "delete", JOB, "ACP-1-02");
    expect(step.changes.removed).toEqual(["Device ACP-1-02"]);
    expect(step.changes.kept).toBe("ACP-1-02 is gone. H02 had your notes, so Plot kept it as a plain Sheet.");
    expect(sheet(doc(), "H2")?.kind).toBe("plan");
    expect(sheet(doc(), "H2")?.shapes).toHaveLength(1);
    // A panel added again draws on H03, and H02 still prints at its number.
    const again = await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,14", "--closet", "IDF 1", "--model", "LP1502");
    expect(again.changes.added).toContain("Sheet H03");
    expect(doc().sections.find((section) => section.letter === "H")!.sheets.map((one) => one.id)).toEqual(["H1", "H2", "H3"]);
  });

  it("keeps both pages of one step and names them together", async () => {
    await note("G5", "WALL NOTE");
    await note("H2", "PANEL NOTE");
    const before = doc();
    const acp = before.devices.find((device) => device.name === "ACP-1-02")!;
    const closet = before.closets!.find((one) => one.name === "IDF 3")!;
    const once = applyAction({ document: before, action: { type: "deleteCloset", closetId: closet.id } });
    const after = applyAction({ document: once, action: { type: "deleteDevice", deviceId: acp.id } });
    expect(keptWords(before, after)).toBe("IDF 3 is gone. G05 and H02 had your notes, so Plot kept them as plain Sheets.");
  });
});

describe("what still goes, and the riser", () => {
  it("a Sheet he deletes himself goes with its notes", () => {
    const before = doc();
    const was = { ...before, sections: before.sections.map((section) => ({ ...section, sheets: section.sheets.map((one) => (one.id === "G5" ? { ...one, markers: [{}] } : one)) })) } as unknown as PlotDocument;
    const after = { ...was, sections: was.sections.map((section) => ({ ...section, sheets: section.sheets.filter((one) => one.id !== "G5") })) };
    expect(keepHandWork(was, after, new Set(["G5"]))).toBe(after);
    expect(sheet(keepHandWork(was, after), "G5")?.kind).toBe("plan");
  });

  it("duplicates a riser as a plain copy right after it, and the riser stays live (Visio's page Duplicate)", async () => {
    const before = doc().sections.find((section) => section.letter === "C")!.sheets.map((one) => one.id);
    await ok("sheet", "duplicate", JOB, "C01");
    const ids = doc().sections.find((section) => section.letter === "C")!.sheets.map((one) => one.id);
    const copy = sheet(doc(), ids.find((id) => !before.includes(id))!)!;
    expect(before).not.toContain(copy.id);
    expect(copy.generated).toBeUndefined();
    expect(copy.shapes.length).toBeGreaterThan(10);
    expect(sheet(doc(), "C1")!.generated).toBeTruthy();
    await ok("undo", JOB);
    expect(doc().sections.find((section) => section.letter === "C")!.sheets.map((one) => one.id)).toEqual(before);
  });

  it("a save on a Sheet the step took away still lands (the riser gone with the last IDF)", () => {
    const after = applyAction({ document: doc(), action: { type: "setLastOpenSheet", sheetId: "C9" } });
    expect(after.lastOpenSheetId ?? null).toBeNull();
  });

  it("the desk toast speaks on a step forward only", () => {
    const before = doc();
    const g5 = sheet(before, "G5")!;
    const was = { ...before, sections: before.sections.map((section) => ({ ...section, sheets: section.sheets.map((one) => (one.id === "G5" ? { ...g5, markers: [{}] } : one)) })) } as unknown as PlotDocument;
    const closet = was.closets!.find((one) => one.name === "IDF 3")!;
    const after = applyAction({ document: was, action: { type: "deleteCloset", closetId: closet.id } });
    const words = "IDF 3 is gone. G05 had your notes, so Plot kept it as a plain Sheet.";
    expect(keptStepWords(was, was, after)).toBe(words);
    // Undo: the step back shows no toast.
    expect(keptStepWords(after, null, was)).toBeNull();
    expect(keptStepWords(null, null, after)).toBeNull();
  });
});
