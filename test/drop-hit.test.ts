import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  applyAction,
  createProject,
  DEFAULT_NOTES_FRAME,
  openPlot,
  savePlot,
  unplacedDevices,
} from "../src/document/index.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { fitZoom, PX_PER_IN } from "../src/sheet/camera.ts";
import {
  clientToViewportInches,
  placeInchesFromClient,
  pointInClientRect,
  stencilDropTarget,
} from "../src/sheet/drop-hit.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-drop-hit-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function projectWithSheet() {
  return applyAction({
    document: createProject({ name: "Fit Zoom Drop" }),
    action: { type: "createSheet", section: "B", buildingFloor: 1 },
  });
}

function fitViewportRect(input: { viewWidth: number; viewHeight: number; paperLeft: number; paperTop: number }) {
  const document = projectWithSheet();
  const sheet = document.sections.flatMap((section) => section.sheets).find((item) => item.id === "B1");
  if (!sheet) {
    throw new Error("Expected Sheet B1");
  }
  const paper = sheet.template.paper;
  const box = viewportBoxInches(sheet);
  const zoom = fitZoom({
    contentWidth: paper.widthIn * PX_PER_IN,
    contentHeight: paper.heightIn * PX_PER_IN,
    viewWidth: input.viewWidth,
    viewHeight: input.viewHeight,
  });
  const viewport = {
    left: input.paperLeft + box.x * PX_PER_IN * zoom,
    top: input.paperTop + box.y * PX_PER_IN * zoom,
    right: input.paperLeft + (box.x + box.w) * PX_PER_IN * zoom,
    bottom: input.paperTop + (box.y + box.h) * PX_PER_IN * zoom,
  };
  const titleBlock = {
    left: input.paperLeft + (paper.widthIn - 3) * PX_PER_IN * zoom,
    top: input.paperTop,
    right: input.paperLeft + paper.widthIn * PX_PER_IN * zoom,
    bottom: input.paperTop + paper.heightIn * PX_PER_IN * zoom,
  };
  return { document, sheet, box, zoom, viewport, titleBlock };
}

