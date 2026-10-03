import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/model.ts";
import { renderLeftSideHtml } from "../src/shell/left-panel.ts";
import { renderStencilHtml } from "../src/sheet/stencil.ts";
import { renderFileMenuHtml } from "../src/sheet/chrome-ui.ts";
import { clampLeftPanelWidth, LEFT_PANEL_MAX, LEFT_PANEL_MIN, leftPanelResizeHtml } from "../src/shell/panel-resize.ts";

/** Rayon parity 4 (docs/ui/build-v4/RAYON-PARITY-4.md). */

const chrome = readFileSync("src/styles/chrome.css", "utf8");
const rule = (selector: string): string => {
  const at = chrome.indexOf(`${selector} {`);
  return at < 0 ? "" : chrome.slice(at, chrome.indexOf("}", at));
};

describe("Rayon parity 4: the left panel's width drags at its edge", () => {
  it("stays between Rayon's 264 and 528 px", () => {
    expect([LEFT_PANEL_MIN, LEFT_PANEL_MAX]).toEqual([264, 528]);
    expect(clampLeftPanelWidth(100)).toBe(264);
    expect(clampLeftPanelWidth(400.4)).toBe(400);
    expect(clampLeftPanelWidth(900)).toBe(528);
    expect(clampLeftPanelWidth(Number.NaN)).toBe(264);
  });

  it("puts a 6 px e-resize handle with no line inside the left panel", () => {
    const document = applyAction({ document: createProject({ name: "Desk Job" }), action: { type: "createSheet", section: "B", name: "Sheet B1", buildingFloor: 1 } });
    const sheet = document.sections.flatMap((section) => section.sheets)[0]!;
    const html = renderLeftSideHtml({
      document,
      sheet,
      busy: false,
      stencilHtml: renderStencilHtml({ document, pendingBlockId: null, selectedDeviceId: null }),
      fileHtml: renderFileMenuHtml({ open: false, projectName: "Desk Job", renameName: "Desk Job", renameError: "", busy: false }),
      fileOpen: false,
      pendingMarkerNoteId: null,
      pendingMarkerPuff: false,
    });
    const panel = html.slice(html.indexOf("data-left-panel-host"));
    expect(panel).toContain("data-left-resize");
    expect(leftPanelResizeHtml()).toMatch(/role="separator"[^>]*aria-orientation="vertical"/);
    expect(leftPanelResizeHtml()).toContain('aria-valuemin="264"');
    const css = rule(".panel-resize");
    expect(css).toContain("width: 6px");
    expect(css).toContain("cursor: e-resize");
    expect(css).not.toMatch(/background|border/);
    // The phone drawer has no handle.
    expect(chrome).toMatch(/\.is-phone \.panel-resize \{\s*display: none;/);
  });

  it("drives one token, so the canvas, tabs and Schedule card follow the panel", () => {
    const source = readFileSync("src/shell/panel-resize.ts", "utf8");
    expect(source).toContain('setProperty("--w-left-rail"');
    expect(rule(".left-panel")).toContain("width: var(--w-left-rail)");
  });
});

describe("Rayon parity 4: the open Sheet's tab is never under the list button", () => {
  it("settles the strip's overflow before it scrolls the open tab into view", () => {
    const source = readFileSync("src/shell/sheet-strip.ts", "utf8");
    const body = source.slice(source.indexOf("export function syncSheetStrip"));
    expect(body.indexOf("paintEdges(rail)")).toBeGreaterThan(0);
    expect(body.indexOf("paintEdges(rail)")).toBeLessThan(body.indexOf("box.right > view.right"));
  });
});
