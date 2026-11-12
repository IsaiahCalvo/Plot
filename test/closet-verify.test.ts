// A closet whose place is not known yet (Rahway's cabling requests name none): "verify in field".
import { describe, expect, it } from "vitest";
import type { PlotAction, PlotDocument } from "../src/document/index.ts";
import { closetOwnLabel, riserCloset } from "../src/document/closets.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { act } from "./riser-helpers.ts";

/** Two cameras on a plan and one closet no plan shows. */
function job(): PlotDocument {
  let doc = act(newProjectDocument({ name: "School" }), { type: "addCloset", closet: { id: "mdf", name: "MDF", buildingFloor: 1, room: "", building: "" } } as PlotAction);
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  for (const x of [6, 8]) doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-c", xIn: x, yIn: 6 } as PlotAction);
  return doc;
}
const mark = (doc: PlotDocument, on: boolean) => act(doc, { type: "editCloset", closetId: "mdf", patch: { verify: on ? true : undefined } } as PlotAction);
const kinds = (doc: PlotDocument) => setWarnings(doc as never).map((warning) => warning.kind);
const lengths = (doc: PlotDocument) => cableRunsOf(doc as never).map((run) => run.length || (run.tbd ? "TBD" : ""));

describe("a closet marked verify in field", () => {
  it("unmarked, its cables print no length and Issue says so for the Sheet", () => {
    const doc = job();
    expect(lengths(doc)).toEqual(["", ""]);
    expect(kinds(doc)).toContain("noLength");
    expect(kinds(doc)).not.toContain("closetToVerify");
  });

  it("marked, its cables print TBD and Issue says it once for the closet", () => {
    const doc = mark(job(), true);
    expect(lengths(doc)).toEqual(["TBD", "TBD"]);
    expect(kinds(doc)).not.toContain("noLength");
    const said = setWarnings(doc as never).filter((warning) => warning.kind === "closetToVerify");
    expect(said).toHaveLength(1);
    expect(setWarningText(said[0]!)).toMatch(/^MDF is marked verify in field: 2 cables print TBD for length/);
  });

  it("says so on its own riser label, with the room when it has one", () => {
    const doc = mark(job(), true);
    expect(closetOwnLabel(riserCloset(doc.closets![0]!))).toBe("MDF (Verify in field)");
    const roomed = act(doc, { type: "editCloset", closetId: "mdf", patch: { room: "227D" } } as PlotAction);
    expect(closetOwnLabel(riserCloset(roomed.closets![0]!))).toBe("MDF (227D, verify in field)");
    expect(closetOwnLabel(riserCloset(job().closets![0]!))).toBe("MDF");
  });

  it("a length he types still wins over TBD", () => {
    const doc = mark(job(), true);
    const run = doc.cableRuns!.find((one) => one.a.kind === "device")!;
    const typed = act(doc, { type: "setRunLength", runId: run.id, lengthFt: 85 } as PlotAction);
    expect(lengths(typed).sort()).toEqual(["85 ft", "TBD"]);
  });

  it("is saved with the job, and switched off leaves no key behind", () => {
    const doc = mark(job(), true);
    expect(parsePlot(serializePlot(doc)).closets![0]!.verify).toBe(true);
    const off = mark(doc, false);
    expect("verify" in off.closets![0]!).toBe(false);
    expect(lengths(off)).toEqual(["", ""]);
  });

  it("goes when the closet is shown on a plan: its place is known", () => {
    const doc = mark(job(), true);
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    const shown = act(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId, at: { xIn: 3, yIn: 3 } } as PlotAction);
    expect(shown.closets![0]!.verify).toBeUndefined();
    expect(kinds(shown)).not.toContain("closetToVerify");
  });
});
