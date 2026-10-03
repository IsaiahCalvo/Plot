import { afterEach, describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { renderPlacingStackHtml, setPlacing } from "../src/shell/place-bar.ts";
import { splitSlots } from "../src/shell/paint-slots.ts";
import { modalShown } from "../src/shell/modal-trap.ts";

/** Bughunt 3 (docs/ui/build-v4/BUGHUNT-3.md): one test per fix. */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

describe("bughunt 3", () => {
  afterEach(() => {
    delete (globalThis as { document?: unknown }).document;
  });

  it("a Loop drop changes only the place prompt's slot, so the app patches instead of painting in full", () => {
    let doc = newProjectDocument({ name: "Loop" });
    const sheet = () => doc.sections.flatMap((section) => section.sheets).find((item) => item.id === "B1")!;
    setPlacing(doc, sheet(), "block-c");
    const before = splitSlots(renderPlacingStackHtml());
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 5 });
    setPlacing(doc, sheet(), "block-c");
    const after = splitSlots(renderPlacingStackHtml());
    expect(before.slots.get("place-prompt")).toContain("C-1-01");
    expect(after.slots.get("place-prompt")).toContain("C-1-02");
    expect(after.skeleton).toBe(before.skeleton);
    setPlacing(null, null, null);
  });

  it("modalShown is true only while a modal dialog is drawn", () => {
    const shown = { isConnected: true, getClientRects: () => [{}] };
    const hidden = { isConnected: true, getClientRects: () => [] };
    let modals: unknown[] = [];
    (globalThis as { document?: unknown }).document = { querySelectorAll: () => modals };
    expect(modalShown()).toBe(false);
    modals = [hidden];
    expect(modalShown()).toBe(false);
    modals = [hidden, shown];
    expect(modalShown()).toBe(true);
  });
});
