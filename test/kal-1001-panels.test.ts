import { beforeEach, describe, expect, it } from "vitest";
import { activityOf, ACTIVITY_MAX, mergeActivity, parseActivity, pastStep, type ActivityEvent } from "../src/document/activity.ts";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets, findSheet } from "../src/document/sheet.ts";
import type { Shape } from "../src/document/shapes.ts";
import { filterActivity, foldActivity } from "../src/sheet/activity-feed.ts";
import { filterMarkRows, groupMarkRows, markRows, markWord } from "../src/sheet/markups-panel.ts";
import { canPastePage, clipPage, pasteCopySteps, pastePage } from "../src/sheet/page-clipboard.ts";
import { pagePictureHtml, pagePicturesOn, setPagePictures } from "../src/sheet/page-pictures.ts";
import { sheetHost, type SheetHostApi } from "../src/sheet/sheet-manage.ts";
import { selection } from "../src/shell/contracts.ts";
import { propsTitleOf } from "../src/shell/props-title.ts";

/** Survey's side panels in Plot (KAL-1001): History, Annotations, Pages and the Properties title. */
const fresh = (): PlotDocument => newProjectDocument({ name: "Maple" });
const run = (doc: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((document, action) => applyAction({ document, action }), doc);
const planOf = (doc: PlotDocument): string => allSheets(doc).find((sheet) => sheet.id.startsWith("B"))!.id;
const rect = (sheetId: string, x: number): PlotAction => ({ type: "drawRectangle", sheetId, a: { xIn: x, yIn: 5 }, b: { xIn: x + 1, yIn: 6 } }) as PlotAction;
const text = (sheetId: string, words: string): PlotAction => ({ type: "drawText", sheetId, origin: { xIn: 5, yIn: 8 }, widthIn: 4, heightIn: 1, text: words }) as PlotAction;

function line(before: PlotDocument, after: PlotDocument, label: string, did: "step" | "undo" | "redo" = "step"): ActivityEvent {
  return activityOf({ before, after, label, did, by: "Sam", at: 1000, sheetId: null, id: "e1", wordOf: markWord });
}

describe("History says who changed what", () => {
  const start = fresh();
  const at = planOf(start);
  const one = run(start, rect(at, 5));
  const mark = findSheet(one, at)!.shapes[0]!;

  it("names a mark that was added, deleted and brought back, in Survey's words", () => {
    expect(line(start, one, "Draw Rectangle")).toMatchObject({ kind: "created", verb: "added", noun: "a rectangle", mark: "Rectangle", sheetId: at, by: "Sam", markIds: [mark.id] });
    const deleted = line(one, start, "Delete Rectangle");
    expect(deleted).toMatchObject({ kind: "deleted", verb: "deleted", noun: "a rectangle" });
    expect(deleted.gone).toEqual([mark]);
    expect(line(start, one, "Restore Annotation")).toMatchObject({ kind: "restored", verb: "restored" });
  });

  it("writes an undo as its own line", () => {
    expect(line(start, one, "Draw Rectangle", "undo")).toMatchObject({ kind: "undo", verb: "undid adding", noun: "a rectangle" });
    expect(line(start, one, "Draw Rectangle", "undo")).not.toHaveProperty("gone");
  });

  it("counts many marks, and knows a move, a lock and a new color", () => {
    const two = run(one, rect(at, 8));
    const change = (more: (shape: Shape) => Shape): PlotDocument => ({ ...two, sections: two.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id === at ? { ...sheet, shapes: sheet.shapes.map(more) } : sheet)) })) });
    expect(line(two, change((shape) => ({ ...shape, geom: { ...shape.geom } }) as Shape), "Move 2 Annotations")).toMatchObject({ kind: "moved", noun: "2 annotations" });
    expect(line(two, change((shape) => ({ ...shape, locked: true })), "Lock")).toMatchObject({ kind: "locked" });
    expect(line(two, change((shape) => ({ ...shape, stroke: { ...shape.stroke, color: "#00ff00" } })), "Change color")).toMatchObject({ kind: "recolored", verb: "changed the look of" });
  });

  it("reads any other step from its own name", () => {
    expect(pastStep("Rename Project")).toEqual({ verb: "renamed", noun: "Project" });
    expect(pastStep("Split Location")).toEqual({ verb: "split", noun: "Location" });
    expect(pastStep("Copy Page")).toEqual({ verb: "copied", noun: "Page" });
    expect(pastStep("Snap to grid")).toEqual({ verb: "snapped", noun: "to grid" });
    expect(pastStep("North arrow")).toEqual({ verb: "changed", noun: "North arrow" });
  });

  it("joins two people's lines in time order, each once, and keeps the newest", () => {
    const event = (id: string, time: number): ActivityEvent => ({ id, at: time, kind: "edited", verb: "edited", noun: "x" });
    const merged = mergeActivity([event("a", 1), event("c", 3)], [event("b", 2), event("c", 3)]);
    expect(merged.map((one) => one.id)).toEqual(["a", "b", "c"]);
    const many = Array.from({ length: ACTIVITY_MAX + 5 }, (_, i) => event(`m${i}`, i));
    expect(mergeActivity(many.slice(0, 5), many.slice(5))).toHaveLength(ACTIVITY_MAX);
    expect(mergeActivity(many.slice(0, 5), many.slice(5))[0]!.id).toBe("m5");
  });

  it("stays in the job file, and a damaged line never stops a job from opening", () => {
    const saved = parsePlot(serializePlot({ ...one, activity: [line(start, one, "Draw Rectangle")] }));
    expect(saved.activity).toEqual([line(start, one, "Draw Rectangle")]);
    expect(parseActivity([null, { id: "x" }, { id: "y", at: 1, kind: "nope", verb: "v" }, { id: "z", at: 2, kind: "moved", verb: "moved", noun: "a line", gone: [{ bad: 1 }] }])).toEqual({ activity: [{ id: "z", at: 2, kind: "moved", verb: "moved", noun: "a line" }] });
    expect(parseActivity("no")).toEqual({});
  });

  it("folds repeat edits of one mark by one person, newest first, and finds a line by its words", () => {
    const moved = (id: string, time: number, by: string): ActivityEvent => ({ id, at: time, by, kind: "moved", verb: "moved", noun: "a rectangle", markIds: ["s1"], sheetId: "B1" });
    const groups = foldActivity([moved("a", 1, "Sam"), moved("b", 2, "Sam"), moved("c", 3, "Ann")]);
    expect(groups.map((group) => group.events.length)).toEqual([1, 2]);
    const by = { filter: "all", statuses: new Set(), text: "ann rectangle b01" } as unknown as Parameters<typeof filterActivity>[1];
    expect(filterActivity(groups, by).map((group) => group.key)).toEqual(["c"]);
  });
});

