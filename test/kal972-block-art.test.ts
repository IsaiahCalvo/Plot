import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/model.ts";
import { blockArtSvg } from "../src/sheet/block-art.ts";
import { renderDeviceLayerHtml } from "../src/sheet/device-layer.ts";
import { renderDeviceGhostHtml } from "../src/sheet/stencil.ts";
import { DRAG_MARKS } from "../src/shell/drag-cursor.ts";

const inner = (svg: string): string => /<svg class="figure-svg"[^>]*>(.*?)<\/svg>/s.exec(svg)![1]!;

describe("a Block's tile and ghost show the symbol its drop puts on the plan (KAL-972)", () => {
  for (const lineSymbols of [false, true]) {
    it(`for every Block that ships, in the ${lineSymbols ? "Line" : "EDC"} set`, () => {
      const blank = applyAction({ document: createProject({ name: "Art" }), action: { type: "createSheet", section: "B" } });
      const empty = applyAction({ document: blank, action: { type: "setSymbolStyle", lineSymbols } });
      const wrong: string[] = [];
      for (const block of empty.stencil.blocks) {
        if (block.customArt) continue;
        const dropped = applyAction({ document: empty, action: { type: "dropDevice", sheetId: "B1", blockId: block.id, xIn: 4, yIn: 4 } });
        const plan = inner(renderDeviceLayerHtml({ document: dropped, sheetId: "B1", selectedDeviceId: null, pxPerIn: 96 }));
        if (inner(blockArtSvg(empty, block)) !== plan || inner(renderDeviceGhostHtml(block, block.name, empty)) !== plan) wrong.push(block.name);
      }
      expect(wrong).toEqual([]);
    });
  }
});

describe("dragging a tag (KAL-972)", () => {
  it("grabs over anything, as dragging its Block does", () => {
    expect(DRAG_MARKS).toContain(".device-mark.is-tag-dragging");
  });
});
