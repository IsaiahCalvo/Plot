import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { headerMenuItems } from "../src/sheet/schedule-columns.ts";
import { dockSpan } from "../src/sheet/schedule-dock.ts";

/** KAL-973: small looks on the desk. */

const css = (name: string): string => readFileSync(`src/styles/${name}.css`, "utf8");
const rule = (sheet: string, selector: string): string => sheet.slice(sheet.indexOf(`${selector} {`)).split("}")[0]!;

describe("desk looks", () => {
  it("draws the keyboard ring inside a segmented control's item, since the control clips what sits outside it", () => {
    expect(rule(css("components"), ".p-seg")).toContain("overflow: hidden");
    for (const [sheet, selector] of [
      ["components", ".p-seg-item input:focus-visible + span"],
      ["states", ":is(#app, body) .p-seg-btn:focus-visible"],
      ["terminal-editor", ".te-views .p-seg-btn:focus-visible"],
    ] as const) {
      expect(rule(css(sheet), selector)).toMatch(/outline: 2px solid var\(--focus\);\s*outline-offset: -2px;/);
    }
  });

  it("keeps Issue's five revision fields 6 px apart, each row as tall as its field", () => {
    expect(rule(css("panels"), ".dialog-backdrop .print-record-fields label.p-row")).toContain("min-height: 32px");
  });

  it("draws the sheet of paper down to the canvas's own last pixel", () => {
    // Half a pixel past both ends (KAL-972), where this pinned a whole one at the foot.
    expect(rule(css("desk"), ".paper-slot::before")).toContain("bottom: -0.5px");
  });

  it("lets a schedule's … menu grow to its longest row, not wrap it", () => {
    const menu = rule(css("panels"), "\n.sc-menu");
    expect(menu).toContain("width: max-content");
    expect(menu).toContain("min-width: 180px");
  });

  it("puts a filled table under the tab strip and over the Properties panel", () => {
    expect(rule(css("chrome"), ".is-schedule-full .app.has-schedule .desk-stack:not(.is-phone) .region-right-rail")).toContain("z-index: auto");
    expect(readFileSync("src/sheet/schedule-dock.ts", "utf8")).toContain("full ? area - top : height");
    const at = { canvasLeft: 308, canvasRight: 1132, railRight: 44, windowWidth: 1440 };
    // Filled, it stops at the strip of icons on the right; Full width still runs to the edge.
    expect(dockSpan({ ...at, wide: true, stripLeft: 1396 })).toEqual({ left: 44, right: 44 });
    expect(dockSpan({ ...at, wide: true })).toEqual({ left: 44, right: 0 });
  });

  it("says in the header's own word which column always shows", () => {
    const [row] = headerMenuItems({ kind: "camera", column: { key: "tag", title: "Block Name" }, onHide: () => undefined, onShowAll: () => undefined });
    expect(row).toMatchObject({ title: "Block Name always shows", disabled: true });
  });

  it("draws a field of several lines with the same edge as a field of one, so an empty one reads as a field", () => {
    const area = rule(css("panels"), ".pp-input.pp-text textarea");
    expect(area).toContain("border: 1px solid var(--edge)");
    expect(area).toContain("background: var(--panel)");
    expect(rule(css("panels"), ".pp-input.pp-text textarea:hover")).toContain("background: var(--fill)");
  });

  it("asks for your own RFI number, not one company's", () => {
    expect(readFileSync("src/shell/front-rfi-panel.ts", "utf8")).toContain('placeholder: "Your no."');
  });

  it("gives Add a Page and a tab's menu the one field look", () => {
    const sheet = css("sheets-history");
    expect(sheet).not.toMatch(/\.sheet-add \.menu-field input/);
    expect(rule(sheet, ".sheet-add .menu-field select")).toMatch(/border: 1px solid var\(--edge\);[\s\S]*background: var\(--panel\);/);
    expect(rule(sheet, ".sheet-add .menu-field select:focus")).toContain("border-color: var(--ink-muted)");
  });

  it("keeps an attached document's words and its button off the field above", () => {
    expect(rule(css("panels"), ".fp-attach .pp-note.fp-attach-pdf")).toContain("margin: var(--sp-1) 0 0");
    expect(rule(css("panels"), ".fp-attach .pp-actions")).toContain("padding: var(--sp-15) 0");
  });

  it("gives a revision's fields the same gap as the panel's other fields", () => {
    expect(rule(css("panels"), ".rev-fields")).toMatch(/display: flex;\s*flex-direction: column;\s*gap: var\(--sp-2\);/);
  });
});
