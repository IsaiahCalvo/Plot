import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { LAYER_SHAPES } from "../src/document/layers.ts";
import { offsetPreset } from "../src/sheet/edit-pick.ts";

// Polish lane 3 (2026-11-16): Rayon parity fixes on the desk, the command bar and the page tabs.

function act(document: PlotDocument, ...actions: PlotAction[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

function sheetWithTwoLines(): PlotDocument {
  return act(
    createProject({ name: "Polish Three" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "drawLine", sheetId: "B1", a: { xIn: 3, yIn: 3 }, b: { xIn: 7, yIn: 3 } },
    { type: "drawLine", sheetId: "B1", a: { xIn: 3, yIn: 5 }, b: { xIn: 7, yIn: 5 } },
  );
}

describe("Offset takes the selection, as Rayon does", () => {
  it("offsets the one Shape picked before the command", () => {
    const doc = sheetWithTwoLines();
    const sheet = findSheet(doc, "B1")!;
    const [first] = sheet.shapes.slice(-2);
    const picked = act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "shape", id: first!.id }] });
    expect(offsetPreset(picked, findSheet(picked, "B1")!)).toBe(first!.id);
  });

  it("asks for the Shape when nothing, two Shapes, or a locked Shape is picked", () => {
    const doc = sheetWithTwoLines();
    const [a, b] = findSheet(doc, "B1")!.shapes.slice(-2);
    expect(offsetPreset(doc, findSheet(doc, "B1")!)).toBeNull();
    const two = act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "shape", id: a!.id }, { kind: "shape", id: b!.id }] });
    expect(offsetPreset(two, findSheet(two, "B1")!)).toBeNull();
    const one = act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "shape", id: a!.id }] });
    const locked = act(one, { type: "setSheetLayerLocked", sheetId: "B1", layerId: LAYER_SHAPES, locked: true });
    expect(offsetPreset(locked, findSheet(locked, "B1")!)).toBeNull();
  });
});