describe("stencil drop hit at sheet-fit zoom", () => {
  it("places a Device when the pointer is on the fitted Viewport, including a subpixel edge", () => {
    const scene = fitViewportRect({ viewWidth: 1100, viewHeight: 720, paperLeft: 280, paperTop: 90 });
    expect(scene.zoom).toBeLessThan(1);

    const centerX = (scene.viewport.left + scene.viewport.right) / 2;
    const centerY = (scene.viewport.top + scene.viewport.bottom) / 2;
    expect(
      stencilDropTarget({
        clientX: centerX,
        clientY: centerY,
        startX: 40,
        startY: 120,
        viewport: scene.viewport,
        titleBlock: scene.titleBlock,
        unplaced: null,
        notes: null,
      }),
    ).toBe("viewport");

    const center = placeInchesFromClient({
      viewport: scene.viewport,
      zoom: scene.zoom,
      clientX: centerX,
      clientY: centerY,
      box: scene.box,
    });
    expect(center.xIn).toBeGreaterThan(0);
    expect(center.xIn).toBeLessThan(scene.box.w);
    expect(center.yIn).toBeGreaterThan(0);
    expect(center.yIn).toBeLessThan(scene.box.h);

    const rounded = {
      left: scene.viewport.left - 0.25,
      top: scene.viewport.top,
      right: scene.viewport.right + 0.25,
      bottom: scene.viewport.bottom,
    };
    const rawEdge = clientToViewportInches(rounded, scene.zoom, scene.viewport.right, centerY);
    expect(rawEdge.xIn).toBeGreaterThan(scene.box.w);
    const edge = placeInchesFromClient({
      viewport: rounded,
      zoom: scene.zoom,
      clientX: scene.viewport.right,
      clientY: centerY,
      box: scene.box,
    });
    // The point is the pointer's own, a hair past the box: nothing pulls it to the edge any more (endless canvas).
    expect(edge.xIn).toBe(rawEdge.xIn);
    expect(edge.yIn).toBeGreaterThan(0);

    const dropped = applyAction({
      document: scene.document,
      action: { type: "dropDevice", sheetId: scene.sheet.id, blockId: "block-c", xIn: edge.xIn, yIn: edge.yIn },
    });
    const device = dropped.devices[0];
    expect(device?.name).toBe("C-1-01");
    // Dropped on the frame's very edge, the symbol stays where he let go; the frame crops what is past it.
    expect(device?.placement).toMatchObject({ kind: "placed", sheetId: "B1", xIn: edge.xIn, yIn: edge.yIn });
  });

  it("does not create a Device for a miss off the Viewport or a click that stays on the stencil", () => {
    const scene = fitViewportRect({ viewWidth: 1100, viewHeight: 720, paperLeft: 280, paperTop: 90 });
    const miss = stencilDropTarget({
      clientX: scene.viewport.left - 40,
      clientY: scene.viewport.top + 20,
      startX: 40,
      startY: 120,
      viewport: scene.viewport,
      titleBlock: scene.titleBlock,
      unplaced: null,
      notes: null,
    });
    expect(miss).toBe("miss");
    expect(pointInClientRect(scene.viewport, scene.viewport.left - 40, scene.viewport.top + 20)).toBe(false);

    const title = stencilDropTarget({
      clientX: (scene.titleBlock.left + scene.titleBlock.right) / 2,
      clientY: (scene.titleBlock.top + scene.titleBlock.bottom) / 2,
      startX: 40,
      startY: 120,
      viewport: scene.viewport,
      titleBlock: scene.titleBlock,
      unplaced: null,
      notes: null,
    });
    expect(title).toBe("title-block");

    const pick = stencilDropTarget({
      clientX: 42,
      clientY: 122,
      startX: 40,
      startY: 120,
      viewport: scene.viewport,
      titleBlock: scene.titleBlock,
      unplaced: null,
      notes: null,
    });
    expect(pick).toBe("pick");
  });

  it("keeps a drop on the fitted paper, even when the Unplaced well overlaps that paper", () => {
    const scene = fitViewportRect({ viewWidth: 390, viewHeight: 844, paperLeft: 16, paperTop: 72 });
    const centerX = (scene.viewport.left + scene.viewport.right) / 2;
    const centerY = (scene.viewport.top + scene.viewport.bottom) / 2;
    const overlappingWell = {
      left: scene.viewport.left - 8,
      top: centerY - 20,
      right: scene.viewport.left + 80,
      bottom: centerY + 80,
    };
    expect(
      stencilDropTarget({
        clientX: centerX,
        clientY: centerY,
        startX: 24,
        startY: 140,
        viewport: scene.viewport,
        titleBlock: scene.titleBlock,
        unplaced: overlappingWell,
        notes: null,
      }),
    ).toBe("viewport");
    expect(
      stencilDropTarget({
        clientX: overlappingWell.left + 10,
        clientY: overlappingWell.bottom - 10,
        startX: 24,
        startY: 140,
        viewport: {
          left: scene.viewport.right + 40,
          top: scene.viewport.top,
          right: scene.viewport.right + 120,
          bottom: scene.viewport.bottom,
        },
        titleBlock: scene.titleBlock,
        unplaced: overlappingWell,
        notes: null,
      }),
    ).toBe("unplaced");
  });

  it("does not treat a drop on the Notes frame as the Viewport", () => {
    const scene = fitViewportRect({ viewWidth: 1100, viewHeight: 720, paperLeft: 280, paperTop: 90 });
    const notes = {
      left: 280 + DEFAULT_NOTES_FRAME.xIn * PX_PER_IN * scene.zoom,
      top: 90 + DEFAULT_NOTES_FRAME.yIn * PX_PER_IN * scene.zoom,
      right: 280 + (DEFAULT_NOTES_FRAME.xIn + DEFAULT_NOTES_FRAME.widthIn) * PX_PER_IN * scene.zoom,
      bottom: 90 + (DEFAULT_NOTES_FRAME.yIn + DEFAULT_NOTES_FRAME.heightIn) * PX_PER_IN * scene.zoom,
    };
    const notesX = (notes.left + notes.right) / 2;
    const notesY = (notes.top + notes.bottom) / 2;
    expect(pointInClientRect(scene.viewport, notesX, notesY)).toBe(true);
    expect(
      stencilDropTarget({
        clientX: notesX,
        clientY: notesY,
        startX: 40,
        startY: 120,
        viewport: scene.viewport,
        titleBlock: scene.titleBlock,
        unplaced: null,
        notes,
      }),
    ).toBe("notes");

    const centerX = (scene.viewport.left + scene.viewport.right) / 2;
    const centerY = (scene.viewport.top + scene.viewport.bottom) / 2;
    expect(pointInClientRect(notes, centerX, centerY)).toBe(false);
    expect(
      stencilDropTarget({
        clientX: centerX,
        clientY: centerY,
        startX: 40,
        startY: 120,
        viewport: scene.viewport,
        titleBlock: scene.titleBlock,
        unplaced: null,
        notes,
      }),
    ).toBe("viewport");
  });

  it("keeps a Schedule Unplaced Device off the plan after open and save", () => {
    const dir = tempDir();
    let document = projectWithSheet();
    document = applyAction({
      document,
      action: { type: "createUnplacedDevice", blockId: "block-c", buildingFloor: 1 },
    });
    expect(unplacedDevices(document.devices)).toHaveLength(1);
    expect(document.devices[0]?.placement).toEqual({ kind: "unplaced" });

    const file = path.join(dir, "fit-zoom.plt");
    savePlot({ document, path: file });
    const opened = openPlot({ path: file });
    expect(unplacedDevices(opened.devices)[0]?.placement).toEqual({ kind: "unplaced" });
    expect(opened.devices[0]?.placement.kind).not.toBe("placed");
  });
});

describe("a Stencil tile on a phone drawer", () => {
  const paper = { left: 0, top: 0, right: 390, bottom: 520 };
  it("picks the Block on a tap even when the paper lies under the drawer", () => {
    expect(
      stencilDropTarget({ clientX: 54, clientY: 500, startX: 55, startY: 501, viewport: paper, titleBlock: null, unplaced: null, notes: null }),
    ).toBe("pick");
  });
  it("never drops on paper a panel covers", () => {
    expect(
      stencilDropTarget({ clientX: 200, clientY: 480, startX: 54, startY: 500, viewport: paper, titleBlock: null, unplaced: null, notes: null, covered: true }),
    ).toBe("miss");
  });
});
