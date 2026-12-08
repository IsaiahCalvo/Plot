import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(path.join(__dirname, "..", file), "utf8");

/**
 * #822: the "Selecting Viewport" words stayed on top of the Issue dialog at 1280x712, over its title and
 * close X. The rule that hides them looked only for a dialog on the body itself; Issue, Delete, Duplicate
 * and the schedule dialogs sit in their slot's .dialog-host (main.ts dialogSlot).
 */
describe("#822: a dialog in its slot hides the frame pick's words and lowers the selection bar", () => {
  const css = read("src/styles/edit.css");
  const main = read("src/main.ts");

  it("puts Issue's dialog in a .dialog-host slot", () => {
    expect(main).toContain('${dialogSlot("print", printDialog)}');
    expect(main).toContain('return `<div class="dialog-host" data-dialog-host="${name}">${slot(`dialog-${name}`, html)}</div>`;');
  });

  it("hides the words for a dialog on the body or in a slot", () => {
    expect(css).toContain("body:has(> .dialog-backdrop, .dialog-host > .dialog-backdrop) .frame-pick-hint {");
    expect(css).not.toContain("body:has(> .dialog-backdrop) .frame-pick-hint {");
  });

  it("keeps the selection bar under a dialog in a slot too", () => {
    expect(css).toContain("body:has(> .dialog-backdrop, .dialog-host > .dialog-backdrop) .selection-bar {");
  });
});
