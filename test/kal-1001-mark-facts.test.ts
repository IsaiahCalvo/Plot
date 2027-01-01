import { describe, expect, it } from "vitest";
import { applyPageTargets } from "../src/document/apply-pages.ts";
import { formattedShape, markFormatOf } from "../src/document/edit-matchprop.ts";
import { fillOf } from "../src/document/fill-style.ts";
import { heldMarks, isShapeLocked, parseMarkFacts, setMarkFactsOn, stampNewMarks, withMarkFacts, NOTE_MAX, SUBJECT_MAX } from "../src/document/mark-facts.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { defaultStroke, type Shape } from "../src/document/shapes.ts";

const rect = (id: string, more: Partial<Shape> = {}): Shape =>
  ({ id, layerId: "shapes", stroke: defaultStroke({ color: "#ff0000" }), geom: { kind: "rectangle", a: { xIn: 0, yIn: 0 }, b: { xIn: 1, yIn: 1 } }, ...more }) as Shape;
const page = (id: string, shapes: Shape[]): Sheet => ({ id, shapes }) as unknown as Sheet;

/** What a mark says about itself, as Survey's do: Subject, Note, who and when, and its lock. */
describe("a mark's own facts (KAL-1001)", () => {
  it("reads only sound facts from a file, and none from an older job", () => {
    expect(parseMarkFacts(undefined)).toEqual({});
    expect(parseMarkFacts({ by: " Sam ", at: 5, subject: "Door", note: "a\nb", locked: true })).toEqual({ by: "Sam", at: 5, subject: "Door", note: "a\nb", locked: true });
    expect(parseMarkFacts({ by: 3, at: -1, subject: "  ", note: null, locked: "yes" })).toEqual({});
    expect(parseMarkFacts({ subject: "x".repeat(999), note: "y".repeat(9999) })).toEqual({ subject: "x".repeat(SUBJECT_MAX), note: "y".repeat(NOTE_MAX) });
  });

  it("takes a field off when its words are cleared, and leaves the others", () => {
    const shape = rect("a", { subject: "Door", note: "Check" });
    expect(withMarkFacts(shape, { subject: " " })).not.toHaveProperty("subject");
    expect(withMarkFacts(shape, { subject: "" })).toMatchObject({ note: "Check" });
    expect(withMarkFacts(withMarkFacts(shape, { locked: true }), { locked: false })).not.toHaveProperty("locked");
  });

  it("refuses new words on a locked mark, and lets it be unlocked", () => {
    const sheet = page("B01", [rect("a", { locked: true })]);
    expect(() => setMarkFactsOn(sheet, ["a"], { note: "x" })).toThrow(/locked/);
    expect(setMarkFactsOn(sheet, ["a"], { locked: false }).shapes[0]).not.toHaveProperty("locked");
    expect(() => setMarkFactsOn(sheet, ["gone"], { note: "x" })).toThrow(/Pick an Annotation/);
  });

  it("holds a locked mark where it is while the rest of the pick moves or goes", () => {
    const held = rect("a", { locked: true });
    const free = rect("b");
    const moved = (shape: Shape): Shape => ({ ...shape, geom: { ...shape.geom, b: { xIn: 9, yIn: 9 } } }) as Shape;
    const back = heldMarks([page("B01", [held, free])], [page("B01", [moved(held), moved(free)])]);
    expect(back.held).toBe(1);
    expect(back.shapes.get("B01")![0]).toBe(held);
    expect(back.shapes.get("B01")![1]).not.toBe(free);
    // Taken away: it goes back to its own place in the pile.
    expect(heldMarks([page("B01", [free, held])], [page("B01", [])]).shapes.get("B01")!.map((shape) => shape.id)).toEqual(["a"]);
    // Its words and its lock are its own business: changing them is not a move.
    expect(heldMarks([page("B01", [held])], [page("B01", [rect("a")].map((shape) => ({ ...held, locked: undefined, geom: held.geom, stroke: held.stroke, id: shape.id }) as unknown as Shape))]).held).toBe(0);
  });

  it("locks by its own lock or by its Layer's", () => {
    expect(isShapeLocked({}, rect("a"))).toBe(false);
    expect(isShapeLocked({}, rect("a", { locked: true }))).toBe(true);
    expect(isShapeLocked({ layerStates: [{ layerId: "shapes", locked: true }] as unknown as Sheet["layerStates"] }, rect("a"))).toBe(true);
  });

  it("puts the name and time on a new mark only, and a copy is new, unlocked and his", () => {
    const old = rect("a", { by: "Ann", at: 1, locked: true, subject: "Door" });
    const before = [page("B01", [old])];
    const after = [page("B01", [old, { ...old, id: "b" }])];
    const [first, copy] = stampNewMarks(before, after, { by: "Sam", at: 7 }).get("B01")!;
    expect(first).toBe(old);
    expect(copy).toMatchObject({ by: "Sam", at: 7, subject: "Door" });
    expect(copy).not.toHaveProperty("locked");
    // With no account there is a time and no name: never the name of whoever drew the first one.
    expect(stampNewMarks(before, after, { by: null, at: 7 }).get("B01")![1]).not.toHaveProperty("by");
    expect(stampNewMarks(before, before, { by: "Sam", at: 7 }).size).toBe(0);
  });
});

