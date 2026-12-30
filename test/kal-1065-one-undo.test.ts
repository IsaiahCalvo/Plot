import { afterEach, describe, expect, it, vi } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { panelAction, renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";

/**
 * A typed value is one step. Tab sends it, the paint that follows wipes the
 * field's own mark of what it sent, and then the browser reports the same edit
 * once more as the keyboard leaves. It went in twice, and the first Undo did nothing.
 */
describe("a typed panel value is one undo step (KAL-1065)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("Tab sends the value once, and not again as the field loses the keys", () => {
    const on = new Map<string, (event: unknown) => void>();
    const fields: Field[] = [];
    class Field {
      dataset: Record<string, string> = { ppEdit: "shape-subject", ppWas: "", shapeIdEdit: "shape-1" };
      value = "";
      isConnected = true;
      closest(): null {
        return null;
      }
      matches(): boolean {
        return false;
      }
      select(): void {}
      // Moving to the next field makes the browser report the edit in the one it leaves.
      focus(): void {
        on.get("change")?.({ target: fields[0] });
      }
    }
    const listen = (name: string, run: (event: unknown) => void): void => {
      const before = on.get(name);
      on.set(name, (event) => {
        before?.(event);
        run(event);
      });
    };
    vi.stubGlobal("HTMLElement", Field);
    vi.stubGlobal("HTMLInputElement", Field);
    vi.stubGlobal("HTMLTextAreaElement", class {});
    vi.stubGlobal("HTMLSelectElement", class {});
    vi.stubGlobal("requestAnimationFrame", () => 0);
    const page = { addEventListener: listen, querySelectorAll: () => fields, querySelector: () => null, activeElement: null };
    vi.stubGlobal("document", page);
    vi.stubGlobal("Element", Field);
    vi.stubGlobal("MutationObserver", class { observe(): void {} });
    vi.stubGlobal("window", { addEventListener: () => undefined, removeEventListener: () => undefined, setTimeout: () => 0, clearTimeout: () => undefined, document: page });
    fields.push(new Field(), new Field());
    const doc = applyAction({ document: createProject({ name: "One Undo" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    renderSelectionSectionHtml({ document: doc, sheet: findSheet(doc, "B1")!, tool: "select" });
    const send = vi.fn(() => {
      delete fields[0]!.dataset.ppSent; // the paint
    });
    const stop = panelAction.provide(send);
    fields[0]!.value = "Door";
    on.get("keydown")!({ target: fields[0], key: "Tab", shiftKey: false, preventDefault: () => undefined, stopPropagation: () => undefined });
    expect(send).toHaveBeenCalledTimes(1);
    // A later edit in the same field still goes in.
    fields[0]!.value = "Window";
    on.get("change")!({ target: fields[0] });
    expect(send).toHaveBeenCalledTimes(2);
    stop();
  });
});
