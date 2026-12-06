import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { applyAction, createProject, projectPlanView } from "../src/document/model.ts";
import { findSheet } from "../src/document/sheet.ts";
import { paperTagsFor } from "../src/document/print-devices.ts";
import { unionClientBounds } from "../src/sheet/viewport-camera.ts";
import { markPrehighlight, renderOverflowDeskToolsHtml } from "../src/sheet/select-ui.ts";
import { bindAlphaDrag } from "../src/shell/color-popover-parts.ts";
import { quickInsertHits } from "../src/sheet/block-search.ts";
import { matchesShortcut } from "../src/shell/keymap.ts";
import { renderOpacityPill } from "../src/shell/tool-bar.ts";

// These unit tests only read markup and drive the slider, without opening a plan PDF.
vi.mock("../src/sheet/pdfjs.ts", () => ({}));

const job = () => applyAction({ document: createProject({ name: "Viewport" }), action: { type: "createSheet", section: "B" } });

describe("Viewport framing", () => {
  it("projects paper-size devices and their tags to the same places as Done", () => {
    const original = job();
    const document = applyAction({ document: original, action: { type: "dropDevice", sheetId: "B1", blockId: original.stencil.blocks[0]!.id, xIn: 3, yIn: 3 } });
    const cam = { zoom: 2.5, xIn: -2, yIn: 1 };
    const sheet = findSheet(document, "B1")!;
    const projected = projectPlanView(document, sheet, cam);
    const committed = applyAction({ document, action: { type: "setPlanView", sheetId: sheet.id, ...cam } });
    expect(projected.devices[0]!.placement).toMatchObject({ xIn: 5.5, yIn: 8.5 });
    expect(projected.devices[0]!.placement).toEqual(committed.devices[0]!.placement);
    expect(paperTagsFor({ ...document, devices: projected.devices }, projected.sheet)).toEqual(paperTagsFor(committed, findSheet(committed, "B1")!));
    expect(document.devices[0]!.placement).toMatchObject({ xIn: 3, yIn: 3 });
    expect(readFileSync("src/styles/draw.css", "utf8")).toContain("scale: var(--paper-mark-scale, 1)");
    expect(readFileSync("src/styles/enlarged-plans.css", "utf8")).not.toContain("is-paper-settle");
    expect(readFileSync("src/main.ts", "utf8")).not.toContain("--settle-from");
  });

  it("measures an off-center tag and North Arrow even outside the underlay", () => {
    vi.stubGlobal("getComputedStyle", () => ({ visibility: "visible" }));
    try {
      const mark = (left: number, top: number, right: number, bottom: number) => ({
        getBoundingClientRect: () => ({ left, top, right, bottom, width: right - left, height: bottom - top }),
      }) as unknown as Element;
      const underlay = mark(10, 10, 150, 90);
      const northArrow = mark(160, -15, 180, 4);
      const tag = mark(-40, 30, 10, 50);
      expect(unionClientBounds([underlay, northArrow, tag])).toEqual({ left: -40, top: -15, right: 180, bottom: 90 });
      expect(unionClientBounds([])).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
    const source = readFileSync("src/sheet/desk.ts", "utf8");
    expect(source).toContain("[data-plan-furniture] > *");
    const fit = source.slice(source.indexOf("  const fitPlan ="), source.indexOf("  const fitPlanForPhone"));
    expect(fit).toMatch(/stopGlide\(\);\s+panGlide.cancel\(\);\s+stopViewportTransition\(\)/);
    expect(fit).toContain("visualFits.set");
    expect(fit).not.toContain("commitPlanView");
  });

  it("uses Cmd/Ctrl+1 for Fit width and shows the Trim key", () => {
    for (const modifier of [{ metaKey: true }, { ctrlKey: true }]) {
      expect(matchesShortcut({ key: "1", code: "Digit1", ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...modifier }, "fit-width")).toBe(true);
    }
    expect(renderOverflowDeskToolsHtml({ tool: "select", selectedLabel: "Line", grouped: false })).toContain('title="Trim (X)"');
  });
});

describe("canvas tools", () => {
  it("offers opacity for an armed paint tool and keeps the drag preview through commit unless canceled", () => {
    const document = job();
    expect(renderOpacityPill(document, findSheet(document, "B1")!, "rectangle")).toContain("data-opacity-pill");
    expect(renderOpacityPill(document, findSheet(document, "B1")!, "select")).toBe("");
    let captured = false;
    const bar = Object.assign(new EventTarget(), {
      focus() {},
      setPointerCapture() { captured = true; },
      hasPointerCapture() { return captured; },
      releasePointerCapture() {
        captured = false;
        bar.dispatchEvent(Object.assign(new Event("lostpointercapture"), { pointerId: 3 }));
      },
      getBoundingClientRect() { return { left: 0, width: 100 }; },
    });
    const preview = vi.fn();
    const commit = vi.fn();
    const cancel = bindAlphaDrag({ bar: bar as unknown as HTMLElement, current: () => 1, preview, commit });
    const send = (type: string, clientX: number) => bar.dispatchEvent(Object.assign(new Event(type), { button: 0, pointerId: 3, clientX }));
    send("pointerdown", 85);
    send("pointermove", 54);
    expect(preview.mock.calls).toEqual([[0.85], [0.54]]);
    expect(commit).not.toHaveBeenCalled();
    send("pointerup", 42);
    expect(commit.mock.calls).toEqual([[0.42]]);
    expect(preview.mock.calls).toEqual([[0.85], [0.54]]);
    expect(captured).toBe(false);
    send("pointerdown", 24);
    bar.dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }));
    expect(preview.mock.calls.slice(-2)).toEqual([[0.24], [null]]);
    expect(captured).toBe(false);
    send("pointerdown", 36);
    send("pointercancel", 36);
    expect(preview.mock.calls.slice(-2)).toEqual([[0.36], [null]]);
    expect(captured).toBe(false);
    send("pointerdown", 48);
    cancel();
    expect(preview.mock.calls.slice(-2)).toEqual([[0.48], [null]]);
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it("prehighlights the same route node for a marquee hit", () => {
    vi.stubGlobal("CSS", { escape: (id: string) => id });
    try {
      const add = vi.fn();
      const querySelectorAll = vi.fn((query) => query.startsWith("[data-pathway") ? [{ classList: { add } }] : []);
      markPrehighlight({ querySelectorAll } as unknown as ParentNode, [{ kind: "pathway", id: "run-1" }]);
      expect(querySelectorAll).toHaveBeenCalledWith('[data-pathway-layer] [data-pathway="run-1"]');
      expect(add).toHaveBeenCalledWith("is-prehover");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("finds job Blocks and Typicals by search and attaches a picked Typical to the drop", () => {
    const seeded = job();
    const first = seeded.stencil.blocks.find((entry) => entry.figure === "camera")!;
    const document = applyAction({ document: seeded, action: { type: "addTypical", kind: "camera", id: "lobby-camera" } });
    const typical = document.typicals.find((entry) => entry.id === "lobby-camera")!;
    expect(quickInsertHits(document, "camera", (block) => block.name)).toEqual(expect.arrayContaining([expect.objectContaining({ kind: "block" })]));
    expect(quickInsertHits(document, `${typical.family}${typical.number}`, (block) => block.name)).toEqual(expect.arrayContaining([expect.objectContaining({ kind: "typical", id: typical.id })]));
    const inserted = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: first.id, xIn: 4, yIn: 3, typicalId: typical.id } });
    expect(inserted.devices.at(-1)?.typical).toMatchObject({ kind: "ref", typicalId: typical.id, override: true });
  });
});
