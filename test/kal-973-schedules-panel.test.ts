import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import { renderSchedulesListHtml } from "../src/sheet/schedule-ui.ts";

/** KAL-973: the Schedules panel and the docked schedule's head. */

describe("the Schedules panel", () => {
  it("puts a schedule with 0 doors under the ones in use, the access card too", () => {
    const html = renderSchedulesListHtml({ document: createProject({ name: "Empty" }), open: null });
    const card = (kind: string): string => html.match(new RegExp(`<button[^>]*data-open-schedule="${kind}"`))![0];
    expect(html).toContain("Card readers · 0 doors");
    expect(card("access")).toContain("is-empty");
    expect(card("door")).toContain("is-empty");
    expect(card("cableTypes")).not.toContain("is-empty");
  });

  it("drops an empty card's count under a long name, so the name never breaks over four lines", () => {
    expect(readFileSync("src/styles/panels.css", "utf8")).toMatch(/\.sc-card\.is-empty \.sc-card-text \{\s*flex-flow: row wrap;/);
  });
});

describe("the selection bar in a docked schedule's head", () => {
  it("gives the sync line its whole width back once the bar is not beside it", () => {
    const bar = readFileSync("src/sheet/selection-bar.ts", "utf8");
    expect(bar).toContain("if (!where.squeeze || slot === where.slots?.[0]) letSyncGrow();");
  });
});

describe("an Excel file with no tag column", () => {
  it("names both headings a schedule can print it under", async () => {
    const { parseScheduleTable } = await import("../src/document/schedule.ts");
    expect(() => parseScheduleTable([["Foo", "Bar"], ["1", "2"]])).toThrow("Plot can't find a Tag or Block Name column. Keep the header row with the rows.");
  });
});
