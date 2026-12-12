import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { ENLARGED_CAPTION_IN } from "../src/document/enlarged-plans.ts";
import { LAYER_CAMERA_COUNTS, LAYER_PLAN_LEGEND, LAYER_VIEWS, setLayerStateOn } from "../src/document/layers.ts";
import { planBoxes } from "../src/document/plan-boxes.ts";
import { planLegend } from "../src/document/plan-legend.ts";
import { viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { renderFieldReviewHtml } from "../src/sheet/field-review.ts";
import { renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { commandPrompt, drawHint, paintDrawOverlay } from "../src/sheet/draw-ui.ts";
import { commitTextEditor, openTextEditor } from "../src/sheet/text-edit.ts";

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const apply = (document: Doc, ...actions: Action[]): Doc => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const overlaps = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function cameraPlan(): { doc: Doc; sheet: Sheet } {
  let doc = apply(createProject({ name: "LayoutQA" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  const cameraBlock = doc.stencil.blocks.find((b) => b.categoryId === "cameras")!;
  doc = apply(doc, { type: "dropDevice", blockId: cameraBlock.id, sheetId: S, xIn: 6, yIn: 4 });
  const sheet = findSheet(doc, S)!;
  return { doc, sheet };
}

describe("Camera counts avoids enlarged views (#583)", () => {
  it("places Camera counts clear of an upper-right enlarged view and its caption", () => {
    const { doc, sheet } = cameraPlan();
    const view = viewportBoxInches(sheet);
    // Put an enlarged view in the upper right of the paper (right where Camera counts prefers to land).
    const enlarged = {
      id: "vp-1",
      title: "Enlarged Plan - MDF",
      centerXIn: 5,
      centerYIn: 5,
      xIn: view.x + view.w - 4.2,
      yIn: view.y + 0.2,
      widthIn: 4.0,
      heightIn: 3.0,
      paperInPerWorldIn: 0.5 / 12,
    };
    const withView: Sheet = {
      ...sheet,
      notes: null,
      layerStates: setLayerStateOn(sheet.layerStates, LAYER_CAMERA_COUNTS, { hidden: false }),
      enlargedPlans: [enlarged],
    };
    const counts = planBoxes(doc, withView).find((b) => b.layerId === LAYER_CAMERA_COUNTS);
    expect(counts).toBeDefined();
    const viewRect = {
      x: enlarged.xIn - view.x,
      y: enlarged.yIn - view.y,
      w: enlarged.widthIn,
      h: enlarged.heightIn + ENLARGED_CAPTION_IN,
    };
    expect(overlaps(counts!.box, viewRect)).toBe(false);

    // When Enlarged views layer is hidden, Camera counts may use the upper-right spot again.
    const hiddenView: Sheet = {
      ...withView,
      layerStates: setLayerStateOn(withView.layerStates, LAYER_VIEWS, { hidden: true }),
    };
    const countsHidden = planBoxes(doc, hiddenView).find((b) => b.layerId === LAYER_CAMERA_COUNTS)!;
    expect(countsHidden.box.y).toBeCloseTo(0.3, 4);
  });
});

describe("plan legend avoids printed Notes frame and enlarged views (#588)", () => {
  it("moves the plan legend off a lower-left Notes / Keynotes frame", () => {
    const { doc, sheet } = cameraPlan();
    const view = viewportBoxInches(sheet);
    // Place Notes frame in the lower-left corner (where plan legend defaults to).
    const notesFrame = {
      xIn: view.x + 0.2,
      yIn: view.y + view.h - 2.6,
      widthIn: 4.5,
      heightIn: 2.3,
    };
    const withNotes: Sheet = {
      ...sheet,
      layerStates: setLayerStateOn(sheet.layerStates, LAYER_PLAN_LEGEND, { hidden: false }),
      notes: {
        ...notesFrame,
        layerId: "layer-notes",
        notes: [
          { id: "n1", number: 1, text: "Verify camera location in field. Pass 137 QA." },
          { id: "n2", number: 2, text: "Coordinate conduit path with electrical." },
          { id: "n3", number: 3, text: "Provide weatherproof housing for exterior mounts." },
        ],
      },
    };
    const legend = planLegend(doc, withNotes);
    expect(legend).not.toBeNull();
    const notesRect = {
      x: notesFrame.xIn - view.x,
      y: notesFrame.yIn - view.y,
      w: notesFrame.widthIn,
      h: notesFrame.heightIn,
    };
    expect(overlaps(legend!.box, notesRect)).toBe(false);
  });
});

describe("Callout prompt and ghost stop while typing (#582)", () => {
  it("switches Callout prompt/hint to typing mode and hides draft ghost when text editing is open", () => {
    const prevDoc = globalThis.document;
    const prevWin = globalThis.window;
    const prevRaf = globalThis.requestAnimationFrame;
    const prevCs = globalThis.getComputedStyle;
    const children: string[] = [];
    const fakeField = {
      className: "",
      dataset: {} as Record<string, string>,
      value: "",
      rows: 1,
      spellcheck: true,
      style: {} as Record<string, string>,
      setAttribute() {},
      addEventListener() {},
      focus() {},
      select() {},
      setSelectionRange() {},
      get scrollHeight() { return 24; },
    };
    const fakeNode = {
      className: "",
      classList: { contains: () => false, add() {}, remove() {} },
      style: {} as Record<string, string>,
      dataset: {} as Record<string, string>,
      offsetWidth: 0,
      setAttribute() {},
      addEventListener() {},
      append() {},
      remove() {},
      contains: () => false,
    };
    const fakeLayer = {
      append() {},
      getBoundingClientRect: () => ({ width: 1000, height: 800 }),
      offsetWidth: 1000,
    };
    const fakeDoc = {
      createElement: (tag: string) => (tag === "textarea" ? fakeField : fakeNode),
      querySelector: (sel: string) => (sel.includes("data-text-layer") ? fakeLayer : null),
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
      body: { append() {} },
    };
    const fakeOverlay = {
      setAttribute() {},
      replaceChildren() { children.length = 0; },
      insertAdjacentHTML(_pos: string, html: string) { children.push(html); },
    };

    try {
      (globalThis as unknown as { document: unknown }).document = fakeDoc;
      (globalThis as unknown as { window: unknown }).window = { addEventListener() {}, removeEventListener() {}, setTimeout: () => 0 };
      (globalThis as unknown as { requestAnimationFrame: unknown }).requestAnimationFrame = () => 0;
      (globalThis as unknown as { getComputedStyle: unknown }).getComputedStyle = () => ({ fontSize: "13px" });

      expect(commandPrompt("callout", 2)).toBe("Set the other corner of the text");

      openTextEditor({
        box: { xIn: 2, yIn: 2, widthIn: 2, heightIn: 0.6 },
        seed: "",
        label: "Callout text",
        onCommit: () => {},
      });

      expect(commandPrompt("callout", 2)).toBe("Type the text · Enter for a new line · Esc or a click away keeps it");
      expect(drawHint("callout", 2)).toBe("Type the text · Enter for a new line · Esc or a click away keeps it");

      const doc = apply(createProject({ name: "CalloutQA" }), { type: "createSheet", section: "B", buildingFloor: 1 });
      const sheet = findSheet(doc, S)!;
      const live: NonNullable<Parameters<typeof paintDrawOverlay>[2]> = {
        sheetId: S,
        tool: "callout",
        circle: "radius",
        arc: "3point",
        stroke: { color: "#131313", weightIn: 0.015, dash: [] },
        points: [{ xIn: 1, yIn: 1 }, { xIn: 3, yIn: 2 }],
        cursor: { xIn: 5, yIn: 3 },
        snap: null,
        drag: null,
        shift: false,
      };
      children.push("stale-ghost");
      paintDrawOverlay(fakeOverlay as unknown as SVGSVGElement, sheet, live, 1);
      expect(children).toEqual([]);
    } finally {
      commitTextEditor();
      (globalThis as unknown as { document: unknown }).document = prevDoc;
      (globalThis as unknown as { window: unknown }).window = prevWin;
      (globalThis as unknown as { requestAnimationFrame: unknown }).requestAnimationFrame = prevRaf;
      (globalThis as unknown as { getComputedStyle: unknown }).getComputedStyle = prevCs;
    }
  });
});

describe("Import field changes left-out rows use full width (#580)", () => {
  it("marks left-out note rows with fr-li and styles .ir-rows li.fr-li > .ir-why", () => {
    const html = renderFieldReviewHtml({
      suggestions: [],
      notes: ["Node 1 is on no page of this job, so it is left out."],
      source: "pass33-quokka-sendback.kvjob",
    });
    expect(html).toContain('<li class="fr-li"><span class="ir-why">Node 1 is on no page of this job, so it is left out.</span></li>');
    const css = readFileSync("src/styles/workflow.css", "utf8");
    expect(css).toContain(".ir-rows li.fr-li > .ir-why");
  });
});

describe("Selection rail calls a Wipeout 'Wipeout' (#587)", () => {
  it("shows Wipeout instead of Rectangle in the rail Selection header", () => {
    let doc = apply(
      createProject({ name: "WipeoutQA" }),
      { type: "createSheet", section: "B", buildingFloor: 1 },
      { type: "drawRectangle", sheetId: S, a: { xIn: 2, yIn: 2 }, b: { xIn: 4, yIn: 3.5 } },
    );
    const rectId = findSheet(doc, S)!.shapes[0]!.id;
    doc = apply(
      doc,
      { type: "selectItems", sheetId: S, items: [{ kind: "shape", id: rectId }] },
      { type: "makeWipeout", sheetId: S, shapeIds: [rectId], colors: "#ffffff" },
    );
    const html = renderSelectionSectionHtml({ document: doc, sheet: findSheet(doc, S)!, tool: "select" });
    expect(html).toContain('<span class="pp-kind">Wipeout</span>');
    expect(html).not.toContain('<span class="pp-kind">Rectangle</span>');
  });
});
