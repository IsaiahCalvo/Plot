import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allSheets } from "../src/document/index.ts";
import { frontRailParts } from "../src/shell/front-panel.ts";
import { frontOf } from "../src/document/front-matter.ts";
import { renderCreateProjectDialogHtml } from "../src/sheet/chrome-ui.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));

describe("edits draw before the file saves (UI audit 24)", () => {
  it("paints before every awaited save but the few that must not", () => {
    const lines = readFileSync("src/main.ts", "utf8").split("\n");
    const late: string[] = [];
    let prev = "";
    for (const line of lines) {
      if (/await persistOpen\(/.test(line) && prev !== "render();") late.push(/persistOpen\(([^)]*)\)/.exec(line)?.[1] ?? line);
      const code = line.trim();
      // Comments, and a focus put after the paint (a split Zone's name), keep the paint just before the save.
      if (!code || code.startsWith("//") || (prev === "render();" && /^(if \(\w+\) )?focus\w*\(\);$/.test(code))) continue;
      prev = code;
    }
    // The Issue waits on its PDF anyway; a title block flush has nothing new to draw; the drop paints and
    // keeps what it painted; the Patching Excel paints before its applied mark; a drag of a schedule or View
    // already shows where it went (a View's wheel zoom now paints first, UI audit 25); Add Notes paints, then
    // puts the caret in note 1.
    expect(late).toEqual([
      '"Saved the issue"',
      '"Saved title block"',
      '"Saved Device"',
      '"Saved Patching Schedule"',
      'size ? "Resized schedule" : "Moved schedule"',
      '"Moved View"',
      '"Saved Notes"',
    ]);
  });
});

describe("Legend symbols and Abbreviations rows (UI audit 24)", () => {
  const legend = allSheets(school).find((sheet) => sheet.id === "A2")!;
  const { windows } = frontRailParts(school, legend);

  it("are plain rows with an eye, never a whole-row button", () => {
    expect(windows).not.toMatch(/<button[^>]*class="seg-item fp-row/);
    // Each Legend row is its Block's group of printed rows (2026-10-20: one list, as the sheet prints).
    expect(windows).toMatch(/<div class="fp-words" role="listitem" data-front-legend-row="[^"]+"><div class="fp-row fp-line">/);
    expect(windows).toMatch(/<button type="button" class="row-toggle fp-toggle" data-front-legend="[^"]+" data-show="(on|off)" aria-pressed="(true|false)" aria-label="(Hide|Show) [^"]+ on the Legend"/);
    expect(windows).toMatch(/<button type="button" class="row-toggle fp-toggle" data-front-abbr-drop="ACP" data-own="0" aria-label="Take ACP off the Legend"/);
  });

  it("give a code you added an x that removes it outright", () => {
    expect(windows).not.toContain("data-front-abbr-remove");
    expect(windows).not.toContain('data-own="1"');
    const mine = { ...school, front: { ...frontOf(school), abbreviations: [{ code: "EOL", meaning: "End of Line Resistor" }] } };
    const own = frontRailParts(mine, legend).windows;
    expect(own).toMatch(/data-front-abbr-drop="EOL" data-own="1"/);
    expect(own.match(/data-own="1"/g)).toHaveLength(1);
  });

  it("show their buttons on hover, on focus, while pressed, and always on a touch screen", () => {
    const css = readFileSync("src/styles/panels.css", "utf8");
    expect(css).toMatch(/\.fp-row:hover \.fp-toggle,\n\.fp-row:focus-within \.fp-toggle,\n\.fp-toggle\[aria-pressed="true"\] \{\s*opacity: 1;/);
    // Faded, not hidden: a hidden button never takes Tab.
    expect(css).not.toMatch(/\.fp-toggle\.row-toggle \{[^}]*visibility: hidden/);
    expect(css).toMatch(/@media \(hover: none\) \{\s*\.fp-toggle\.row-toggle \{\s*opacity: 1;/);
  });
});

describe("New Project's Job folder (UI audit 24)", () => {
  it("wears the selects' chevron over the browser's triangle", () => {
    const html = renderCreateProjectDialogHtml({ jobFolder: "", projectName: "", jobFolders: ["School"], jobError: "", nameError: "", busy: false });
    expect(html).toMatch(/<span class="field-pick"><input id="job-folder"[^>]*\/><svg class="pp-caret"/);
    const css = readFileSync("src/styles/panels.css", "utf8");
    expect(css).toMatch(/\.field-pick input::-webkit-calendar-picker-indicator \{\s*opacity: 0;/);
  });
});