describe("An edit command's length pill shows its whole hint", () => {
  it("widens the pill that carries the feet hint", async () => {
    const { startEdit, endEdit } = await import("../src/sheet/edit-state.ts");
    const { editArgsCardHtml } = await import("../src/sheet/edit-bar.ts");
    const { readFileSync } = await import("node:fs");
    startEdit("offset", "B1", false);
    try {
      const html = editArgsCardHtml(true);
      expect(html).toContain('placeholder="feet, or 6&quot;"');
      expect(html).toMatch(/class="arg-pill[^"]*has-hint"/);
      expect(editArgsCardHtml(false)).not.toContain("has-hint");
    } finally {
      endEdit();
    }
    const css = readFileSync(new URL("../src/styles/edit.css", import.meta.url), "utf8");
    const width = Number(/\.edit-args \.arg-pill\.has-hint \{\s*width: (\d+)px/.exec(css)?.[1]);
    expect(width).toBeGreaterThanOrEqual(180);
  });
});

describe("A typed length shows on the rubber band before Enter", () => {
  it("draws the preview at the typed length toward the pointer, then lets go at the next point", async () => {
    const { addDrawPoint, currentDrawSession, ensureDrawSession, lockTypedSpan, resetDrawSession, setTypedPreview } = await import("../src/sheet/draw-ui.ts");
    const { defaultStroke } = await import("../src/document/shapes.ts");
    const p = (xIn: number, yIn: number) => ({ xIn, yIn });
    try {
      ensureDrawSession({ sheetId: "B1", tool: "polyline", circle: "radius", arc: "3point", stroke: defaultStroke() });
      addDrawPoint(p(1, 1));
      const live = currentDrawSession()!;
      live.cursor = p(5, 1);
      expect(lockTypedSpan(live, [p(1, 1), p(5, 1)])).toEqual([p(1, 1), p(5, 1)]);
      setTypedPreview(2, null);
      expect(lockTypedSpan(live, [p(1, 1), p(5, 1)]).at(-1)).toEqual(p(3, 1));
      // A typed angle wins over the pointer: 90° is straight up the page.
      setTypedPreview(2, 90);
      const up = lockTypedSpan(live, [p(1, 1), p(5, 1)]).at(-1)!;
      expect(up.xIn).toBeCloseTo(1, 9);
      expect(up.yIn).toBeCloseTo(-1, 9);
      // The next point is drawn to the pointer again.
      addDrawPoint(p(3, 1));
      live.cursor = p(3, 4);
      expect(lockTypedSpan(live, [p(1, 1), p(3, 1), p(3, 4)]).at(-1)).toEqual(p(3, 4));
      setTypedPreview(null, null);
    } finally {
      setTypedPreview(null, null);
      resetDrawSession();
    }
  });
});

describe("The list of every Page shows whole names", () => {
  it("opens the tab strip's list as the wide menu", async () => {
    const { readFileSync } = await import("node:fs");
    const strip = readFileSync(new URL("../src/shell/sheet-strip.ts", import.meta.url), "utf8");
    expect(strip).toMatch(/openMenuAt\(Math\.max\(8, box\.right - 360\), box\.bottom \+ 4, rows, false, "sheet-list-menu"\)/);
    const css = readFileSync(new URL("../src/styles/edit.css", import.meta.url), "utf8");
    expect(Number(/\.canvas-menu\.is-wide\.sheet-list-menu \{\s*width: (\d+)px/.exec(css)?.[1])).toBeGreaterThanOrEqual(360);
  });
});

describe("The zoom menu's Minimap row stands apart", () => {
  it("lines its label up with the Zoom rows, after a rule", async () => {
    const { renderZoomControlHtml } = await import("../src/shell/zoom-control.ts");
    const html = renderZoomControlHtml({ scaleLabel: `1/8" = 1'-0"` }).replace(/\s+/g, " ");
    expect(html).toMatch(/data-zoom-choice="4"[^]*?<\/button>(?:<\/div>)? <div class="menu-rule"><\/div> <button[^>]*data-minimap-toggle/);
    const { readFileSync } = await import("node:fs");
    const css = readFileSync(new URL("../src/styles/chrome.css", import.meta.url), "utf8");
    expect(css).toMatch(/#app \.zoom-menu \.menu-item:not\(\.is-check\):not\(:has\(> \.ic\)\) \{\s*padding-left: 25px;/);
  });
});

describe("A right-click menu opened by the mouse shows no focus ring", () => {
  it("clears both the fill and the ring on the row that holds the keys", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync(new URL("../src/styles/edit.css", import.meta.url), "utf8");
    const rule = /\.canvas-menu\.by-pointer \.menu-item:focus-visible:not\(:hover\) \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toContain("background: transparent");
    expect(rule).toContain("box-shadow: none");
    // The arrows still show where they are: the first moved focus drops the mouse look.
    const bind = readFileSync(new URL("../src/sheet/context-menu-bind.ts", import.meta.url), "utf8");
    expect(bind).toContain(`menu.addEventListener("focusin", () => menu.classList.remove("by-pointer"), { once: true });`);
  });
});

describe("Command prompts spell Annotation one way", () => {
  it("capitalizes Annotation in every edit prompt, as Offset, Fillet and Match properties do", async () => {
    const { EDIT_TOOLS, editPromptText } = await import("../src/sheet/edit-spec.ts");
    const prompts: string[] = [];
    for (const tool of EDIT_TOOLS) {
      for (const mode of [undefined, "point", "crossings", "gap"]) {
        for (const step of [0, 1, 2, 3]) prompts.push(editPromptText(tool, { picking: false, step, picked: 0, mode }));
      }
    }
    expect(prompts).toContain("Click the Annotation to divide");
    expect(prompts).toContain("Click the Annotation where it breaks");
    expect(prompts.filter((text) => /\bannotation\b/.test(text))).toEqual([]);
  });
});
