import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { CARRYING_CLASS, CARRY_MARKS, DRAG_MARKS, GRABBING_CLASS, IN_HAND, syncDragCursor, watchDragCursor } from "../src/shell/drag-cursor.ts";

/** A page with only the parts syncDragCursor reads: which selectors match now, and <html>'s classes. */
function fakePage(matching: Set<string>) {
  const classes = new Set<string>();
  const doc = {
    documentElement: { classList: { contains: (c: string) => classes.has(c), toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) } },
    querySelector: (selector: string) => (matching.has(selector) ? {} : null),
  };
  return { doc: doc as unknown as Document, classes };
}

describe("the drag cursor (SUITE-RULES drag and drop)", () => {
  it("grabs while a drag mark is in the page, and says not-allowed only while a Block is carried", () => {
    const matching = new Set<string>();
    const { doc, classes } = fakePage(matching);
    syncDragCursor(doc);
    expect([...classes]).toEqual([]);
    matching.add(DRAG_MARKS);
    syncDragCursor(doc);
    expect([...classes]).toEqual([GRABBING_CLASS]);
    matching.add(CARRY_MARKS);
    syncDragCursor(doc);
    expect(classes.has(CARRYING_CLASS)).toBe(true);
    matching.clear();
    syncDragCursor(doc);
    expect([...classes]).toEqual([]);
  });

  it("reads a class on <html>, never an html :has() that restyled the whole page on each pointer move", () => {
    const states = readFileSync(path.join(import.meta.dirname, "../src/styles/states.css"), "utf8");
    expect(states).not.toMatch(/html:has\(/);
    expect(states).toContain(`html.${GRABBING_CLASS} *`);
    expect(states).toContain(`html.${CARRYING_CLASS} :is(`);
  });

  it("a drag on the plan tells only what is under the hand: the class on <html> restyled the whole page (KAL-1016)", () => {
    const listeners = new Map<string, (event: unknown) => void>();
    let changed: (records: readonly unknown[]) => void = () => {};
    const later: (() => void)[] = [];
    class Node {
      readonly attrs = new Set<string>();
      isConnected = true;
      readonly fits: readonly string[];
      constructor(fits: readonly string[] = []) { this.fits = fits; }
      matches(selector: string): boolean { return this.fits.some((fit) => selector.includes(fit)); }
      querySelector(): null { return null; }
      setAttribute(name: string): void { this.attrs.add(name); }
      removeAttribute(name: string): void { this.attrs.delete(name); }
    }
    vi.stubGlobal("Element", Node);
    vi.stubGlobal("MutationObserver", class { constructor(run: typeof changed) { changed = run; } observe(): void {} });
    vi.stubGlobal("requestAnimationFrame", (run: () => void) => { later.push(run); return 1; });
    vi.stubGlobal("setTimeout", (run: () => void) => { later.push(run); return 1; });
    const { doc, classes } = fakePage(new Set());
    const under = new Node();
    const rail = new Node();
    Object.assign(doc, {
      addEventListener: (type: string, run: (event: unknown) => void) => listeners.set(type, run),
      elementFromPoint: () => under,
      body: {},
    });
    try {
      watchDragCursor(doc);
      listeners.get("pointermove")!({ clientX: 5, clientY: 5, target: new Node() });
      const layer = new Node([".device-drag-layer"]);
      changed([{ type: "childList", target: {}, addedNodes: [layer] }]);
      expect([...classes]).toEqual([]);
      // The first frame already says grabbing, then whatever the hand goes over.
      expect([...under.attrs]).toEqual([IN_HAND]);
      listeners.get("pointermove")!({ clientX: 9, clientY: 9, target: rail });
      expect([...rail.attrs]).toEqual([IN_HAND]);
      layer.isConnected = false;
      changed([{ type: "childList", target: {}, addedNodes: [] }]);
      while (later.length > 0) later.shift()!();
      expect([...under.attrs, ...rail.attrs]).toEqual([]);
      listeners.get("pointermove")!({ clientX: 9, clientY: 9, target: rail });
      expect([...rail.attrs]).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
