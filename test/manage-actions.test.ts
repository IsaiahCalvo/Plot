import { describe, expect, it } from "vitest";
import { applyAction, createProject, encodeUnderlayBytes, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { createHistory, historyLabel } from "../src/document/history.ts";
import { boxInside, markerBox, reachOf } from "../src/document/frame-hold.ts";
import { makePng } from "./underlay-fixtures.ts";
import { DROP_DEFAULT_NOTES } from "./bare-sheet.ts";

function run(document: PlotDocument, ...actions: PlotAction[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

function planSheet(): PlotDocument {
  const png = makePng({ width: 48, height: 32, r: 30, g: 90, b: 160 });
  return run(
    createProject({ name: "Completeness" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "placeUnderlay", sheetId: "B1", fileName: "plan.png", mimeType: "image/png", bytesBase64: encodeUnderlayBytes(png), sourceWidth: 48, sourceHeight: 32 },
  );
}

const sheet = (document: PlotDocument) => document.sections[1]!.sheets[0]!;

/** Apply, record, undo, redo: the step must round-trip through the history. */
function roundTrip(before: PlotDocument, action: PlotAction): { after: PlotDocument; undone: PlotDocument; redone: PlotDocument } {
  const history = createHistory();
  history.reset(before);
  const after = applyAction({ document: before, action });
  history.checkpoint({ document: after, label: historyLabel(action) ?? action.type });
  const undone = history.undo()!.document;
  const redone = history.redo()!.document;
  return { after, undone, redone };
}

describe("completeness: things come back off a Sheet in one undo step", () => {
  it("removes the Underlay and keeps the Drawing Scale", () => {
    const before = planSheet();
    const { after, undone, redone } = roundTrip(before, { type: "removeUnderlay", sheetId: "B1" });
    expect(sheet(after).viewport.underlay).toBeNull();
    expect(sheet(after).viewport.drawingScale).toBe(sheet(before).viewport.drawingScale);
    expect(sheet(undone).viewport.underlay).not.toBeNull();
    expect(sheet(redone).viewport.underlay).toBeNull();
    expect(historyLabel({ type: "removeUnderlay", sheetId: "B1" })).toBe("Remove the Underlay");
  });

  it("deletes a View and removes a placed schedule", () => {
    const before = run(planSheet(), { type: "drawView", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 8, yIn: 6 } }, { type: "placeSheetTable", sheetId: "B1", kind: "camera" });
    const viewId = sheet(before).views[0]!.id;
    const gone = run(before, { type: "deleteView", sheetId: "B1", viewId }, { type: "removeSheetTable", sheetId: "B1" });
    expect(sheet(gone).views).toHaveLength(0);
    expect(sheet(gone).sheetTable).toBeNull();
    expect(() => run(gone, { type: "deleteView", sheetId: "B1", viewId })).toThrow(/View/);
  });

  it("deletes the Notes frame with its Markers, and undo brings both back", () => {
    let doc = run(planSheet(), DROP_DEFAULT_NOTES(), { type: "addNotes", sheetId: "B1" });
    const noteId = sheet(doc).notes!.notes[0]!.id;
    doc = run(doc, { type: "addMarker", sheetId: "B1", noteId, xIn: 3, yIn: 3 }, { type: "addMarker", sheetId: "B1", noteId, xIn: 4, yIn: 3 });
    const { after, undone } = roundTrip(doc, { type: "removeNotes", sheetId: "B1" });
    expect(sheet(after).notes).toBeNull();
    expect(sheet(after).markers).toHaveLength(0);
    expect(sheet(undone).markers).toHaveLength(2);
    expect(sheet(undone).notes?.notes).toHaveLength(1);
  });
});

describe("completeness: Markers move and duplicate", () => {
  it("moves one Marker by a delta, past the frame too, held only at the canvas's reach", () => {
    let doc = run(planSheet(), DROP_DEFAULT_NOTES(), { type: "addNotes", sheetId: "B1" });
    const noteId = sheet(doc).notes!.notes[0]!.id;
    doc = run(doc, { type: "addMarker", sheetId: "B1", noteId, xIn: 3, yIn: 3, puff: true });
    const markerId = sheet(doc).markers[0]!.id;
    const moved = run(doc, { type: "moveMarker", sheetId: "B1", markerId, dxIn: 1.5, dyIn: -0.5 });
    expect(sheet(moved).markers[0]).toMatchObject({ xIn: 4.5, yIn: 2.5, puff: true, noteId });
    // Past the frame is still the canvas (Nov 10 2026): the frame crops it, nothing holds it.
    const past = run(doc, { type: "moveMarker", sheetId: "B1", markerId, dxIn: -9, dyIn: -9 });
    expect(sheet(past).markers[0]).toMatchObject({ xIn: -6, yIn: -6 });
    const far = run(doc, { type: "moveMarker", sheetId: "B1", markerId, dxIn: -99999, dyIn: -99999 });
    expect(boxInside(markerBox(sheet(far).markers[0]!), reachOf(sheet(far)))).toBe(true);
    const copied = run(doc, { type: "duplicateMarker", sheetId: "B1", markerId, dxIn: 0.25, dyIn: 0.25, id: "copy" });
    expect(sheet(copied).markers).toHaveLength(2);
    expect(sheet(copied).markers[1]).toMatchObject({ id: "copy", noteId, puff: true, xIn: 3.25, yIn: 3.25 });
  });
});

describe("completeness: a revision row can be deleted", () => {
  it("moves the rows below up and keeps five rows", () => {
    const edit = (row: number, value: string): PlotAction => ({ type: "editTitleBlockField", sheetId: "B1", edit: { field: "revision", row, column: "description", value } });
    const doc = run(planSheet(), edit(0, "First issue"), edit(1, "Added cameras"), edit(2, "Moved WAP"));
    const { after, undone } = roundTrip(doc, { type: "deleteRevisionRow", sheetId: "B1", row: 1 });
    const rows = sheet(after).titleBlock.revisions;
    expect(rows).toHaveLength(5);
    expect(rows.map((row) => row.description)).toEqual(["First issue", "Moved WAP", "", "", ""]);
    expect(sheet(undone).titleBlock.revisions[1]!.description).toBe("Added cameras");
    expect(() => run(doc, { type: "deleteRevisionRow", sheetId: "B1", row: 7 })).toThrow(/revision row/);
  });
});

describe("completeness: a schedule row deletes its Device", () => {
  it("offers Delete Device… under Show on plan and names the row's Device", async () => {
    const { scheduleContextItems } = await import("../src/sheet/schedule-link.ts");
    const deleted: string[] = [];
    const target = {} as Parameters<typeof scheduleContextItems>[0]["target"];
    const items = scheduleContextItems({ deviceId: "dev-1", target, onShow: () => undefined, onDelete: (id) => deleted.push(id) });
    const titles = items.map((item) => item.title);
    expect(titles.slice(0, 2)).toEqual(["Show on plan", "Delete Device…"]);
    items[1]!.onclick?.();
    expect(deleted).toEqual(["dev-1"]);
    const blank = scheduleContextItems({ deviceId: null, target, onShow: () => undefined, onDelete: () => undefined });
    expect(blank.map((item) => item.title)).not.toContain("Delete Device…");
  });
});

describe("completeness: a Schedule column hides and comes back", () => {
  it("keeps Tag, remembers per Schedule, and shows all again", async () => {
    const { headerMenuItems, hiddenColumns, setColumnHidden, showAllColumns } = await import("../src/sheet/schedule-columns.ts");
    const memory = new Map<string, string>();
    const store = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => void memory.set(key, value) };
    expect(setColumnHidden("camera", "model", true, store)).toEqual(["model"]);
    expect(setColumnHidden("camera", "tag", true, store)).toEqual(["model"]);
    expect(hiddenColumns("door", store)).toEqual([]);
    const hidden: string[] = [];
    const rows = headerMenuItems({ kind: "camera", column: { key: "location", title: "Location" }, onHide: (key) => hidden.push(key), onShowAll: () => undefined, store });
    expect(rows.map((row) => row.title)).toEqual(["Hide Location", "Show all columns (1 hidden)"]);
    rows[0]!.onclick?.();
    expect(hidden).toEqual(["location"]);
    const tag = headerMenuItems({ kind: "camera", column: { key: "tag", title: "Tag" }, onHide: () => undefined, onShowAll: () => undefined, store });
    expect(tag[0]).toMatchObject({ disabled: true });
    showAllColumns("camera", store);
    expect(hiddenColumns("camera", store)).toEqual([]);
  });
});

describe("completeness: an Unplaced Device goes onto the plan", () => {
  it("keeps its tag and lands at the Project symbol size", () => {
    const doc = run(planSheet(), { type: "createUnplacedDevice", blockId: "block-c", buildingFloor: 1 });
    const device = doc.devices.find((item) => item.placement.kind === "unplaced")!;
    const { after, undone } = roundTrip(doc, { type: "placeUnplacedDevice", sheetId: "B1", deviceId: device.id, xIn: 5, yIn: 4 });
    const placed = after.devices.find((item) => item.id === device.id)!;
    expect(placed.name).toBe(device.name);
    expect(placed.placement).toMatchObject({ kind: "placed", sheetId: "B1", xIn: 5, yIn: 4, widthIn: 0.375, heightIn: 0.375 });
    expect(undone.devices.find((item) => item.id === device.id)!.placement.kind).toBe("unplaced");
    expect(() => run(after, { type: "placeUnplacedDevice", sheetId: "B1", deviceId: device.id, xIn: 5, yIn: 4 })).toThrow(/already on a Sheet/);
  });
});
