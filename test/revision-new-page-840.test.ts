import { describe, expect, it } from "vitest";
import { newRiserPagesInIssue, type PlotDocument } from "../src/document/model.ts";
import type { SetIssue } from "../src/document/front-matter.ts";

/**
 * #840: a schedule page Plot adds goes out in the newest revision (newRiserPagesInIssue). A new third
 * cable page took G06, the number the Bill of Materials had when the revision went out, so it counted as
 * "already in" the revision and never joined its pages; when the next drop moved the camera table off
 * G06, the revision lost G06. Held drops settled once took the new pages before the revision followed
 * the renumbering, and lost G06 and G07. These pin both halves; quick-edit-late-pages has the 70 drops.
 */
const page = (id: string, key: string) => ({ id, name: id, generated: { recipe: "schedule", key } });
const sections = (sheets: ReturnType<typeof page>[]) => [{ id: "g", name: "Schedules", sheets }] as unknown as PlotDocument["sections"];
const issue = (sheetIds: string[], pageKeys: string[]): SetIssue => ({ id: "r0", number: "0", date: "", description: "", basis: "", by: "", sheetIds, pageKeys }) as SetIssue;

describe("#840: a new page joins the newest revision by what it shows, not by its number", () => {
  const before = sections([page("G4", "schedule:cable:1"), page("G5", "schedule:cable:2"), page("G6", "schedule:bom:1"), page("G7", "schedule:wifi:1")]);
  const now = sections([page("G4", "schedule:cable:1"), page("G5", "schedule:cable:2"), page("G6", "schedule:cable:3"), page("G7", "schedule:bom:1"), page("G8", "schedule:wifi:1")]);

  it("records a new page on a number the revision already lists as one of its pages", () => {
    // The revision has followed the renumbering, and still lists G06 for a table that rode onto it.
    const followed = issue(["G4", "G5", "G6", "G7", "G8"], ["schedule|schedule:cable:1", "schedule|schedule:cable:2", "schedule|schedule:bom:1", "schedule|schedule:wifi:1"]);
    const after = newRiserPagesInIssue(before, { sections: now, issues: [followed] });
    expect(after.issues[0]!.sheetIds).toEqual(["G4", "G5", "G6", "G7", "G8"]);
    expect(after.issues[0]!.pageKeys).toContain("schedule|schedule:cable:3");
  });

  it("leaves a page the revision already records as it is", () => {
    const keyed = issue(["G4", "G5", "G6", "G7", "G8"], ["schedule|schedule:cable:1", "schedule|schedule:cable:2", "schedule|schedule:cable:3", "schedule|schedule:bom:1", "schedule|schedule:wifi:1"]);
    const doc = { sections: now, issues: [keyed] };
    expect(newRiserPagesInIssue(before, doc)).toBe(doc);
  });
});
