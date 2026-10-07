import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { applyAction, createProject } from "../src/document/index.ts";
import { renderSheetTabStripHtml } from "../src/shell/title-bar.ts";
import { renderBottomStripHtml } from "../src/shell/zoom-control.ts";
import { GRID_LABEL_ROOM, LABEL_ROOM, layoutPages, PAGE_GAP } from "../src/shell/whole-set-layout.ts";
import { PX_PER_IN } from "../src/sheet/camera.ts";

/** UI and print audit, round 6 (docs/ui/audit-ui/ROUND-6.md): one test per fix. */

describe("UI audit 6", () => {
  it("puts the Views button at the end of the Sheet tab card, not the bottom strip", () => {
    const d = applyAction({ document: createProject({ name: "Views" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const tabs = renderSheetTabStripHtml({ document: d, selectedSheetId: "B1", busy: false });
    expect(tabs).toContain("data-split-menu");
    expect(tabs).toContain('aria-label="Views"');
    expect(renderBottomStripHtml({ scaleLabel: "3/64\" = 1'-0\"" })).not.toContain("data-split-menu");
  });

  it("opens the Views menu under the button when it sits in the top half", () => {
    const view = readFileSync(new URL("../src/shell/split-view.ts", import.meta.url), "utf8");
    expect(view).toContain("r.top > innerHeight / 2 ? r.top - 4 : r.bottom + 4");
  });

  it("leaves a name room clear of the page above in both whole-set layouts", () => {
    const pages = Array.from({ length: 12 }, (_, i) => ({ sheetId: `G${i + 1}`, section: "G", widthIn: 17, heightIn: 11 }));
    for (const arrange of ["column", "grid"] as const) {
      const rects = layoutPages(pages, arrange);
      const rows = [...new Set(rects.map((r) => r.y))].sort((a, b) => a - b);
      expect(rows[1]! - (rows[0]! + 11 * PX_PER_IN)).toBeCloseTo(arrange === "grid" ? PAGE_GAP + GRID_LABEL_ROOM : PAGE_GAP + LABEL_ROOM, 6);
    }
    expect(LABEL_ROOM).toBeGreaterThanOrEqual(1.2 * PX_PER_IN);
    expect(GRID_LABEL_ROOM).toBeGreaterThanOrEqual(4.8 * PX_PER_IN);
    const page = readFileSync(new URL("../src/sheet/set-page.ts", import.meta.url), "utf8");
    // Bughunt 13: never a chip on the page; the name is cut to the gap above and stays clear of the page above.
    expect(page).toContain("this.box.room * cam.zoom - LABEL_CLEAR_PX / 2");
    expect(page).not.toContain("is-inside");
  });

  it("makes a Pending RFI's words a growing text box that prints on one line", () => {
    const panel = readFileSync(new URL("../src/shell/front-rfi-panel.ts", import.meta.url), "utf8");
    expect(panel).toContain('ppKit.area({ edit: "front-rfi-description"');
    expect(panel).toContain('.value.replace(/\\s+/g, " ").trim()');
    const kit = readFileSync(new URL("../src/shell/selection-panel.ts", import.meta.url), "utf8");
    expect(kit).toContain("return rfiFieldAction(field) ?? null;");
  });

  it("puts a supply's balloon under its words, never on them", () => {
    const art = readFileSync(new URL("../src/document/panel-layout/draw-verkada.ts", import.meta.url), "utf8");
    // Four lines start inside the board (slice 11 leftover); the balloon still goes under the words.
    expect(art).toContain("const under = fits ? ink.boxWords(");
    expect(art).toContain("Math.max(y + h * 0.4, under + r + 0.03)");
  });
});
