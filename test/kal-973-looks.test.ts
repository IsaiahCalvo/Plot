import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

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
    expect(rule(css("desk"), ".paper-slot::before")).toContain("bottom: -1px");
  });
});