describe("Restore puts deleted marks back", () => {
  it("once, and on the Annotations Layer when their own is gone", () => {
    const start = fresh();
    const at = planOf(start);
    const mark = findSheet(run(start, rect(at, 5)), at)!.shapes[0]!;
    const back = run(start, { type: "restoreMarks", sheetId: at, shapes: [{ ...mark, layerId: "layer-gone" }] });
    expect(findSheet(back, at)!.shapes).toMatchObject([{ id: mark.id, layerId: "layer-shapes" }]);
    expect(() => run(back, { type: "restoreMarks", sheetId: at, shapes: [mark] })).toThrow(/already/);
  });
});

describe("the Annotations list covers the whole set", () => {
  const one = fresh();
  const at = planOf(one);
  const start = run(one, { type: "duplicateSheet", sheetId: at, buildingFloor: 2, bringDevices: false } as PlotAction);
  const other = allSheets(start).find((sheet) => sheet.id.startsWith("B") && sheet.id !== at)!.id;
  const doc = run(start, rect(at, 5), rect(at, 8), text(at, "Check the door"), rect(other, 5));
  const rows = markRows(doc);

  it("lists every Page's marks and finds one by kind, words or Page", () => {
    expect(new Set(rows.map((row) => row.sheetId))).toEqual(new Set([at, other]));
    expect(filterMarkRows(rows, { text: "check door" })).toHaveLength(1);
    expect(filterMarkRows(rows, { text: "rectangles" })).toHaveLength(3);
    expect(filterMarkRows(rows, { kinds: new Set(["Text"]) })).toHaveLength(1);
    expect(filterMarkRows(rows, { text: "nothing like this" })).toHaveLength(0);
  });

  it("groups by Page, kind and Layer, and loses none", () => {
    for (const by of ["page", "kind", "layer", "person"] as const) expect(groupMarkRows(rows, by).flatMap((group) => group.rows), by).toHaveLength(rows.length);
    expect(groupMarkRows(rows, "page").every((group) => group.label.startsWith("Page "))).toBe(true);
    expect(groupMarkRows(rows, "kind").map((group) => group.label)).toContain("Rectangles");
  });
});

