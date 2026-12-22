import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/model.ts";
import { blockArtSvg } from "../src/sheet/block-art.ts";
import { newBlockDialogHtml } from "../src/sheet/block-new.ts";
import { renderDeviceLayerHtml } from "../src/sheet/device-layer.ts";
import { renderDeviceGhostHtml } from "../src/sheet/stencil.ts";
import { CARRY_MARKS, DRAG_MARKS } from "../src/shell/drag-cursor.ts";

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

describe("Escape in a drag puts the thing back and shuts nothing else (KAL-972)", () => {
  const source = (path: string): string => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
  it("holds for an Unplaced row, a Keynote and the Blocks panel they came off", () => {
    expect(CARRY_MARKS).toContain("body > .device-ghost");
    expect(source("shell/bind-chrome.ts")).toContain("if (document.querySelector(CARRY_MARKS)) return false;");
    expect(source("sheet/manage-drag.ts").match(/addEventListener\("keydown", escape, true\)/g)).toHaveLength(2);
  });
  it("holds for a library symbol, whose search box has one Escape handler, bindStencil's", () => {
    expect(source("sheet/library-place.ts")).toContain('window.addEventListener("keydown", escape, true)');
    expect(source("sheet/library-bind.ts")).not.toContain("search.value");
  });
  it("places a library symbol in the job as it is now, not as it was when the panel was bound", () => {
    expect(source("sheet/library-place.ts").match(/sheetOnDesk\(/g)).toHaveLength(2);
    expect(source("sheet/library-place.ts")).toContain("sheetOnDesk(currentDocument.peek()?.() ?? c.document)");
  });
  it("shuts a tile's menu without leaving the Viewport", () => {
    expect(source("sheet/stencil.ts")).toContain('addEventListener("keydown", escape, true)');
  });
});

describe("dragging a tag (KAL-972)", () => {
  it("grabs over anything, as dragging its Block does", () => {
    expect(DRAG_MARKS).toContain(".device-mark.is-tag-dragging");
  });
  it("holds for a terminal and a wire end in the Terminals window, which turned back to the open hand over each terminal", () => {
    expect(DRAG_MARKS).toContain(".te-drop, .te-drag-wire");
  });
});

describe("New Block and Edit Block (KAL-972)", () => {

  it("shows a Block that is not saved yet: New Block and Edit Block preview the symbol picked in the window", () => {
    const document = createProject({ name: "Art" });
    const reader = document.stencil.blocks.find((block) => block.figure === "cardReader")!;
    const saved = blockArtSvg(document, reader);
    const picked = blockArtSvg(document, { ...reader, figure: "airSensor" });
    expect(picked).not.toBe(saved);
    expect(newBlockDialogHtml(document, { ...reader, figure: "airSensor" })).toContain(picked);
    expect(blockArtSvg(document, { id: "", name: "", seriesId: "", figure: "airSensor" } as typeof reader)).toContain("<svg");
  });

  it("offers no symbol list for a Block drawn from its own picture, since the pick could not change it", () => {
    const document = createProject({ name: "Art" });
    const own = { ...document.stencil.blocks[0]!, customArt: { kind: "image" as const, dataUri: "data:image/png;base64,AA==", width: 1, height: 1 } };
    const html = newBlockDialogHtml(document, own);
    expect(html).toContain("Its own picture");
    expect(html).not.toContain('name="figure"');
  });
});
