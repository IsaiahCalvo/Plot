import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";
import { headlessNotesSpot } from "../src/agent/notes-settle-cli.ts";
import { notesSpotsForSet, rememberNotesSettled, unsettledNotes } from "../src/sheet/notes-settle-set.ts";
import { renderScheduleHtml } from "../src/sheet/schedule-ui.ts";

/**
 * KAL-1016: the desk moves untouched notes to blank paper on the Page it shows. A set exported before every Page was
 * opened printed the other Pages' notes over their Blocks. Every way out now settles them first.
 */
const b1 = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;

/** A job whose B01 has a Block under the notes' first corner. */
function crowded(): PlotDocument {
  const doc = newProjectDocument({ name: "School", firstPlan: true });
  const frame = b1(doc).notes!;
  const view = viewportBoxInches(b1(doc));
  let next = doc;
  for (let i = 0; i < 4; i += 1) {
    next = applyAction({ document: next, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: frame.xIn - view.x + 1 + i * 1.4, yIn: frame.yIn - view.y + 0.6 } });
  }
  return next;
}

describe("notes on Pages nobody opened", () => {
  it("leave the corner their Blocks stand in, to the same spot the command line picks", async () => {
    const doc = crowded();
    expect(b1(doc).notes!.placed).toBe(false);
    const found = (await notesSpotsForSet(doc)).find((one) => one.sheetId === "B1");
    expect(found).toBeTruthy();
    expect(found!.spot).toEqual(await headlessNotesSpot(doc, b1(doc)));
  });

  it("stay where he put them, and are not looked at twice", async () => {
    const doc = crowded();
    const moved = applyAction({ document: doc, action: { type: "moveNotes", sheetId: "B1", xIn: 5, yIn: 5 } });
    expect(unsettledNotes(moved).map((sheet) => sheet.id)).not.toContain("B1");
    expect(unsettledNotes(doc).map((sheet) => sheet.id)).toContain("B1");
    rememberNotesSettled(doc);
    expect(unsettledNotes(doc)).toEqual([]);
  });

  it("settle before every way out of the browser", () => {
    const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    for (const name of ["downloadHomeDocuments", "confirmPrint", "draftOf", "withPrintedRooms", "packKvjob"]) {
      const at = main.indexOf(`async function ${name}(`);
      expect(at, name).toBeGreaterThan(0);
      expect(main.slice(at, main.indexOf("\n}\n", at)), name).toContain("withNotesSettled(");
    }
  });
});

it("the site's Patching Schedule has no row for a job Excel it doesn't keep", () => {
  const document = newProjectDocument({ name: "School", firstPlan: true });
  const html = (hosted: boolean) => renderScheduleHtml({ document, kind: "patching", selectedDeviceId: null, hosted });
  expect(html(false)).toContain("data-apply-job-patching");
  expect(html(true)).not.toContain("data-apply-job-patching");
});
