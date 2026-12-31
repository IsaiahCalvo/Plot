import { afterEach, describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/model.ts";
import { pageRailHtml } from "../src/shell/page-rail.ts";
import { headActionsHtml, issueRowHtml, renderPropsHeaderHtml, rightStripHtml } from "../src/shell/context-rail.ts";
import { expandProps, propsBodyShown, propsFold, resetPropsFold, roomForBothPanels, setPropsOpen, shutPropsForRoom, toggleProps } from "../src/shell/props-fold.ts";
import { selectionBarButtons } from "../src/sheet/selection-bar-html.ts";
import { iconNames } from "../src/shell/icons.ts";

// The right panel fixes from the Plot audit (Dec 7, 2026): a header that fits, a docked panel that
// opens and shuts from its strip as Survey's does, no repeated controls, a shorter Page view.

function job() {
  return applyAction({ document: createProject({ name: "Maple" }), action: { type: "createSheet", section: "B", name: "Sheet B1", buildingFloor: 1 } });
}

function sheetOf(document: ReturnType<typeof job>) {
  return document.sections.flatMap((section) => section.sheets).find((item) => item.id === "B1")!;
}

afterEach(() => resetPropsFold());

// Dec 7, later: Isaiah wanted the panel in place, expanding in and out as Survey's and Walkthru's
// right rails do, so the floating fold became a docked panel beside a strip of icons (props-fold.ts).
describe("the panel is docked and opens and shuts from its strip", () => {
  it("starts open, and a pick never opens or shuts it by itself", () => {
    resetPropsFold();
    expect(propsFold.get()).toEqual({ open: true });
    expect(propsBodyShown(propsFold.get())).toBe(true);
  });

  it("the strip's button shuts it and opens it again; Expand menu opens it too", () => {
    toggleProps();
    expect(propsBodyShown(propsFold.get())).toBe(false);
    expect(rightStripHtml(false)).toContain('data-props-toggle aria-pressed="false" aria-label="Show properties"');
    toggleProps();
    expect(propsBodyShown(propsFold.get())).toBe(true);
    expect(rightStripHtml(true)).toContain('aria-pressed="true"');
    toggleProps();
    expect(propsFold.get().open).toBe(false);
    expandProps();
    expect(propsFold.get().open).toBe(true);
  });

  it("keeps the choice for this browser", () => {
    const kept = new Map<string, string>();
    globalThis.localStorage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) } as Storage;
    try {
      setPropsOpen(false);
      expect(kept.get("plot.propsOpen.v2")).toBe("0");
      setPropsOpen(true);
      expect(kept.get("plot.propsOpen.v2")).toBe("1");
      // Shut for the page's room, it is still open on his next visit.
      shutPropsForRoom();
      expect(propsFold.get().open).toBe(false);
      expect(kept.get("plot.propsOpen.v2")).toBe("1");
    } finally {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  });

  it("knows a window with no room for both side panels", () => {
    expect(roomForBothPanels(820, 320, 264, 96)).toBe(false);
    expect(roomForBothPanels(1024, 320, 264, 96)).toBe(false);
    expect(roomForBothPanels(1180, 320, 264, 96)).toBe(true);
    expect(roomForBothPanels(1440, 320, 264, 96)).toBe(true);
  });

  // Isaiah, 2026-12-24: two collapse buttons side by side made no sense. The strip's one stays.
  it("has one collapse button, the strip's, and no float or pin", () => {
    const head = renderPropsHeaderHtml({ document: job(), busy: false });
    expect(head).not.toContain("data-props-");
    expect((head + rightStripHtml(true)).match(/data-props-(?:toggle|collapse)/g)).toEqual(["data-props-toggle"]);
  });

  it("puts Survey's Expand menu at the end of the selection bar while the panel is shut", () => {
    const facts = { count: 1, devices: 1, oneName: "C-1-01", canMoveSheet: false, hasClosets: false };
    expect(selectionBarButtons(facts).map((button) => button.id)).not.toContain("expand");
    expect(selectionBarButtons({ ...facts, expand: true }).at(-1)).toMatchObject({ id: "expand", label: "Expand menu", icon: "expandMenu" });
    // A read-only job still opens the panel to read it.
    expect(selectionBarButtons({ ...facts, readOnly: true, expand: true }).map((button) => button.id)).toEqual(["expand"]);
    expect(iconNames()).toEqual(expect.arrayContaining(["expandMenu", "panelRight"]));
  });
});

describe("the header fits at 1440", () => {
  it("Issue names the revision that goes out next", () => {
    const document = job();
    expect(issueRowHtml(document, false)).toContain(">Issue Revision 0…<");
    const issued = { ...document, issues: [{ number: "0" }] } as never;
    expect(issueRowHtml(issued, false)).toContain(">Issue Revision 1…<");
    expect(issueRowHtml(issued, false)).toContain("The final PDF, marked Revision 1");
    const lettered = { ...document, issues: [{ number: "A" }] } as never;
    expect(issueRowHtml(lettered, false)).toContain(">Issue Revision B…<");
    expect(issueRowHtml(createProject({ name: "Empty" }), false)).toMatch(/disabled>.*Add a Page first/);
  });

  it("has no Export button of its own and no chevron", () => {
    const html = headActionsHtml({ document: job(), busy: false });
    expect(html).not.toContain("head-export");
    expect(html).not.toContain("data-props-expand ");
    // Issue is a row of Share's menu, not a blue button (Isaiah, Dec 30, KAL-1071).
    expect(html).not.toContain("p-btn is-primary");
  });
});

describe("the Page view: three groups, nothing twice", () => {
  it("groups Page, Underlay and Prints, and keeps the Block count behind More", () => {
    const document = job();
    const html = pageRailHtml(document, sheetOf(document));
    const at = (needle: string): number => html.indexOf(needle);
    expect(at('data-pp-sect="page-card"')).toBeGreaterThan(-1);
    expect(at('data-pp-sect="page-card"')).toBeLessThan(at('data-pp-sect="page-underlay"'));
    expect(at('data-pp-sect="page-underlay"')).toBeLessThan(at('data-pp-sect="page-prints"'));
    // In the set prints from the Prints group, its help a tooltip, not a line.
    const prints = html.slice(at('data-pp-sect="page-prints"'));
    expect(prints).toContain("data-pc-in-set");
    expect(html).not.toContain("pc-in-set-note\">It is in the page count");
    // The card's mark rides on each group, so its boxes still work there.
    expect(html).toMatch(/data-page-card="plan"[^>]*data-pp-sect="page-prints"/);
    // Rare things behind More.
    const more = at("data-rail-more");
    expect(more).toBeGreaterThan(-1);
    expect(at(">Blocks<")).toBeGreaterThan(more);
    expect(at('data-pp-sect="floor-areas"')).toBeGreaterThan(more);
  });

  it("has no Show boxes: what prints on a plan has one home, its rows in Layers", () => {
    let document = job();
    const blockId = document.stencil.blocks[0]!.id;
    document = applyAction({ document, action: { type: "dropDevice", blockId, sheetId: "B1", xIn: 10, yIn: 10 } });
    const html = pageRailHtml(document, sheetOf(document));
    expect(html).not.toContain("data-pc-layer-show");
    expect(html).not.toContain('aria-label="What this plan shows"');
    expect(html).toContain("data-pc-open-layers");
    expect(html).toContain(`data-forward='[data-left-panel="layers"][aria-pressed="false"]'`);
  });
});