describe("Copy format and Paste format (KAL-1001)", () => {
  it("carries the line and the Fill, and keeps the mark's own Layer, words and spot", () => {
    const from = rect("a", { layerId: "clouds", stroke: defaultStroke({ color: "#00aa00", weightIn: 0.05 }), fill: { kind: "solid", color: "#ffff00" } } as unknown as Partial<Shape>);
    const to = rect("b", { subject: "Door" });
    const next = formattedShape(to, markFormatOf(from));
    expect(next.stroke).toEqual(from.stroke);
    expect(fillOf(next)).toEqual(fillOf(from));
    expect(next).toMatchObject({ id: "b", layerId: "shapes", subject: "Door", geom: to.geom });
  });

  it("gives a mark only what it has: a Line takes no Fill", () => {
    const line = { ...rect("l"), geom: { kind: "line", a: { xIn: 0, yIn: 0 }, b: { xIn: 1, yIn: 0 } } } as Shape;
    const next = formattedShape(line, markFormatOf(rect("a", { fill: { kind: "solid", color: "#ffff00" } } as unknown as Partial<Shape>)));
    expect(next).not.toHaveProperty("fill");
    expect(next.stroke.color).toBe("#ff0000");
  });
});

describe("Apply to pages (KAL-1001)", () => {
  const pageIds = ["A01", "B01", "B02", "B03", "D01"];
  const to = (text: string) => applyPageTargets({ mode: "pages", text, pageIds, source: "B01" });

  it("reads page numbers, places in the set, ranges either way round, and never the page itself", () => {
    expect(to("b02-b03, d01")).toEqual({ pages: ["B02", "B03", "D01"], error: null });
    expect(to("3-5")).toEqual({ pages: ["B02", "B03", "D01"], error: null });
    expect(to("D01–B03")).toEqual({ pages: ["B03", "D01"], error: null });
    expect(to("A01, A01, B01")).toEqual({ pages: ["A01"], error: null });
    expect(applyPageTargets({ mode: "all", text: "", pageIds, source: "B01" }).pages).toEqual(["A01", "B02", "B03", "D01"]);
  });

  it("says what is wrong rather than copying to a page he did not mean", () => {
    expect(to("").error).toMatch(/Type pages/);
    expect(to("Z9").error).toBe("There is no page Z9.");
    expect(to("B02-Z9").error).toBe("There is no page Z9.");
    expect(to("B01").error).toMatch(/other than this one/);
    expect(applyPageTargets({ mode: "all", text: "", pageIds: ["B01"], source: "B01" }).error).toBe("This job has one page.");
  });
});
