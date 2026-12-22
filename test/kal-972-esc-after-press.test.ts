import { afterEach, describe, expect, it, vi } from "vitest";
import { focusDeskForKeys, installTabStart } from "../src/shell/tab-start.ts";

/**
 * Esc in a panel field just clicked gives the keys to the plan. Plot holds the
 * keys back from the plan while the mouse is down on a field, and a timer ends
 * that. On a busy machine Esc came before the timer, and nothing had the keys.
 */

class Node_ {
  isConnected = true;
  attributes = [];
  dataset: Record<string, string> = {};
  focus = vi.fn();
  own: string;
  constructor(own: string) {
    this.own = own;
  }
  closest(selector: string): Node_ | null {
    return selector.split(", ").includes(this.own) ? this : null;
  }
  contains(): boolean {
    return false;
  }
}

describe("the keys after a press on a field (KAL-972)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("a key ends the press, even when the timer that ends it is late", () => {
    const on = new Map<string, (event: unknown) => void>();
    vi.stubGlobal("Element", Node_);
    vi.stubGlobal("HTMLInputElement", class {});
    vi.stubGlobal("document", { addEventListener: () => undefined, activeElement: null });
    // The timer never runs here: the busiest machine there is.
    vi.stubGlobal("window", { addEventListener: (name: string, run: (event: unknown) => void) => on.set(name, run), setTimeout: () => 0 });
    installTabStart();
    const field = new Node_("input");
    const desk = new Node_("[data-desk]");

    on.get("pointerdown")!({ target: field });
    focusDeskForKeys(desk as unknown as HTMLElement);
    expect(desk.focus).not.toHaveBeenCalled();

    on.get("pointerup")!({ target: field });
    on.get("keydown")!({ key: "Escape", target: field });
    focusDeskForKeys(desk as unknown as HTMLElement);
    expect(desk.focus).toHaveBeenCalledOnce();
  });
});
