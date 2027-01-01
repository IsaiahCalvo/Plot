import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import { NEXT_STEP_TARGET } from "../src/document/next-step.ts";
import { resetChromeState, setChromeState, toggleLeftPanel, type LeftPane } from "../src/shell/chrome-state.ts";
import { renderLeftSideHtml } from "../src/shell/left-panel.ts";
import { RAIL_BUTTONS, resetRailSeats, syncRailSeats } from "../src/shell/pane-families.ts";
import { renderStencilHtml } from "../src/sheet/stencil.ts";

// Isaiah, 2026-12-30: "The left rail is super crowded. Everything in the left rail, is that all truly
// necessary?" Panels that are two sides of one job share a button, and each is a tab in the open panel.

const document = createProject({ name: "Rail Job" });
const leftSide = (): string =>
  renderLeftSideHtml({ document, sheet: null, busy: false, stencilHtml: renderStencilHtml({ document, pendingBlockId: null, selectedDeviceId: null }), fileHtml: "", fileOpen: false, pendingMarkerNoteId: null, pendingMarkerPuff: false });
const rail = (html: string): string => html.slice(html.indexOf('class="rail-list"'), html.indexOf("icon-rail-foot"));
const pane = (html: string, name: string): string => html.slice(html.indexOf(`data-left-pane="${name}"`)).split("data-left-pane=")[1]!;

const reset = (): void => {
  resetChromeState();
  resetRailSeats();
};
beforeEach(reset);
afterEach(reset);

describe("the shorter left rail (KAL-1070)", () => {
  it("has seven panel buttons under Menu, and every panel is still in one of them", () => {
    expect(rail(leftSide()).match(/data-rail-seat=/g)).toHaveLength(7);
    const all: LeftPane[] = ["sheets", "search", "layers", "stencil", "schedules", "typicals", "closets", "links", "notes", "markups"];
    expect(RAIL_BUTTONS.flatMap((button) => button.seats.map((seat) => seat.pane)).sort()).toEqual([...all].sort());
  });

  it("says in its tip what a shared button holds", () => {
    const html = rail(leftSide());
    for (const words of ["Blocks and Typicals", "Closets and Links", "Keynotes and Annotations"]) expect(html).toContain(`data-tip="${words}"`);
  });

  it("puts the same tabs, in the same order, in each shared panel's head", () => {
    const html = leftSide();
    const tabs = (name: string): string[] => [...pane(html, name).matchAll(/class="stencil-tab"[^>]*>([^<]+)</g)].map((hit) => hit[1]!);
    expect(tabs("stencil")).toEqual(["Blocks", "Libraries", "Typicals"]);
    expect(tabs("typicals")).toEqual(["Blocks", "Libraries", "Typicals"]);
    expect(tabs("closets")).toEqual(["Closets", "Links"]);
    expect(tabs("links")).toEqual(["Closets", "Links"]);
    expect(tabs("notes")).toEqual(["Keynotes", "Annotations"]);
    expect(tabs("markups")).toEqual(["Keynotes", "Annotations"]);
    expect(tabs("schedules")).toEqual([]);
  });

  it("reads pressed while any of its panels is open, and opens the last one again", () => {
    toggleLeftPanel("links");
    expect(rail(leftSide())).toMatch(/data-left-panel="links" aria-pressed="true"[^>]*data-tip="Closets and Links"/);
    toggleLeftPanel("links");
    expect(rail(leftSide())).toMatch(/data-left-panel="links" aria-pressed="false"[^>]*data-tip="Closets and Links"/);
    setChromeState({ leftPanel: "closets" });
    const button = { dataset: { railSeat: "5", leftPanel: "links", tipKey: "" } };
    syncRailSeats({ querySelectorAll: () => [button] } as unknown as ParentNode);
    expect(button.dataset.leftPanel).toBe("closets");
  });

  it("leaves a way to Closets and Blocks for the Next card while the panel beside each is open", () => {
    for (const [open, wanted] of [["links", "closets"], ["typicals", "stencil"]] as const) {
      reset();
      toggleLeftPanel(open);
      expect(leftSide()).toMatch(new RegExp(`data-left-panel="${wanted}" aria-pressed="false"`));
    }
    expect(NEXT_STEP_TARGET.closet).toContain('[data-left-panel="closets"][aria-pressed="false"]');
  });
});
