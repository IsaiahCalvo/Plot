import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CARRYING_CLASS, CARRY_MARKS, DRAG_MARKS, GRABBING_CLASS, syncDragCursor } from "../src/shell/drag-cursor.ts";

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
});
