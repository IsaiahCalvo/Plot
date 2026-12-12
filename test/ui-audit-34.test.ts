import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderLandingResultsHtml, renderOpenPlotsDialogHtml, type LandingPlot } from "../src/sheet/chrome-ui.ts";
import { slotSpot } from "../src/sheet/selection-bar-pick.ts";

// UI audit 34 (docs/ui/audit-ui/ROUND-34.md).
describe("the Selecting bar for a split view pane's row sits off the rows (UI audit 34)", () => {
  const bar = readFileSync("src/sheet/selection-bar.ts", "utf8");

  it("looks for a pane before a docked schedule's head", () => {
    const slots = bar.slice(bar.indexOf("function headSlots("));
    expect(slots.indexOf('grid.closest("[data-split-pane]")')).toBeLessThan(slots.indexOf('grid.closest(".schedule-card")'));
    expect(bar).toContain("if (pane) return paneSlots(pane);");
  });

  it("uses the band above the grid, right of the pane's title card and inside the pane's right edge", () => {
    const pane = bar.slice(bar.indexOf("function paneSlots("));
    expect(pane).toContain('querySelector(":scope > .split-head")');
    expect(pane).toContain('querySelector(":scope > .split-body")');
    expect(pane).toContain("left: boxOf(head).right + GAP, top: p.top, right: p.right - GAP, bottom: boxOf(body).top");
  });

  it("sits right-aligned in that band, level with the title card", () => {
    // The Patching Schedule in the lower pane at 1366 x 768: pane 308 to 1102 from 463, title card ends at 513, grid from 509.
    const band = { left: 521, top: 463, right: 1094, bottom: 509 };
    expect(slotSpot([band], 301, 38)).toEqual({ left: 793, top: 467 });
    // The card is 30 px tall at 471, so both are centered on 486.
    expect(467 + 38 / 2).toBe(471 + 30 / 2);
  });

  it("goes back over the rows when the pane is too narrow for it", () => {
    expect(slotSpot([{ left: 521, top: 463, right: 760, bottom: 509 }], 301, 38)).toBeNull();
  });
});

describe("the job desk (UI audit 34)", () => {
  const plot = (name: string, jobFolder: string): LandingPlot => ({ name, path: `${jobFolder}/${name}`, jobFolder, modifiedAt: "2026-10-14T07:46:00Z" });

  it("sorts by the name each row shows, so School comes before School Annex", () => {
    const html = renderLandingResultsHtml([plot("School Annex.plt", "School"), plot("School.plt", "School"), plot("Broken.plt", "Broken")], { sort: "name", query: "" });
    const titles = [...html.matchAll(/landing-row-title">([^<]+)</g)].map((m) => m[1]);
    expect(titles).toEqual(["Broken", "School", "School Annex"]);
  });

  it("names the Open dialog as the File menu does, and its empty note as the Projects page does", () => {
    const full = renderOpenPlotsDialogHtml({ plots: [plot("School.plt", "School")], openPath: null, busy: false });
    expect(full).toContain(">Open a Document</h2>"); // CONTEXT.md: on screen the file is a Document (Isaiah, 2026-12-07)
    expect(full).not.toContain("PLT</h2>");
    const empty = renderOpenPlotsDialogHtml({ plots: [], openPath: null, busy: false });
    expect(empty).toContain("No Documents yet. New Document makes one.");
    expect(empty).not.toContain("No PLTs");
  });

  it("says a taken Project name under its field only, not again on the page behind", () => {
    const main = readFileSync("src/main.ts", "utf8");
    expect(main).toContain("if (/already exists/.test(message)) state.nameError = message;\n    else setStatus(message, \"error\");");
  });
});
