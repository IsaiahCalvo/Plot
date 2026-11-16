import { describe, expect, it } from "vitest";
import { applyAction, createProject, scheduleRowsOf } from "../src/document/index.ts";
import { createHistory } from "../src/document/history.ts";
import { patchingRowsOf } from "../src/document/patching.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { actionsForEdits, gridViewOf, planGridPaste, splitClipboardBlock } from "../src/sheet/schedule-grid-map.ts";
import { commitGridEdits, keepScheduleOpen, pasteGridActions } from "../src/sheet/schedule-grid-commit.ts";

function cameras(count: number): PlotDocument {
  let document = applyAction({
    document: createProject({ name: "Grid Job" }),
    action: { type: "createSheet", section: "B", buildingFloor: 1 },
  });
  for (let i = 0; i < count; i += 1) {
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3 + i, yIn: 3 } });
  }
  return applyAction({ document, action: { type: "openSchedule", kind: "camera" } });
}

function ipDevices(): PlotDocument {
  let document = cameras(2);
  document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-d", xIn: 9, yIn: 3 } });
  return applyAction({ document, action: { type: "openSchedule", kind: "patching" } });
}

describe("Schedule grid paste", () => {
  it("splits Excel's clipboard into rows and tab cells, dropping the trailing newline", () => {
    expect(splitClipboardBlock("a\tb\r\nc\td\r\n")).toEqual([["a", "b"], ["c", "d"]]);
    expect(splitClipboardBlock("one")).toEqual([["one"]]);
  });

  it("lands a bare 3x4 Patching block cell for cell from the anchor and skips the read-only Sheet", () => {
    const document = ipDevices();
    const view = gridViewOf(document, "patching");
    expect(view.cells.map((row) => row[0])).toEqual(["C-1-01", "C-1-02"]);
    const text = "Lobby\tB9\tRoom 1\tSW-1\t12\nHall\tB9\tRoom 2\tSW-1\t13\nNorth\tB9\tRoom 3\tSW-2\t1\n";
    const plan = planGridPaste({ view, text, anchor: { row: 0, col: 1 } });
    expect(plan.header).toBe(false);
    expect(plan.renames).toEqual([]);
    // The third row is past the last Device and has no Tag: it cannot be matched.
    expect(plan.skipped).toBe(1);
    // Rows over existing Devices are his own typing: grid edits, not an Excel apply.
    expect(plan.patchingRows).toHaveLength(0);
    expect(plan.edits.filter((edit) => edit.deviceId === view.ids[0]).map((edit) => [edit.key, edit.value])).toEqual([
      ["description", "Lobby"], ["location", "Room 1"], ["switch", "SW-1"], ["switchPort", "12"],
    ]);
    const history = createHistory();
    history.reset(document);
    const applied = commitGridEdits({ document, actions: actionsForEdits(view, plan.edits), history });
    expect(history.undoLabel()).toBe("Edit 8 schedule cells");
    expect(patchingRowsOf(applied).map((row) => [row.tag, row.description, row.switch, row.switchPort])).toEqual([
      ["C-1-01", "Lobby", "SW-1", "12"],
      ["C-1-02", "Hall", "SW-1", "13"],
    ]);
    expect(applied.devices.map((device) => device.placement)).toEqual(document.devices.map((device) => device.placement));
  });

  it("treats a block with a Tag header as an Excel table matched by Tag, making new rows Unplaced", () => {
    const document = cameras(1);
    const view = gridViewOf(document, "camera");
    const text = "Tag\tType\tSheet\tDescription\nC-1-01\tC\tB1\tLobby\nC-1-07\tC\t\tSpare\n";
    const plan = planGridPaste({ view, text, anchor: { row: 0, col: 3 } });
    expect(plan.header).toBe(true);
    expect(plan.scheduleRows.map((row) => row.tag)).toEqual(["C-1-01", "C-1-07"]);
    const applied = applyAction({ document, action: { type: "applyScheduleExcel", kind: "camera", rows: plan.scheduleRows } });
    const rows = scheduleRowsOf(applied, "camera");
    expect(rows.map((row) => [row.tag, row.description, row.unplaced])).toEqual([
      ["C-1-01", "Lobby", false],
      ["C-1-07", "Spare", true],
    ]);
  });

  it("renames a Device when a Tag cell is pasted over, then applies the row under the new Tag", () => {
    const document = cameras(2);
    const view = gridViewOf(document, "camera");
    // The grid leads with the printed Camera Schedule's columns (2026-11-16): Block Name, Floor, Location, Camera Type, Block Description.
    const plan = planGridPaste({ view, text: "C-1-20\t7\t\tPTZ\tDock", anchor: { row: 1, col: 0 } });
    expect(plan.renames).toEqual([{ deviceId: view.ids[1], from: "C-1-02", to: "C-1-20" }]);
    // Floor and Camera Type are Plot's, so the pasted 7 and PTZ do not land.
    expect(plan.scheduleRows).toEqual([]);
    expect(plan.edits.map((edit) => edit.key)).toEqual(["location", "description"]);
    const history = createHistory();
    history.reset(document);
    const applied = commitGridEdits({ document, actions: pasteGridActions(gridViewOf(document, "camera"), plan), history });
    expect(scheduleRowsOf(applied, "camera").map((row) => [row.tag, row.description])).toEqual([
      ["C-1-01", ""],
      ["C-1-20", "Dock"],
    ]);
    // The renamed Tag and the cells beside it are one step: one Ctrl+Z takes both back.
    const back = history.undo();
    expect(back && scheduleRowsOf(back.document, "camera").map((row) => [row.tag, row.description])).toEqual(scheduleRowsOf(document, "camera").map((row) => [row.tag, row.description]));
  });
});

