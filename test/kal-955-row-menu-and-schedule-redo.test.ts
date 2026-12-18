import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { renderScheduleHtml } from "../src/sheet/schedule-ui.ts";
import { homeMenuPlace, MENU_MARGIN } from "../src/shell/home-menu-place.ts";
import { chromeEdits, chromeShapeDiff } from "../src/shell/sheet-paint.ts";

/**
 * KAL-955, two bugs Grok found on Dec 17:
 * - Plot #967: at 320 and 360 wide a Document row's ⋯ menu ran off the
 *   bottom of the window and could not scroll, so Download, Send, Share,
 *   Move, Copy and Delete were out of reach.
 * - Plot #968: Undo the last camera (0 rows), Redo it (1 row), and the Camera
 *   Schedule stayed blank: no headers, no row, though its head said 1 row.
 */

/** The row menu's eleven rows at 28px, 4px padding and the line before Delete: about 330px; 44px rows on touch, about 500px. */
const MENU = { width: 210, height: 500 };

describe("the Home row menu fits the window (#967)", () => {
  it("opens under its ⋯ when it fits, as before", () => {
    const place = homeMenuPlace({ kind: "button", top: 100, bottom: 124, right: 300 }, { width: 210, height: 330 }, { width: 1440, height: 900 });
    expect(place).toEqual({ left: 90, top: 128, up: false, maxHeight: null });
  });

  it("opens over its ⋯ when only that side has room, as before", () => {
    const place = homeMenuPlace({ kind: "button", top: 700, bottom: 724, right: 300 }, { width: 210, height: 330 }, { width: 1440, height: 900 });
    expect(place).toEqual({ left: 90, top: 366, up: true, maxHeight: null });
  });

  it("scrolls under a top row at 320 x 568, every row inside the window", () => {
    const window = { width: 320, height: 568 };
    const place = homeMenuPlace({ kind: "button", top: 150, bottom: 194, right: 44 }, MENU, window);
    expect(place.up).toBe(false);
    expect(place.top).toBe(198);
    expect(place.maxHeight).toBe(568 - MENU_MARGIN - 198);
    expect(place.top + place.maxHeight!).toBeLessThanOrEqual(window.height - MENU_MARGIN);
    expect(place.left).toBe(MENU_MARGIN);
    expect(place.left + MENU.width).toBeLessThanOrEqual(window.width - MENU_MARGIN);
  });

  it("scrolls over a lower row at 320 x 568, where Grok saw Details alone", () => {
    const window = { width: 320, height: 568 };
    const place = homeMenuPlace({ kind: "button", top: 430, bottom: 474, right: 44 }, MENU, window);
    expect(place.up).toBe(true);
    expect(place.top).toBe(MENU_MARGIN);
    expect(place.maxHeight).toBe(430 - 4 - MENU_MARGIN);
    expect(place.top + place.maxHeight!).toBeLessThanOrEqual(430 - 4);
  });

  it("scrolls under a top row at 360 x 640", () => {
    const place = homeMenuPlace({ kind: "button", top: 150, bottom: 194, right: 44 }, MENU, { width: 360, height: 640 });
    expect(place).toMatchObject({ up: false, top: 198, maxHeight: 640 - MENU_MARGIN - 198 });
  });

  it("takes the window's height when neither side has room for three rows (a phone on its side)", () => {
    // 98px over the ⋯ and 98px under it: the menu covers it and scrolls in the whole window.
    const place = homeMenuPlace({ kind: "button", top: 110, bottom: 150, right: 600 }, MENU, { width: 700, height: 260 });
    expect(place).toMatchObject({ top: MENU_MARGIN, maxHeight: 260 - 2 * MENU_MARGIN });
  });

  it("keeps a right-click menu inside the window too", () => {
    const place = homeMenuPlace({ kind: "point", x: 300, y: 300 }, MENU, { width: 360, height: 640 });
    expect(place.left + MENU.width).toBeLessThanOrEqual(360 - MENU_MARGIN);
    expect(place.top).toBeGreaterThanOrEqual(MENU_MARGIN);
    expect(place.top + (place.maxHeight ?? MENU.height)).toBeLessThanOrEqual(640 - MENU_MARGIN);
  });
});

describe("the Camera Schedule shows its grid after Undo and Redo (#968)", () => {
  const empty = newProjectDocument({ name: "Redo job" });
  const one = applyAction({ document: empty, action: { type: "dropDevice", blockId: "block-c", sheetId: "B1", xIn: 5, yIn: 5 } });
  const card = (document: typeof empty): string => renderScheduleHtml({ document, kind: "camera", selectedDeviceId: null });
  /**
   * The card's table and what follows it. On Plot Nightly the rest of the card (the head, the print menu)
   * matched between the two, as an Undo and Redo of the first camera left the print menu as it was, so the
   * paint wrote this part in place (Grok's pass 1217C; seen again on Dec 18).
   */
  const table = (document: typeof empty): string => {
    const html = card(document);
    return html.slice(html.indexOf('<div class="schedule-table-wrap'), html.lastIndexOf("</section>"));
  };

  it("draws the empty note at 0 rows and the grid slot at 1 row", () => {
    expect(card(empty)).toContain("sc-empty-row");
    expect(card(one)).toContain("data-schedule-grid-slot");
  });

  it("does not take 0 rows to 1 row as words written in place: the card is drawn again and the grid goes in", () => {
    // The empty note (a div holding a p) and the slot with its hint after it (a div, then a p) list the same
    // tags in the same order. Written in place, the hint landed inside an empty slot and no grid mounted.
    expect(table(empty)).toContain("sc-empty-row");
    expect(table(one)).toContain("sc-grid-hint");
    expect(chromeEdits(table(empty), table(one))).toBeNull();
    expect(chromeEdits(table(one), table(empty))).toBeNull();
    expect(chromeShapeDiff(table(empty), table(one))).toMatch(/^nesting at/);
  });

  it("still writes a change of words or attributes in place when the nesting holds", () => {
    expect(chromeEdits('<div class="a"><p>one</p></div>', '<div class="b"><p>two</p></div>')).toEqual([
      { index: 0, attrs: ' class="b"' },
      { index: 1, text: { was: "one", now: "two" } },
    ]);
    expect(chromeEdits("<div><p>one</p></div>", "<div></div><p>one</p>")).toBeNull();
  });
});
