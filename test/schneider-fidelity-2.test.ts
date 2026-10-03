import { describe, expect, it } from "vitest";
import { TEXT } from "../src/document/typical-gen/geometry.ts";
import { bubbleWordsOf } from "../src/document/tag-bubble.ts";
import { wallColumnsOnSheet, wallSheetItems } from "../src/document/wall-fields/sheets.ts";
import { WALL_MAX_SCALE } from "../src/document/wall-fields/layout.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { panelPageDrawing, panelPages } from "../src/document/panel-layout/pages.ts";
import { schoolJob, act } from "./wall-fields-job.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

const library = builtinTypicalsLibrary();
const lib = (id: string) => library.typicals.find((t) => t.id === id)!;

/** Schneider fidelity, round 2 (docs/ui/build-v4/SCHNEIDER-FIDELITY.md, the ranked list). */

const g = (doc: ReturnType<typeof schoolJob>) => doc.sections.find((s) => s.letter === "G")!;

describe("wall layouts fill the Sheet", () => {
  it("give one closet a Sheet, its words near 9 pt, the wall as tall as the Sheet allows", () => {
    const doc = schoolJob({ floor2Cameras: 3 });
    const sheet = g(doc).sheets[1]!;
    expect(wallColumnsOnSheet(doc, sheet)).toHaveLength(2);
    const w = 32.6, h = 21.4;
    const drawn = wallSheetItems(doc, sheet, w, h).filter((i) => i.kind === "generated");
    const scale = drawn[0]!.kind === "generated" ? drawn[0]!.scale : 0;
    // Before: four columns at about 5 pt body words (scale near 1).
    expect(scale * TEXT.body).toBeGreaterThan(7.5);
    expect(scale).toBeLessThanOrEqual(WALL_MAX_SCALE + 1e-9);
    for (const item of drawn) {
      if (item.kind !== "generated") continue;
      const box = item.column.box;
      expect(item.x + box.w * item.scale).toBeLessThanOrEqual(w + 1e-6);
      expect(item.y + box.h * item.scale).toBeLessThanOrEqual(h + 1e-6);
    }
    const tallest = Math.max(...drawn.map((i) => (i.kind === "generated" ? i.y + i.column.box.h * i.scale : 0)));
    expect(tallest).toBeGreaterThan(h * 0.6);
  });
});

describe("panel layouts fill the Sheet", () => {
  it("draw the enclosure down the page, not in its top half", () => {
    let doc = act(newProjectDocument({ name: "Doors" }), { type: "copyLibraryTypical", typical: lib("lib-door-a1"), cableTypes: library.cableTypes, id: "t-a1" });
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    for (const [blockId, x] of [["block-cr", 4], ["block-cr", 6], ["block-cr", 7], ["block-acp", 8]] as const) doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn: x, yIn: 4 });
    doc = act(doc, { type: "setDeviceTypical", deviceIds: doc.devices.filter((d) => d.blockId === "block-cr").map((d) => d.id), value: { kind: "ref", typicalId: "t-a1" } });
    const job = panelJob(doc as never);
    const page = panelPages(job, () => "L01", 21.4).find((p) => p.kind === "type")!;
    const prims = panelPageDrawing(job, page, 32.6, 21.4, () => "L01").prims;
    const ys = prims.flatMap((p) => (p.t === "rect" ? [p.y + p.h] : []));
    expect(Math.max(...ys)).toBeGreaterThan(21.4 * 0.6);
    // Every word stays on the page.
    for (const p of prims) if (p.t === "text") expect(p.y).toBeLessThan(21.4);
  });
});

describe("head-end gear on a plan", () => {
  it("sends the reader to its closet's wall layout instead of a bubble of dashes", () => {
    const doc = schoolJob({ floor2Cameras: 3 });
    const acp = doc.devices.find((d) => d.blockId === "block-acp")!;
    const words = bubbleWordsOf(doc, acp);
    expect(words.see).toBe("See G02");
    expect([words.cable, words.typical]).toEqual(["", ""]);
    const sw2 = doc.devices.filter((d) => d.blockId === "block-sw")[1]!;
    expect(bubbleWordsOf(doc, sw2).see).toBe("See G03");
    // A field Device keeps its split bubble.
    const camera = doc.devices.find((d) => d.blockId === "block-c")!;
    expect(bubbleWordsOf(doc, camera).see).toBeUndefined();
  });
});
