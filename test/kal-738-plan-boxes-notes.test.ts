import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, drawingNumber, viewportBoxInches } from "../src/document/sheet.ts";
import { planBoxes } from "../src/document/plan-boxes.ts";
import { notesFrameAsPrinted } from "../src/document/notes-fit.ts";
import { noteText, type NoteRefHost } from "../src/document/note-refs.ts";

/**
 * KAL-738, Bellmawr B01, B02 and B04 (blind test 02, round 3): the Removed box and the camera count box sat on
 * General Note 3. They kept off the notes frame as typed, but note 1 prints the retrofit's longer words once a camera
 * is Existing, and the frame grows to hold them. The boxes keep off the notes as they print.
 */

let root = "";
const JOB = "Notes";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
const b01 = (doc: PlotDocument) => allSheets(doc).find((one) => drawingNumber(one.id) === "B01")!;

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-738-notes-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B01", "--at", "6,6", "--at", "8,6", "--at", "10,6");
  await ok("device", "set", JOB, "C-1-01", "--tag", "INT-26");
  await ok("device", "status", JOB, "INT-26", "existing");
  // One camera swaps in on its old cable: note 1 prints the mixed retrofit words, two lines longer.
  await ok("device", "status", JOB, "C-1-03", "replace", "--reuse-cable");
  await ok("closet", "add", JOB, "--floor", "1", "--room", "MDF");
  await ok("closet", "land-all", JOB);
  await ok("sheet", "layer", JOB, "all", "Camera counts", "--show");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

const meets = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

describe("the plan's boxes and its General Notes", { timeout: 120000 }, () => {
  for (const [corner, at] of [["top left", "0.4,0.4"], ["top right", ""]] as const) {
    it(`keep off the notes as they print, with the notes at the ${corner}`, async () => {
      if (at) await ok("sheet", "notes", JOB, "B01", "--move", at);
      const doc = docOf();
      const sheet = b01(doc);
      const printed = notesFrameAsPrinted(sheet, (words) => noteText(doc as unknown as NoteRefHost, words, sheet))!;
      // The case that broke: the notes print taller than they were typed.
      expect(printed.heightIn).toBeGreaterThan(sheet.notes!.heightIn + 0.01);
      const view = viewportBoxInches(sheet);
      const notes = { x: printed.xIn - view.x, y: printed.yIn - view.y, w: printed.widthIn, h: printed.heightIn };
      const boxes = planBoxes(doc as never, sheet);
      expect(boxes.length).toBe(2);
      for (const box of boxes) expect(meets(box.box, notes), box.layerId).toBe(false);
    });
  }
});
