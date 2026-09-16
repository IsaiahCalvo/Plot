import { describe, expect, it, vi } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import {
  applyBatchWithHistory,
  applyWithHistory,
  createHistory,
  isRedoKeyEvent,
  isTextEntryTarget,
  isUndoKeyEvent,
} from "../src/document/history.ts";

function project(name = "Boogie Bakery") {
  return createProject({ name });
}

function withSheet(name: string) {
  return applyAction({
    document: project(),
    action: { type: "createSheet", section: "B", name },
  });
}

describe("history spine", () => {
  it("starts with nothing to undo and nothing to redo", () => {
    const history = createHistory();
    history.reset(project());
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(false);
    expect(history.undoLabel()).toBeNull();
    expect(history.depth()).toEqual({ past: 0, future: 0 });
  });

  it("undoes one checkpoint and names the step it took back", () => {
    const history = createHistory();
    const start = project();
    history.reset(start);
    const named = applyWithHistory({
      history,
      document: start,
      action: { type: "renameProject", name: "Woodland Library" },
      label: "Rename Project",
    });
    expect(named.project.name).toBe("Woodland Library");
    expect(history.canUndo()).toBe(true);
    expect(history.undoLabel()).toBe("Rename Project");

    const undone = history.undo();
    expect(undone?.label).toBe("Rename Project");
    expect(undone?.document.project.name).toBe("Boogie Bakery");
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(true);
    expect(history.redoLabel()).toBe("Rename Project");

    const redone = history.redo();
    expect(redone?.document.project.name).toBe("Woodland Library");
    expect(history.canRedo()).toBe(false);
  });

  it("treats one gesture as one step: skipped live frames create no checkpoint", () => {
    const history = createHistory();
    const start = withSheet("Sheet B1");
    history.reset(start);

    // 400 live drag frames write the document and push nothing.
    let live = start;
    for (let frame = 0; frame < 400; frame += 1) {
      live = applyWithHistory({
        history,
        document: live,
        action: { type: "renameProject", name: `Drag ${frame}` },
        label: "Move Device C-1-04",
        policy: "skip",
      });
    }
    expect(history.depth()).toEqual({ past: 0, future: 0 });

    // The pointerup commit is the only checkpoint.
    const committed = applyWithHistory({
      history,
      document: live,
      action: { type: "renameProject", name: "Woodland Library" },
      label: "Move Device C-1-04",
    });
    expect(committed.project.name).toBe("Woodland Library");
    expect(history.depth()).toEqual({ past: 1, future: 0 });

    // One Ctrl+Z lands on the pre-gesture document, not on a mid-drag frame.
    const undone = history.undo();
    expect(undone?.document.project.name).toBe("Boogie Bakery");
    expect(history.canUndo()).toBe(false);
  });

  it("routes a batch through a single checkpoint", () => {
    const history = createHistory();
    const start = project();
    history.reset(start);
    const after = applyBatchWithHistory({
      history,
      document: start,
      actions: [
        { type: "createSheet", section: "B", name: "Sheet B1" },
        { type: "createSheet", section: "B", name: "Sheet B2" },
      ],
      label: "Delete 3 Devices and 1 Shape",
    });
    expect(after.sections[1]?.sheets).toHaveLength(2);
    expect(history.depth()).toEqual({ past: 1, future: 0 });
    expect(history.undo()?.document.sections[1]?.sheets ?? []).toHaveLength(0);
  });

  it("drops the redo stack once he does something new after an undo", () => {
    const history = createHistory();
    const start = project();
    history.reset(start);
    const first = applyWithHistory({ history, document: start, action: { type: "renameProject", name: "One" }, label: "One" });
    history.undo();
    expect(history.canRedo()).toBe(true);
    applyWithHistory({ history, document: start, action: { type: "renameProject", name: "Two" }, label: "Two" });
    expect(history.canRedo()).toBe(false);
    expect(first.project.name).toBe("One");
  });

  it("caps the stack and still leaves the oldest state reachable", () => {
    const history = createHistory({ limit: 3 });
    let document = project();
    history.reset(document);
    for (const name of ["One", "Two", "Three", "Four", "Five"]) {
      document = applyWithHistory({ history, document, action: { type: "renameProject", name }, label: name });
    }
    expect(history.depth().past).toBe(3);
    let last: string | undefined;
    while (history.canUndo()) {
      last = history.undo()?.document.project.name;
    }
    expect(last).toBe("Two");
  });

  it("tells listeners when the buttons should change", () => {
    const history = createHistory();
    const listener = vi.fn();
    const stop = history.onChange(listener);
    const start = project();
    history.reset(start);
    expect(listener).toHaveBeenCalledTimes(1);
    applyWithHistory({ history, document: start, action: { type: "renameProject", name: "One" }, label: "One" });
    expect(listener).toHaveBeenCalledTimes(2);
    // A skipped live frame is not a change the toolbar cares about.
    applyWithHistory({ history, document: start, action: { type: "renameProject", name: "Two" }, label: "Two", policy: "skip" });
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    history.undo();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe("history hotkeys", () => {
  const key = (init: { key: string; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean }) => ({
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    ...init,
  });

  it("matches Ctrl+Z for undo", () => {
    expect(isUndoKeyEvent(key({ key: "z", ctrlKey: true }))).toBe(true);
    expect(isUndoKeyEvent(key({ key: "Z", metaKey: true }))).toBe(true);
    expect(isUndoKeyEvent(key({ key: "z", ctrlKey: true, shiftKey: true }))).toBe(false);
    expect(isUndoKeyEvent(key({ key: "z" }))).toBe(false);
  });

  it("matches Ctrl+Shift+Z and Ctrl+Y for redo", () => {
    expect(isRedoKeyEvent(key({ key: "z", ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(isRedoKeyEvent(key({ key: "y", ctrlKey: true }))).toBe(true);
    expect(isRedoKeyEvent(key({ key: "z", ctrlKey: true }))).toBe(false);
    expect(isRedoKeyEvent(key({ key: "y" }))).toBe(false);
  });
});

describe("text entry guard", () => {
  const node = (tagName: string, editableAncestor: boolean) => ({
    tagName,
    closest: () => (editableAncestor ? { tagName: "DIV" } : null),
  });

  it("leaves Ctrl+Z to the browser inside a field", () => {
    expect(isTextEntryTarget(node("INPUT", false))).toBe(true);
    expect(isTextEntryTarget(node("TEXTAREA", false))).toBe(true);
    expect(isTextEntryTarget(node("SELECT", false))).toBe(true);
    // A title-block field is a contenteditable span inside the printed strip.
    expect(isTextEntryTarget(node("SPAN", true))).toBe(true);
    expect(isTextEntryTarget(node("BUTTON", false))).toBe(false);
    expect(isTextEntryTarget(null)).toBe(false);
  });
});
