// A length typed for one cable row (hub fault list, Nov 10: "the Length cell is gray"): a plan with no scale prints
// blank lengths, and the Device's one Cable length gave every cable of a door the same figure.
import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { tableData } from "../src/document/tables/index.ts";
import { actionsForEdits, gridViewOf } from "../src/sheet/schedule-grid-map.ts";

function job(): PlotDocument {
  const doc = newProjectDocument({ name: "School" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  const reader = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId: "block-cr", xIn: 4, yIn: 5 } });
  return applyAction({ document: reader, action: { type: "dropDevice", sheetId, blockId: "block-pa", xIn: 8, yIn: 5 } });
}

const run = (doc: PlotDocument, ...actions: readonly unknown[]): PlotDocument => actions.reduce<PlotDocument>((now, action) => applyAction({ document: now, action: action as PlotAction }), doc);

function lengths(doc: PlotDocument): Record<string, string> {
  const table = tableData(doc, "cable");
  const at = (header: string) => table.columns.findIndex((column) => column.header === header);
  return Object.fromEntries(table.rows.map((row) => [`${row.cells[at("Cable Tag")]} ${row.cells[at("Cable")]}`, `${row.cells[at("Length")]} / ${row.cells[at("Pathway")]}`]));
}

/** Type into the Length cell of the n-th row of the open Cable Schedule. */
function typeLength(doc: PlotDocument, row: number, value: string): PlotDocument {
  const view = gridViewOf(doc, "cable");
  const key = view.columns.find((column) => column.title === "Length")!.key;
  return run(doc, ...actionsForEdits(view, [{ deviceId: view.ids[row]!, key, value }]));
}

describe("a length typed on one Cable Schedule row", () => {
  it("lands on that cable only, and wins over the Device's one typed length", () => {
    const doc = job();
    const before = lengths(doc);
    const door = Object.keys(before).filter((key) => /\(L\)$/.test(key));
    const rest = Object.keys(before).filter((key) => !door.includes(key));
    expect(door.length).toBe(4);
    expect(rest.length).toBeGreaterThan(0);
    const typed = typeLength(doc, 0, "85");
    const after = lengths(typed);
    // The door's four cables are one composite pull, so they share the length; the other Device's cable does not.
    for (const key of door) expect(after[key]).toBe("85 ft / Typed length");
    for (const key of rest) expect(after[key]).toBe(before[key]);
    // The Device's own one length does not undo the row's.
    const reader = typed.devices.find((device) => device.name === "CR-1-01")!;
    const both = lengths(run(typed, { type: "editScheduleField", deviceId: reader.id, field: "cableLength", value: "40" }));
    for (const key of door) expect(both[key]).toBe("85 ft / Typed length");
  });

  it("shows Length to type in though nothing is measured, and prints no empty column", () => {
    const doc = job();
    expect(setScheduleOf(doc, "cable").columns.some((column) => column.header === "Length")).toBe(false);
    expect(gridViewOf(doc, "cable").columns.some((column) => column.title === "Length" && !column.readOnly)).toBe(true);
    expect(setScheduleOf(typeLength(doc, 0, "85"), "cable").columns.some((column) => column.header === "Length")).toBe(true);
  });

  it("takes 85, 85 ft and 85', and a cleared cell measures again", () => {
    const doc = job();
    const key = Object.keys(lengths(doc))[0]!;
    for (const text of ["85", "85 ft", "85'"]) expect(lengths(typeLength(doc, 0, text))[key]).toBe("85 ft / Typed length");
    expect(lengths(typeLength(typeLength(doc, 0, "85"), 0, ""))).toEqual(lengths(doc));
    expect(typeLength(typeLength(doc, 0, "85"), 0, "").cableRuns?.some((one) => one.lengthFt !== undefined)).toBe(false);
  });

  it("refuses words in plain words", () => {
    expect(() => typeLength(job(), 0, "long")).toThrow("Cable length takes feet, like 85");
  });
});
