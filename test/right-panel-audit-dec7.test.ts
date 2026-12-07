import { afterEach, describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/model.ts";
import { pageRailHtml } from "../src/shell/page-rail.ts";
import { issueButtonHtml, propsPanelButtonsHtml, renderPropsHeaderHtml } from "../src/shell/context-rail.ts";
import { collapseProps, expandProps, pickEnded, propsBodyShown, propsFold, propsMenuButton, resetPropsFold, setPropsPinned } from "../src/shell/props-fold.ts";
import { selectionBarButtons } from "../src/sheet/selection-bar-html.ts";
import { iconNames } from "../src/shell/icons.ts";

// The four right panel fixes from the Plot audit (Dec 7, 2026): a header that fits at 1440, a panel
// that opens on a pick and folds otherwise as Survey's does, no repeated controls, a shorter Page view.

function job() {
  return applyAction({ document: createProject({ name: "Maple" }), action: { type: "createSheet", section: "B", name: "Sheet B1", buildingFloor: 1 } });
}

function sheetOf(document: ReturnType<typeof job>) {
  return document.sections.flatMap((section) => section.sheets).find((item) => item.id === "B1")!;
}

const NONE = { picked: false, titleBlock: false };
const PICK = { picked: true, titleBlock: false };

afterEach(() => resetPropsFold());

describe("the panel opens on a pick and folds otherwise", () => {
  it("starts floating: folded with nothing picked, open on a pick", () => {
    resetPropsFold();
    expect(propsFold.get()).toEqual({ pinned: false, open: true, held: false });
    expect(propsBodyShown(propsFold.get(), NONE)).toBe(false);
    expect(propsBodyShown(propsFold.get(), PICK)).toBe(true);
    // Title block mode replaces the body with the title block's fields, so it opens too.
    expect(propsBodyShown(propsFold.get(), { picked: false, titleBlock: true })).toBe(true);
  });

  it("Collapse menu keeps it shut across picks until Expand menu", () => {
    collapseProps();
    expect(propsBodyShown(propsFold.get(), PICK)).toBe(false);
    expect(propsMenuButton(propsFold.get(), false)).toBe("expand");
    expandProps(true);
    expect(propsBodyShown(propsFold.get(), PICK)).toBe(true);
    expect(propsMenuButton(propsFold.get(), true)).toBe("collapse");
  });

  it("Expand menu with nothing picked opens the Page's settings, until a pick he made ends", () => {
    expandProps(false);
    expect(propsBodyShown(propsFold.get(), NONE)).toBe(true);
    pickEnded();
    expect(propsBodyShown(propsFold.get(), NONE)).toBe(false);
  });

  it("pinned, it docks and stays open with nothing picked, and has no Collapse menu", () => {
    collapseProps();
    setPropsPinned(true);
    expect(propsFold.get()).toMatchObject({ pinned: true, open: true });
    expect(propsBodyShown(propsFold.get(), NONE)).toBe(true);
    expect(propsMenuButton(propsFold.get(), true)).toBeNull();
    expect(propsPanelButtonsHtml(propsFold.get())).toContain('aria-pressed="true" aria-label="Unpin side panel"');
    setPropsPinned(false);
    expect(propsBodyShown(propsFold.get(), NONE)).toBe(false);
    expect(propsPanelButtonsHtml(propsFold.get())).toContain('aria-label="Pin to side panel"');
  });

  it("puts Survey's Expand menu at the end of the selection bar while the panel is shut", () => {
    const facts = { count: 1, devices: 1, oneName: "C-1-01", canMoveSheet: false, hasClosets: false };
    expect(selectionBarButtons(facts).map((button) => button.id)).not.toContain("expand");
    expect(selectionBarButtons({ ...facts, expand: true }).at(-1)).toMatchObject({ id: "expand", label: "Expand menu", icon: "expandMenu" });
    // A read-only job still opens the panel to read it.
    expect(selectionBarButtons({ ...facts, readOnly: true, expand: true }).map((button) => button.id)).toEqual(["expand"]);
    expect(iconNames()).toEqual(expect.arrayContaining(["expandMenu", "panelRight", "pin"]));
  });
});

describe("the header fits at 1440", () => {
  it("Issue names the revision that goes out next", () => {
    const document = job();
    expect(issueButtonHtml(document, false)).toContain(">Issue Revision 0<");
    const issued = { ...document, issues: [{ number: "0" }] } as never;
    expect(issueButtonHtml(issued, false)).toContain(">Issue Revision 1<");
    expect(issueButtonHtml(issued, false)).toContain('data-tip="Revision 0 went out. Issue checks the set, then makes revision 1."');
    const lettered = { ...document, issues: [{ number: "A" }] } as never;
    expect(issueButtonHtml(lettered, false)).toContain(">Issue Revision B<");
    expect(issueButtonHtml(createProject({ name: "Empty" }), false)).toMatch(/disabled data-tip="Add a Page to Issue"/);
  });

  it("has no Export button of its own and no chevron", () => {
    const html = renderPropsHeaderHtml({ document: job(), busy: false });
    expect(html).not.toContain("head-export");
    expect(html).not.toContain("data-props-expand ");
    expect(html.match(/p-btn is-primary/g)).toHaveLength(1);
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