describe("the Properties title", () => {
  const start = fresh();
  const at = planOf(start);
  const doc = run(start, rect(at, 5), rect(at, 8), text(at, "Hi"));
  const sheet = findSheet(doc, at)!;
  const pick = (ids: readonly string[]) => {
    selection.set(ids.length === 0 ? null : ({ kind: "multi", items: ids.map((id) => ({ kind: "shape", id })) } as never));
    return propsTitleOf({ ...doc, selection: { kind: "none" } as never }, sheet);
  };

  it("counts what is picked and names its kind", () => {
    const [first, second, words] = sheet.shapes.map((shape) => shape.id);
    expect(pick([first!, second!])).toMatchObject({ title: "2 annotations selected", lines: ["Rectangle"], picked: true });
    expect(pick([first!, words!])).toMatchObject({ title: "2 annotations selected", lines: ["Different kinds"] });
    selection.set(null);
  });

  it("is the open Page with nothing picked", () => {
    selection.set(null);
    expect(propsTitleOf({ ...doc, selection: { kind: "none" } as never }, sheet)).toMatchObject({ title: `B01 ${sheet.name}`.trim(), picked: false });
    expect(propsTitleOf({ ...doc, selection: { kind: "none" } as never }, null).title).toBe("No Page open");
  });
});

describe("Cut, Copy and Paste for a Page", () => {
  let doc: PlotDocument;
  let ran: PlotAction[][];
  beforeEach(() => {
    doc = fresh();
    ran = [];
    sheetHost.provide({
      document: () => doc,
      say: () => undefined,
      run: (actions: PlotAction[]) => {
        ran.push(actions);
        doc = run(doc, ...actions);
        return true;
      },
    } as unknown as SheetHostApi);
  });

  it("pastes a copy right below the Page he picked, with its marks", () => {
    const at = planOf(doc);
    doc = run(doc, rect(at, 5));
    const count = allSheets(doc).length;
    clipPage("copy", at);
    expect(canPastePage(doc, at)).toBe(true);
    pastePage(at, "below");
    expect(allSheets(doc)).toHaveLength(count + 1);
    const section = doc.sections.find((one) => one.letter === "B")!;
    expect(section.sheets[1]!.shapes).toHaveLength(1);
    // One step: one Undo takes the whole paste back.
    expect(ran).toHaveLength(1);
  });

  it("a cut Page can't land on itself, and a copy goes to the right place in a Section", () => {
    const at = planOf(doc);
    clipPage("cut", at);
    expect(canPastePage(doc, at)).toBe(false);
    const steps = pasteCopySteps(doc, findSheet(doc, at)!, "B", 0)!;
    expect(steps.actions.map((action) => action.type)).toEqual(["duplicateSheet", "moveSheet"]);
  });

  it("another job never gets this one's Page", () => {
    const at = planOf(doc);
    clipPage("copy", at);
    const next = fresh();
    expect(canPastePage({ ...next, project: { ...next.project, id: "other-job" } }, planOf(next))).toBe(false);
  });
});

describe("pictures in the Pages list", () => {
  it("are off until asked for, and a picture has its Page's shape", () => {
    expect(pagePicturesOn()).toBe(false);
    setPagePictures(true);
    expect(pagePicturesOn()).toBe(true);
    const sheet = allSheets(fresh())[0]!;
    const size = /width="(\d+)" height="(\d+)"/.exec(pagePictureHtml(sheet))!;
    expect(Number(size[1]) / Number(size[2])).toBeCloseTo(sheet.template.paper.widthIn / sheet.template.paper.heightIn, 2);
    setPagePictures(false);
  });
});
