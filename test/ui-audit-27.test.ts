import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { renderTypicalsPaneHtml, typicalsPaneState } from "../src/sheet/typicals-pane.ts";
import { notesLiveHtml } from "../src/sheet/notes-live-pane.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));

/** Library rows the pane shows, by code. */
function shownCodes(html: string): string[] {
  return [...html.matchAll(/<div class="ty-lib-row" data-ty-lib-hay="[^"]*" >\s*<span class="ty-code num">([^<]+)</g)].map((m) => m[1]!);
}

function allRows(html: string): number {
  return [...html.matchAll(/class="ty-lib-row"/g)].length;
}

describe("the EDC library's Search field (UI audit 27)", () => {
  afterEach(() => {
    typicalsPaneState.libraryQuery = "";
  });

  it("sits at the head of the library and shows every row when empty", () => {
    const html = renderTypicalsPaneHtml(school, true);
    expect(html).toContain('placeholder="Search by code or name"');
    expect(html.indexOf("data-ty-lib-search")).toBeLessThan(html.indexOf('class="ty-lib-row"'));
    expect(shownCodes(html).length).toBe(allRows(html));
    expect(html).toMatch(/data-ty-lib-none role="status" hidden/);
  });

  it("filters by code and by name, and keeps the words across a repaint", () => {
    typicalsPaneState.libraryQuery = "a1";
    const byCode = shownCodes(renderTypicalsPaneHtml(school, true));
    expect(byCode).toContain("A1");
    expect(byCode).toContain("A10");
    expect(byCode).not.toContain("A2");
    typicalsPaneState.libraryQuery = "card reader";
    const byName = shownCodes(renderTypicalsPaneHtml(school, true));
    expect(byName.length).toBeGreaterThan(0);
    expect(byName).not.toContain("W1");
    expect(renderTypicalsPaneHtml(school, true)).toContain('value="card reader"');
  });

  it("says plainly when nothing matches", () => {
    typicalsPaneState.libraryQuery = "zzz";
    const html = renderTypicalsPaneHtml(school, true);
    expect(shownCodes(html)).toEqual([]);
    expect(html).toContain("No Typicals match your search");
    expect(html).toContain("You searched for “zzz”.");
    expect(html).toContain("Clear search</button>");
  });
});

describe("the Notes pane's page-number hint (UI audit 27)", () => {
  it("sits under Page numbers in notes, not under the EDC notes library", () => {
    expect(notesLiveHtml()).toContain("Type { in a keynote, or press Insert page");
    expect(readFileSync("src/sheet/notes-library-pane.ts", "utf8")).not.toContain("Type { in a keynote");
  });
});
