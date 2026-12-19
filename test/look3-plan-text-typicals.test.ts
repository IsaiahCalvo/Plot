import { describe, expect, it } from "vitest";
import { pathwayDrawing, type WordBox } from "../src/document/pathway-scene.ts";
import { notesBackingBox } from "../src/document/print-notes.ts";
import { LONE_DETAIL_SCALE, MAX_DETAIL_SCALE, detailItems } from "../src/document/detail-layout.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import type { Pathway } from "../src/document/pathways.ts";
import type { NotesFrame } from "../src/document/notes.ts";

/** Third look pass (audit-nov9/look3.md): plan text over other text, a note box over the frame line, a lone detail in part of its Sheet. */

const run = { id: "a", kind: "homeRun", layerId: "layer-pathways", points: [{ xIn: 1, yIn: 5 }, { xIn: 10, yIn: 5 }], toLabel: "MDF", deviceIds: [] } as unknown as Pathway;

describe("TO MDF beside a Text box", () => {
  it("moves off a Text box that sits where the label would print", () => {
    const free = pathwayDrawing(run, null).labels[0]!;
    const over: WordBox = { x0: free.xIn - 0.1, y0: free.yIn - 0.3, x1: free.xIn + 0.6, y1: free.yIn + 0.1 };
    const moved = pathwayDrawing(run, null, [], false, [over]).labels[0]!;
    expect(moved.text).toBe("TO MDF");
    expect(moved.xIn !== free.xIn || moved.yIn !== free.yIn).toBe(true);
  });
});

describe("a note box at the frame line", () => {
  it("keeps its white inside the Viewport, so the frame line prints", () => {
    const frame = { xIn: 20, yIn: 0, widthIn: 8, heightIn: 1, layerId: "notes", notes: [{ id: "n1", number: 1, text: "Home run each cable to its closet." }] } as unknown as NotesFrame;
    const view = { x: 0, y: 0, w: 32, h: 22 };
    const loose = notesBackingBox(frame)!;
    const kept = notesBackingBox(frame, undefined, view)!;
    expect(kept.yIn).toBeGreaterThan(loose.yIn);
    expect(kept.yIn + kept.heightIn).toBeCloseTo(loose.yIn + loose.heightIn, 6);
  });
});

describe("a detail alone on its Sheet", () => {
  const a6 = builtinTypicalsLibrary().typicals.find((t) => `${t.family}${t.number}` === "A6")!;
  it("grows past the shared cap to fill the page, centred", () => {
    const w = 32.25;
    const items = detailItems({ typicals: [a6], cableTypes: [], columns: 1, w, h: 22.9 }).flatMap((item) => (item.kind === "generated" ? [item] : []));
    const scale = items[0]!.scale;
    expect(scale).toBeGreaterThan(MAX_DETAIL_SCALE);
    expect(scale).toBeLessThanOrEqual(LONE_DETAIL_SCALE);
    const left = items[0]!.x;
    const last = items[items.length - 1]!;
    const right = w - (last.x + last.column.box.w * last.scale);
    expect(Math.abs(left - right)).toBeLessThan(0.05);
  });
  it("leaves details that share a Sheet at the shared cap", () => {
    const scales = detailItems({ typicals: [a6, a6], cableTypes: [], columns: 2, w: 32.25, h: 22.9 }).flatMap((item) => (item.kind === "generated" ? [item.scale] : []));
    expect(Math.max(...scales)).toBeLessThanOrEqual(MAX_DETAIL_SCALE + 1e-9);
  });
  it("grows two short details that share a Sheet, so they do not sit in its top third (look pass 8, Hillsdale L03)", () => {
    const c1 = builtinTypicalsLibrary().typicals.find((t) => `${t.family}${t.number}` === "C1")!;
    const items = detailItems({ typicals: [c1, c1], cableTypes: [], columns: 2, w: 32.25, h: 22.9 }).flatMap((item) => (item.kind === "generated" ? [item] : []));
    expect(items).toHaveLength(2);
    for (const item of items) {
      expect(item.scale).toBeGreaterThan(MAX_DETAIL_SCALE * 1.02);
      expect(item.scale).toBeLessThanOrEqual(LONE_DETAIL_SCALE + 1e-9);
    }
    expect(items[0]!.scale).toBeCloseTo(items[1]!.scale, 6);
    // Each stays inside its own half of the Sheet.
    expect(items[0]!.x + items[0]!.column.box.w * items[0]!.scale).toBeLessThan(32.25 / 2);
    expect(items[1]!.x).toBeGreaterThan(32.25 / 2);
  });
  it("leaves a short detail beside a tall one at the shared cap", () => {
    const c1 = builtinTypicalsLibrary().typicals.find((t) => `${t.family}${t.number}` === "C1")!;
    const scales = detailItems({ typicals: [c1, a6], cableTypes: [], columns: 2, w: 32.25, h: 22.9 }).flatMap((item) => (item.kind === "generated" ? [item.scale] : []));
    expect(Math.max(...scales)).toBeLessThanOrEqual(MAX_DETAIL_SCALE + 1e-9);
  });
});
