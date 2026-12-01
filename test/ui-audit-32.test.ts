import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import { gridViewOf } from "../src/sheet/schedule-grid-map.ts";
import { sectionOptions } from "../src/sheet/sheet-manage.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

// UI audit 32 (docs/ui/audit-ui/ROUND-32.md).
describe("the Section list in a Sheet's menu and in Add a Sheet (UI audit 32)", () => {
  const doc = createProject({ name: "Audit 32", now: new Date("2026-10-14T00:00:00Z") });
  const labels = (html: string): string[] => [...html.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map((m) => m[1]!);

  it("names a Section with no title as the Sheets panel does, never a bare letter", () => {
    const shown = labels(sectionOptions(doc, "B"));
    expect(shown.slice(0, 6)).toEqual(["A · Cover", "B · Floor plans", "C · Risers", "D · Schedules", "Section E", "Section F"]);
    expect(shown.every((label) => label.length > 1)).toBe(true);
    expect(shown).toHaveLength(26);
  });

  it("marks the Section asked for, and both lists use it", () => {
    expect(sectionOptions(doc, "E")).toContain('<option value="E" selected>Section E</option>');
    expect(readFileSync("src/sheet/sheet-menu.ts", "utf8")).toContain("sectionOptions(doc, where.letter)");
    expect(readFileSync("src/sheet/sheet-add.ts", "utf8")).toContain("sectionOptions(doc, start)");
  });
});

describe("the Patching Schedule's Tag stays put (UI audit 32)", () => {
  it("has Closet before Tag once the job has a closet, the case the grid pins", () => {
    const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    expect(gridViewOf(school, "patching").columns.slice(0, 2).map((column) => column.key)).toEqual(["closet", "tag"]);
    expect(gridViewOf(school, "camera").columns[0]?.key).toBe("tag");
    const empty = createProject({ name: "Audit 32", now: new Date("2026-10-14T00:00:00Z") });
    expect(gridViewOf(empty, "patching").columns[0]?.key).toBe("tag");
  });

  it("marks the key column on the grid and pins Tag there, with Closet scrolling under it", () => {
    const grid = readFileSync("src/sheet/schedule-grid.ts", "utf8");
    expect(grid).toContain("host.dataset.keyX = String(key);");
    expect(grid).toContain("medium: index === key");
    const css = readFileSync("src/styles/panels.css", "utf8");
    const block = css.slice(css.indexOf('.sc-grid[data-key-x="1"]'));
    expect(block).toMatch(/td\[data-x="1"\] \{\s*position: sticky;\s*left: 50px;/);
    expect(block).toMatch(/td\[data-x="0"\] \{\s*position: static;/);
  });
});

describe("Export names the file it saved (UI audit 32)", () => {
  it("says the file's name, not just the schedule's", () => {
    const main = readFileSync("src/main.ts", "utf8");
    // Every export's status leads with the file it saved: both schedule exports, the Markups
    // export (markups-panel.ts), and the ones added since (Labor card, per-table exports). A count
    // pinned at 3 broke each time a new export joined them, though each named its file.
    const exported = [...main.matchAll(/setStatus\(`Exported ([^`]*)`\)/g)].map((match) => match[1]!);
    expect(exported.length).toBeGreaterThanOrEqual(3);
    expect(exported.filter((words) => !words.startsWith("${file}"))).toEqual([]);
    expect(main).not.toContain("Exported ${scheduleStatusName(kind)}");
  });
});
