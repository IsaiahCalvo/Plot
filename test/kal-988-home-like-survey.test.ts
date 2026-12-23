import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bulkMenuHtml, docMenuHtml, docRowHtml } from "../src/shell/home-docs.ts";
import { nextSelection } from "../src/shell/home-ledger.ts";
import { homeToastHtml, homeToastMs } from "../src/shell/home-toast.ts";
import type { LandingPlot } from "../src/sheet/chrome-ui.ts";

/** KAL-988: what Home shares with Survey works, moves and looks as Survey's does. */
const css = readFileSync("src/styles/home.css", "utf8");
const main = readFileSync("src/main.ts", "utf8");
const tooltip = readFileSync("src/shell/tooltip.ts", "utf8");
const plot = { path: "Adelphi/Security.plt", name: "Security.plt", projectName: "Security", jobFolder: "Adelphi", modifiedAt: "2026-12-01T10:00:00Z" } as unknown as LandingPlot;

describe("picking rows", () => {
  const order = ["a", "b", "c", "d", "e"];
  it("a Shift click picks the run from the anchor and nothing else", () => {
    const first = nextSelection({ order, selected: new Set(["d", "e"]), anchor: "d", id: "b", mode: "run" });
    expect([...first.selected]).toEqual(["b", "c", "d"]);
    const second = nextSelection({ order, selected: first.selected, anchor: first.anchor, id: "e", mode: "run" });
    expect([...second.selected]).toEqual(["d", "e"]);
    expect(second.anchor).toBe("d");
  });
  it("Select mode adds the run to the rest", () => {
    expect([...nextSelection({ order, selected: new Set(["a", "d"]), anchor: "d", id: "e", mode: "range" }).selected].sort()).toEqual(["a", "d", "e"]);
  });
  it("shows each row's check in Select mode and once two are picked", () => {
    expect(docRowHtml(plot, { picked: false, canDelete: true })).toContain('data-home-check="');
    expect(css).toContain(".home-ledger-grid:not(.is-selecting) .home-row-check[class] { display: none; }");
    expect(css).toContain(".home-ledger:has([data-home-bulk-pane]) .home-ledger-grid:not(.is-selecting) .home-row-check[class] { display: flex; }");
  });
});

describe("the right-click menu", () => {
  it("acts on the whole selection when the row is one of several picked", () => {
    const html = bulkMenuHtml(3, { canDelete: true, canShare: true });
    const words = [...html.matchAll(/<span>([^<]+)<\/span><\/button>/g)].map((each) => each[1]);
    expect(words).toEqual(["Download", "Move to project…", "Copy to project…", "Duplicate", "Add labels…", "Share", "Delete 3 documents"]);
    expect(bulkMenuHtml(2, { canDelete: false, canShare: false })).not.toContain("Delete");
  });
  it("keeps Details for a phone, which has no Preview pane", () => {
    expect(docMenuHtml(plot, { canDelete: true })).toContain("home-phone-only");
    expect(css).toMatch(/\.home-phone-only,\s*#app \.home-menu \.home-phone-only \{ display: none; \}/);
  });
  it("holds Tab: the menu closes and its button takes the focus", () => {
    const keys = main.slice(main.indexOf("function bindHomeMenu("), main.indexOf("function openRowContextMenu("));
    expect(keys).toMatch(/event\.key === "Tab"\) \{[^}]*event\.preventDefault\(\);\s*closeHomeMenus\(\);\s*back\(\);/);
  });
});

describe("toasts", () => {
  it("keep Survey's clocks: a note 3s, trouble 9s, an Undo 5s for one file and 6s for more", () => {
    expect(homeToastMs({ text: "Saved" })).toBe(3000);
    expect(homeToastMs({ text: "No", kind: "error" })).toBe(9000);
    expect(homeToastMs({ text: "Careful", kind: "warn" })).toBe(9000);
    expect(homeToastMs({ text: "Moved to Archive", undo: "one" })).toBe(5000);
    expect(homeToastMs({ text: "Moved 2 documents to Archive", undo: "many" })).toBe(6000);
  });
  it("a click puts one away; a caution carries a triangle, not colour alone", () => {
    expect(homeToastHtml({ text: "Saved" })).toContain('data-tip="Dismiss"');
    expect(homeToastHtml({ text: "Careful", kind: "warn" })).toContain("home-toast-icon");
    expect(css).toMatch(/\.home-toast-action \{[^}]*text-decoration: underline;/);
  });
});

describe("tooltips", () => {
  it("hang under a Home or dialog control, 10px away, and show at once on Tab", () => {
    expect(tooltip).toContain('anchor.closest(TIP_BELOW) ? "bottom" : "top"');
    expect(tooltip).toContain("const GAP_PX = { top: 10, bottom: 10, left: 8, right: 8 } as const;");
    expect(tooltip).toContain('document.addEventListener("focusin", onFocusIn);');
  });
});