describe("Schedule grid undo wiring", () => {
  it("writes one checkpoint for a multi-cell gesture and one Ctrl+Z takes it all back", () => {
    const document = cameras(3);
    const history = createHistory();
    history.reset(document);
    const view = gridViewOf(document, "camera");
    const actions = actionsForEdits(view, view.ids.map((deviceId) => ({ deviceId, key: "description" as const, value: "Fill" })));
    expect(actions).toHaveLength(3);
    const edited = commitGridEdits({ document, actions, history });
    expect(scheduleRowsOf(edited, "camera").every((row) => row.description === "Fill")).toBe(true);
    expect(history.undoLabel()).toBe("Edit 3 schedule cells");
    const step = history.undo();
    expect(step && scheduleRowsOf(step.document, "camera").every((row) => row.description === "")).toBe(true);
    expect(history.canUndo()).toBe(false);
  });

  it("drops edits that change nothing and ignores read-only columns", () => {
    const document = cameras(1);
    const view = gridViewOf(document, "camera");
    const deviceId = view.ids[0] ?? "";
    expect(actionsForEdits(view, [{ deviceId, key: "description", value: "" }])).toEqual([]);
    expect(actionsForEdits(view, [{ deviceId, key: "sheet", value: "B9" }])).toEqual([]);
  });

  it("renames a Device from its Tag cell so the plan label changes, and undo restores it", () => {
    const document = cameras(2);
    const history = createHistory();
    history.reset(document);
    const view = gridViewOf(document, "camera");
    const deviceId = view.ids[0] ?? "";
    const actions = actionsForEdits(view, [{ deviceId, key: "tag", value: " C-LOBBY " }]);
    const renamed = commitGridEdits({ document, actions, history });
    expect(renamed.devices.find((device) => device.id === deviceId)?.name).toBe("C-LOBBY");
    expect(history.undoLabel()).toBe("Rename Block C-LOBBY");
    expect(() =>
      commitGridEdits({ document: renamed, history, actions: actionsForEdits(gridViewOf(renamed, "camera"), [{ deviceId, key: "tag", value: "C-1-02" }]) }),
    ).toThrow(/already a Block/);
    expect(() => commitGridEdits({ document: renamed, history, actions: [{ type: "editScheduleField", deviceId, field: "tag", value: "" }] })).toThrow(/Type a Tag/);
    const back = history.undo();
    expect(back?.document.devices.find((device) => device.id === deviceId)?.name).toBe("C-1-01");
  });

  it("keeps the open Schedule open across undo", () => {
    const closed = { ...cameras(1), scheduleView: null };
    const open = cameras(1);
    expect(keepScheduleOpen(closed, open).scheduleView).toBe("camera");
  });
});
