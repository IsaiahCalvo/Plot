import type { Locator, Page } from "playwright";
import { describe, expect, it } from "vitest";
import { undoLabel, openSheet, drawRectangles, pagesWalk } from "./broken-feel-pages-kit.ts";

/**
 * The broken-feel audit (2026-11-10) on the pages Plot draws, with the test
 * site's Sample School: a row picked on a schedule page picks its Device on a
 * plan that is not on screen. Keys must not reach that plan, and the row must
 * show it is picked. Grid: /mnt/project-files/plot-ux/broken-feel-audit.md.
 *
 * The second half of the tests; the set-up is in broken-feel-pages-kit.ts.
 */

/**
 * Puts the keys on a control of a page that has just opened. The page takes the keys as it opens, and once more
 * when its plan is read, later on a slow machine: a person would press on once it stands, so the keys must have
 * held for a moment.
 */
async function holdKeys(page: Page, control: Locator): Promise<void> {
  await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false, undefined, { timeout: 15_000 });
  await focusHeld(control);
}

/** Puts the keys on a control and waits until they stay there: a late paint of the page can still take them. */
async function focusHeld(control: Locator): Promise<void> {
  for (let i = 0; i < 20; i += 1) {
    await control.focus();
    await control.page().waitForTimeout(500);
    if (await control.evaluate((el) => el === document.activeElement)) return;
  }
}

/** Puts the keys on the Sheet tabs. */
const fromTabs = (page: Page): Promise<void> => holdKeys(page, page.locator(".strip-split").first());

describe("keys on the pages Plot draws, in the browser (2)", () => {
  const walk = pagesWalk();
  const open = walk.open;

  it("Esc shuts an open closet card first, even with the keys outside it", async () => {
    const page = await open();
    await openSheet(page, "C1");
    const closet = (await page.locator("[data-desk]:not(.sp-desk) [data-open-closet]").first().boundingBox())!;
    await page.mouse.dblclick(closet.x + closet.width / 2, closet.y + closet.height / 2);
    await page.locator(".closet-card, [data-closet-card]").first().waitFor();
    // Tab walked out of the card, here straight to Leave Viewport.
    await page.locator(".mode-done").first().focus();
    await page.keyboard.press("Escape");
    // Esc left the Viewport and the card stayed up; no later Esc shut it.
    await page.waitForFunction(() => document.querySelector(".closet-card, [data-closet-card]") === null, undefined, { timeout: 5000 });
    expect(await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus)).toBe("viewport");
    await page.context().close();
  }, 120_000);

  it("with the keys alone, Tab on a schedule page picks the first row and then walks the rows", async () => {
    const page = await open();
    await openSheet(page, "D1");
    await fromTabs(page);
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false);
    // Read the picked row from the panel's words and its field values: two
    // Camera rows have the same words and differ only in their Tag field.
    const title = (): Promise<string> => page.evaluate(() => [document.querySelector(".props-panel")?.textContent ?? "", ...Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".props-panel input, .props-panel select"), (field) => field.value)].join(" | ").replace(/\s+/g, " ").trim());
    const before = await title();
    // Tab left the page for the tools: no row could be picked without the mouse.
    await page.keyboard.press("Tab");
    await page.waitForFunction((was) => [document.querySelector(".props-panel")?.textContent ?? "", ...Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".props-panel input, .props-panel select"), (field) => field.value)].join(" | ").replace(/\s+/g, " ").trim() !== was, before, { timeout: 5000 });
    const first = await title();
    expect(await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId)).toBe("D1");
    await page.keyboard.press("Tab");
    await page.waitForFunction((was) => [document.querySelector(".props-panel")?.textContent ?? "", ...Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".props-panel input, .props-panel select"), (field) => field.value)].join(" | ").replace(/\s+/g, " ").trim() !== was, first, { timeout: 5000 });
    await page.keyboard.press("Shift+Tab");
    await page.waitForFunction((was) => [document.querySelector(".props-panel")?.textContent ?? "", ...Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".props-panel input, .props-panel select"), (field) => field.value)].join(" | ").replace(/\s+/g, " ").trim() === was, first, { timeout: 5000 });
    expect(await page.evaluate(() => document.activeElement?.matches("[data-desk]") ?? false)).toBe(true);
    await page.keyboard.press("Escape");
    await page.waitForFunction((was) => [document.querySelector(".props-panel")?.textContent ?? "", ...Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".props-panel input, .props-panel select"), (field) => field.value)].join(" | ").replace(/\s+/g, " ").trim() === was, before, { timeout: 5000 });
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => document.activeElement?.matches(".dock-btn") ?? false, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("a left panel shut with its key while it holds the keys gives them to the plan", async () => {
    const page = await open();
    await openSheet(page, "B1");
    for (const shut of ["Alt+0", "Alt+5"]) {
      await page.keyboard.press("Alt+5");
      await page.waitForFunction(() => document.activeElement?.closest("[data-left-panel-host] .left-pane:not([hidden])") != null, undefined, { timeout: 5000 });
      await page.keyboard.press(shut);
      // The keys fell to nothing: no arrow, Delete or Esc did anything until a click.
      await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false, undefined, { timeout: 5000 });
    }
    await page.context().close();
  }, 120_000);

  it("in the Layers and Notes panels the keys never fall to nothing: a toggle keeps them, Esc hands them on", async () => {
    const page = await open();
    await openSheet(page, "B1");
    // The page takes the keys as it opens, later on a slow machine. Focus set before that is taken away again.
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false, undefined, { timeout: 15_000 });
    await page.keyboard.press("Alt+2");
    await page.waitForFunction(() => document.activeElement?.closest("[data-left-panel-host] .left-pane:not([hidden])") != null, undefined, { timeout: 5000 });
    // The list of Layers is built some frames after the panel opens, later on a slow machine.
    await page.waitForFunction(() => [...document.querySelectorAll("[data-left-panel-host] [data-layer-hide]")].some((el) => el.getClientRects().length > 0), undefined, { timeout: 15000 });
    await page.waitForTimeout(300);
    // Tab to the first Hide toggle, as the keys do.
    let id = "";
    for (let i = 0; i < 12 && !id; i += 1) {
      await page.keyboard.press("Tab");
      id = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.layerHide ?? "");
    }
    expect(id).not.toBe("");
    const onHide = (): Promise<boolean> => page.evaluate((layer) => (document.activeElement as HTMLElement | null)?.dataset.layerHide === layer && document.activeElement?.getAttribute("aria-pressed") === "true", id);
    await page.keyboard.press("Enter");
    // The paint dropped the button, so the keys went to the plan and a second Enter could not show the Layer again.
    await page.waitForFunction((layer) => (document.activeElement as HTMLElement | null)?.dataset.layerHide === layer && document.activeElement?.getAttribute("aria-pressed") === "true", id, { timeout: 5000 });
    await page.waitForTimeout(300);
    expect(await onHide()).toBe(true);
    await page.keyboard.press("Enter");
    await page.waitForFunction((layer) => (document.activeElement as HTMLElement | null)?.dataset.layerHide === layer && document.activeElement?.getAttribute("aria-pressed") !== "true", id, { timeout: 5000 });
    // Esc from a Layer's More menu gives the keys back to More.
    const more = page.locator(`[data-left-panel-host] [data-layer-more="${id}"]`);
    await more.focus();
    await page.keyboard.press("Enter");
    await page.locator("[data-layer-menu]").waitFor();
    await page.keyboard.press("Escape");
    await page.waitForFunction((layer) => (document.activeElement as HTMLElement | null)?.dataset.layerMore === layer, id, { timeout: 5000 });
    // Esc from a note in the Notes panel gives the keys to the plan.
    await page.keyboard.press("Alt+8");
    await page.waitForFunction(() => document.activeElement?.matches("[data-left-panel-host] textarea") ?? false, undefined, { timeout: 5000 });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("Alt+Enter takes the keys to the card of the picked Device, and Esc gives them back to the plan", async () => {
    const page = await open();
    await openSheet(page, "B1");
    // Pick a Device with the keys: Tab to the page, Tab to its Devices, Enter.
    await fromTabs(page);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => document.activeElement?.matches(".device-mark") ?? false);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-mark.is-selected").length === 1);
    // No key reached the card: Tab went through the Notes on the page, which changed the pick.
    await page.keyboard.press("Alt+Enter");
    await page.waitForFunction(() => document.activeElement?.matches(".props-panel [data-selection-section] :is(input, select, textarea)") ?? false, undefined, { timeout: 5000 });
    expect(await page.evaluate(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-mark.is-selected").length)).toBe(1);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.activeElement?.closest("[data-desk]") != null, undefined, { timeout: 5000 });
    expect(await page.evaluate(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-mark.is-selected").length)).toBe(1);
    await page.context().close();
  }, 120_000);
  it("the arrows walk the History and Markups lists without a nudge, and Enter on a step or a markup keeps the keys in the list", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const steps = (): Promise<number> => page.evaluate(() => document.querySelectorAll("[data-left-panel-host] .hl-row").length);
    await drawRectangles(page, [-200, 100]);
    await page.locator('[data-left-panel="history"]').click();
    // The panel opens on who changed what, as Survey's does (KAL-1001); the steps are the tab beside it.
    await page.locator('[data-left-panel-host] [data-dh-tab="steps"]').click();
    await page.waitForFunction(() => document.querySelectorAll("[data-left-panel-host] .hl-row").length === 3);
    // Enter on the first rectangle's step goes back to it, and the keys stay in the list.
    await page.locator("[data-left-panel-host] .hl-row").nth(1).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Redo Draw Rectangle/.test(document.querySelector("[data-history=redo]")?.getAttribute("aria-label") ?? ""));
    // The save answers with a paint long after the key: the keys are still on the step he is at.
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => document.activeElement?.matches(".hl-row[aria-current='step']") ?? false)).toBe(true);
    // Down goes to the step he undid; Enter does it again and picks its rectangle.
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.activeElement?.matches('.hl-row[data-history-step="1"]') ?? false, undefined, { timeout: 5000 });
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Nothing to redo/.test(document.querySelector("[data-history=redo]")?.getAttribute("aria-label") ?? ""));
    await page.waitForFunction(() => document.activeElement?.matches(".hl-row[aria-current='step']") ?? false, undefined, { timeout: 5000 });
    // Up walks the list. It used to nudge the rectangle too, a new step that wiped the redo list.
    await page.keyboard.press("ArrowUp");
    await page.waitForFunction(() => document.activeElement?.matches('.hl-row[data-history-step="-1"]') ?? false, undefined, { timeout: 5000 });
    await page.waitForTimeout(700);
    expect(await steps()).toBe(3);
    expect(await undoLabel(page)).toMatch(/Draw Rectangle/);
    // The Markups list: Enter picks the markup and keeps the keys on its row; Down goes to the next row.
    await page.keyboard.press("Alt+9");
    await page.waitForSelector("[data-left-panel-host] .ml-row");
    await page.locator("[data-left-panel-host] .ml-row").first().focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("[data-left-panel-host] .ml-row")?.getAttribute("aria-pressed") === "true");
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => document.activeElement === document.querySelector("[data-left-panel-host] .ml-row"))).toBe(true);
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.activeElement === document.querySelectorAll("[data-left-panel-host] .ml-row")[1], undefined, { timeout: 5000 });
    await page.waitForTimeout(700);
    expect(await undoLabel(page)).toMatch(/Draw Rectangle/);
    // With the keys on any other control of the panel, an arrow is not the plan's either.
    await page.locator("[data-left-panel-host] .left-pane:not([hidden]) [data-left-close]").focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(700);
    expect(await undoLabel(page)).toMatch(/Draw Rectangle/);
    await page.context().close();
  }, 120_000);
  it("Ctrl+click and Shift+click in the Markups list add to the pick, as in a file list", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await drawRectangles(page, [-260, 0, 200]);
    await page.locator('[data-left-panel="markups"]').first().evaluate((el) => (el as HTMLElement).click());
    // The list is grouped by kind, as in Survey, so the three drawn here are the first Rectangles.
    const row = (n: number) => page.locator(".ml-group", { has: page.locator("[data-markup-fold]", { hasText: /^Rectangles/ }) }).locator(".ml-row").nth(n);
    const pressed = (): Promise<string> => page.evaluate(() => [...document.querySelectorAll("[data-left-panel-host] .ml-row")].map((el) => (el.getAttribute("aria-pressed") === "true" ? "1" : "0")).join(""));
    await row(0).click();
    await page.waitForFunction(() => document.querySelectorAll('[data-left-panel-host] .ml-row[aria-pressed="true"]').length === 1);
    // Shift took the one row alone, and so did Ctrl.
    await row(2).click({ modifiers: ["Shift"] });
    await page.waitForFunction(() => document.querySelectorAll('[data-left-panel-host] .ml-row[aria-pressed="true"]').length === 3, undefined, { timeout: 5000 });
    await row(1).click({ modifiers: ["Control"] });
    await page.waitForFunction(() => document.querySelectorAll('[data-left-panel-host] .ml-row[aria-pressed="true"]').length === 2, undefined, { timeout: 5000 });
    // Every Page's marks are listed, as in Survey (KAL-1001): the first and third Rectangle are picked, and no other mark is.
    expect(await pressed()).toMatch(/^0*1010*$/);
    expect(await page.evaluate(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .shape-mark.is-selected").length)).toBe(2);
    await row(1).click({ modifiers: ["Control"] });
    await page.waitForFunction(() => document.querySelectorAll('[data-left-panel-host] .ml-row[aria-pressed="true"]').length === 3, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);
  it("Space picks from a cell's list in a schedule, and a stray letter there types nothing into the cell", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    await page.locator('.left-panel:visible [data-open-schedule="door"]').click();
    await page.waitForSelector("[data-schedule] [data-schedule-grid] tbody tr");
    await page.waitForFunction(() => document.activeElement?.matches(".sc-grid-sink") ?? false, undefined, { timeout: 5000 });
    // The Door cell of the second row, and its list (Excel's Alt+Down).
    for (const key of ["ArrowDown", "ArrowRight", "ArrowRight", "ArrowRight"]) await page.keyboard.press(key);
    await page.keyboard.press("Alt+ArrowDown");
    await page.waitForFunction(() => document.activeElement?.matches('[data-canvas-item^="pick-"]') ?? false, undefined, { timeout: 5000 });
    await page.keyboard.press("ArrowDown");
    const item = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
    // A letter no row starts with opened the cell under the list, with the list still up.
    await page.keyboard.press("q");
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.activeElement?.matches('[data-canvas-item^="pick-"]') ?? false)).toBe(true);
    // Space typed a blank into the cell; the Enter after it then tried to save a blank.
    await page.keyboard.press("Space");
    await page.waitForFunction(() => /Undo Edit .*: Door/.test(document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? ""), undefined, { timeout: 5000 });
    await page.waitForFunction(() => document.activeElement?.matches(".sc-grid-sink") ?? false, undefined, { timeout: 5000 });
    expect(await page.evaluate(() => document.querySelector("[data-schedule] [data-schedule-grid] td.highlight-selection, [data-schedule] [data-schedule-grid] td.highlight")?.textContent?.trim())).toBe(item);
    await page.context().close();
  }, 120_000);
  it("with the keys alone a column's filter list opens from the cell menu, keeps Tab and Space, and filters", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    await page.locator('.left-panel:visible [data-open-schedule="door"]').click();
    await page.waitForSelector("[data-schedule] [data-schedule-grid] tbody tr");
    await page.waitForFunction(() => document.activeElement?.matches(".sc-grid-sink") ?? false, undefined, { timeout: 5000 });
    const cell = (): Promise<string> => page.evaluate(() => document.querySelector("[data-schedule] [data-schedule-grid] td.highlight-selection, [data-schedule] [data-schedule-grid] td.highlight")?.textContent?.trim() ?? "");
    const inList = (): Promise<boolean> => page.evaluate(() => document.activeElement?.closest("[data-grid-filter-menu]") != null);
    for (const key of ["ArrowRight", "ArrowRight", "ArrowRight"]) await page.keyboard.press(key);
    const door = await cell();
    // Only the arrow in the column's header opened this list, and only the mouse could press it.
    await page.keyboard.press("Shift+F10");
    await page.waitForFunction(() => document.activeElement?.matches('[role="menuitem"]') ?? false, undefined, { timeout: 5000 });
    for (let i = 0; i < 4 && !(await page.evaluate(() => /^Filter "/.test(document.activeElement?.textContent?.trim() ?? ""))); i += 1) await page.keyboard.press("f");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.closest("[data-grid-filter-menu]") != null, undefined, { timeout: 5000 });
    // Enter on the menu row stepped the table down a row as well.
    expect(await cell()).toBe(door);
    // Shift+Tab from the first row went out to the page behind; Tab walked the table's cells.
    await page.keyboard.press("Shift+Tab");
    expect(await inList()).toBe(true);
    await page.keyboard.press("Tab");
    for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement?.closest("[data-filter-item]") != null)); i += 1) await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.closest("[data-filter-item]") != null)).toBe(true);
    expect(await cell()).toBe(door);
    // Space unticks the value (it opened the cell under the list), and Enter filters.
    await page.keyboard.press("Space");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /records found/.test(document.querySelector(".sc-filter-tag")?.textContent ?? ""), undefined, { timeout: 5000 });
    await page.waitForFunction(() => document.activeElement?.matches(".sc-grid-sink") ?? false, undefined, { timeout: 5000 });
    expect(await undoLabel(page)).toBe("Nothing to undo");
    await page.context().close();
  }, 120_000);

  it("in the Abbreviations window Tab stops on every button, Esc in a blank new row keeps the window, and Code, Tab, Meaning, Enter adds the pair", async () => {
    const page = await open();
    await openSheet(page, "A2");
    const win = '[data-rail-window-pop="front-abbr"]';
    const at = (): Promise<string> => page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return "";
      if (el.matches("[data-front-abbr-add]")) return "add";
      if (el.matches("[data-rail-close]")) return "close";
      if (el.dataset.frontAbbrSort) return `sort:${el.dataset.frontAbbrSort}`;
      if (el.dataset.frontAbbrDrop) return `x:${el.dataset.frontAbbrDrop}`;
      if (el.dataset.abbrGrip) return `grip:${el.dataset.abbrGrip}`;
      if (el.dataset.ppEdit) return `${el.dataset.ppEdit}:${el.dataset.code ?? ""}`;
      return el.tagName;
    });
    const shown = (): Promise<boolean> => page.evaluate((sel) => !document.querySelector<HTMLElement>(sel)?.hidden, win);
    await holdKeys(page, page.locator('[data-rail-window="front-abbr"]:visible'));
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.matches("[data-front-abbr-add]") ?? false, undefined, { timeout: 5000 });
    const first = await page.evaluate((sel) => document.querySelector<HTMLElement>(`${sel} [data-abbr-code]`)?.dataset.abbrCode ?? "", win);
    // Tab hopped from field to field: a row's x and its grip ("Arrow keys move it one row") were out of reach.
    const stops: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      await page.keyboard.press("Tab");
      stops.push(await at());
    }
    expect(stops).toEqual(["sort:az", "sort:za", `front-abbr-edit:${first}`, `x:${first}`, `grip:${first}`]);
    // Shift+Tab on the first field went nowhere: it now walks back to Add and round through Close.
    const back: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press("Shift+Tab");
      back.push(await at());
    }
    expect(back.slice(0, 5)).toEqual([`x:${first}`, `front-abbr-edit:${first}`, "sort:za", "sort:az", "add"]);
    expect(back[5]).toBe("close");
    await page.keyboard.press("Tab");
    expect(await at()).toBe("add");
    // Esc in the blank new row drops the row; it shut the whole window.
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => (document.activeElement as HTMLElement | null)?.dataset.ppEdit === "front-abbr-code", undefined, { timeout: 5000 });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector(".fp-abbr-draft") === null, undefined, { timeout: 5000 });
    expect(await shown()).toBe(true);
    expect(await at()).toBe("add");
    // Code, Tab, Meaning, Enter: Tab wiped the code, and Enter then said "Type the code first".
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => (document.activeElement as HTMLElement | null)?.dataset.ppEdit === "front-abbr-code", undefined, { timeout: 5000 });
    await page.keyboard.type("ZZQ");
    await page.keyboard.press("Tab");
    expect(await at()).toBe("front-abbr-meaning:");
    await page.keyboard.type("Zed test");
    await page.keyboard.press("Enter");
    await page.waitForFunction((sel) => document.querySelector(`${sel} [data-abbr-code="ZZQ"]`) !== null, win, { timeout: 8000 });
    expect(await shown()).toBe(true);
    await page.waitForFunction(() => document.activeElement?.matches("[data-front-abbr-add]") ?? false, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("the Cable Types window: its Add box is blank after an add, it shows above an open table, and Open the table shuts it and gives the table the keys", async () => {
    const page = await open();
    await openSheet(page, "A2");
    const win = '[data-rail-window-pop="front-cables"]';
    const shown = (): Promise<boolean> => page.evaluate((sel) => !document.querySelector<HTMLElement>(sel)?.hidden, win);
    await holdKeys(page, page.locator('[data-rail-window="front-cables"]:visible'));
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => (document.activeElement as HTMLElement | null)?.dataset.ppEdit === "front-cable-add", undefined, { timeout: 5000 });
    await page.keyboard.type("zq9");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Add Cable Type/.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? ""), undefined, { timeout: 8000 });
    // The box kept "zq9", as if it were still to send.
    expect(await page.evaluate(() => (document.activeElement as HTMLInputElement).value)).toBe("");
    expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.ppEdit)).toBe("front-cable-add");
    // Open the Cable Types table, by keys: the window stayed up over the table and held the keys.
    await page.locator(`${win} [data-front-cable-table]`).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.matches(".sc-grid-sink") ?? false, undefined, { timeout: 8000 });
    expect(await shown()).toBe(false);
    // With the table's band open, a window comes above it: the band covered its lower half.
    await page.locator('[data-rail-window="front-abbr"]:visible').click();
    await page.waitForFunction(() => document.activeElement?.matches("[data-front-abbr-add]") ?? false, undefined, { timeout: 5000 });
    const onTop = await page.evaluate(() => {
      const box = document.querySelector('[data-rail-window-pop="front-abbr"] .rw-window')!.getBoundingClientRect();
      const dock = document.querySelector(".schedule-dock")!.getBoundingClientRect();
      const y = Math.min(box.bottom - 12, Math.max(dock.top + 12, box.top + 12));
      const hit = document.elementFromPoint(box.left + box.width / 2, y);
      return { overlap: box.bottom > dock.top + 20, inWindow: hit?.closest(".rw-window") != null };
    });
    expect(onTop).toEqual({ overlap: true, inWindow: true });
    await page.context().close();
  }, 120_000);

  it("at phone width a table's buttons sit clear of its \"Matches the plan\" line, and the page never scrolls sideways", async () => {
    const page = await open();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForSelector(".is-phone");
    await page.locator('nav [data-phone-stop="layers"]').click();
    await page.locator('[data-phone-pane="schedules"]:visible').first().click();
    await page.locator('[data-open-schedule="cableTypes"]:visible').first().click();
    await page.waitForSelector(".schedule-dock [data-schedule-grid] tbody tr");
    await page.waitForFunction(() => (document.querySelector(".schedule-dock .sc-sync-slot")?.firstElementChild?.getBoundingClientRect().height ?? 0) > 0, undefined, { timeout: 8000 });
    // The header wraps to two rows here; the card squeezed it to one row's height and the buttons hung over the line below.
    const boxes = await page.evaluate(() => {
      const actions = document.querySelector(".schedule-dock .sc-actions")!.getBoundingClientRect();
      const head = document.querySelector(".schedule-dock .sc-head")!.getBoundingClientRect();
      return { actionsBottom: Math.round(actions.bottom), lineTop: Math.round(head.bottom), pageWidth: document.documentElement.scrollWidth, window: window.innerWidth };
    });
    expect(boxes.actionsBottom).toBeLessThanOrEqual(boxes.lineTop);
    expect(boxes.pageWidth).toBeLessThanOrEqual(boxes.window);
    await page.context().close();
  }, 120_000);

  it("Undo of Duplicate goes back to the Sheet it was copied from, and the copy's card asks for no floor plan", async () => {
    const page = await open();
    await openSheet(page, "G2");
    const before = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-sheet-tab]")].map((tab) => tab.dataset.sheetTab ?? ""));
    await page.locator(".props-panel button:visible").filter({ hasText: "Duplicate" }).first().click();
    // The copy opens on a tab of its own (G08 here: the Section already runs to G07).
    await page.waitForFunction((had) => { const id = document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId ?? ""; return id !== "G2" && id !== "" && !had.includes(id); }, before);
    const copy = await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk]")!.dataset.sheetId!);
    // The copy holds the wall layout as Shapes: its card asked for "this floor's plan", as if it were a blank floor.
    const card = await page.evaluate(() => document.querySelector<HTMLElement>(".props-panel")!.innerText);
    expect(card).not.toMatch(/Place this floor's plan/);
    await page.keyboard.press("Control+z");
    // It opened H01, the tab that took G07's place, not G02 where the copy was made.
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === "G2", undefined, { timeout: 5000 });
    await page.keyboard.press("Control+y");
    await page.waitForFunction((id) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === id, copy, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("a card field left by a click on a page Plot paints anew gives that page the keys", async () => {
    const page = await open();
    await openSheet(page, "H1");
    const name = page.locator('.props-panel input[aria-label="Page name"]:visible').first();
    await name.click();
    await page.keyboard.press("End");
    await page.keyboard.type(" Z");
    // The rename commits as the press leaves the field and paints the hand gear page anew under the pointer.
    // The press then landed on nothing and the keys fell to the page body.
    const box = (await page.locator("[data-desk]:not(.sp-desk)").first().boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.9);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => document.activeElement?.matches("[data-desk]") ?? false)).toBe(true);
    expect(await undoLabel(page)).toMatch(/^Undo /);
    await page.context().close();
  }, 120_000);

  it("a closet's card keeps the keys through a choice, and Ctrl+Z inside it takes the choice back and shows it", async () => {
    const page = await open();
    await openSheet(page, "G2");
    await page.locator(".props-panel button:visible, .props-panel a:visible").filter({ hasText: "Blocks home here" }).first().click();
    const wall = page.locator(".closet-card [data-closet-wall]");
    await wall.focus();
    // The arrow opens the list, as Survey's fields do (KAL-1001); the next one moves in it and Enter picks.
    await page.keyboard.press("ArrowDown");
    await page.waitForSelector(".lc-row");
    expect(await wall.inputValue()).toBe("new");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /^Undo Closet setting/.test(document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? ""));
    // The desk's paint took the keys to the plan while the card stayed up.
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => document.activeElement?.matches(".closet-card [data-closet-wall]") ?? false)).toBe(true);
    expect(await wall.inputValue()).toBe("existing");
    // Ctrl+Z in the card did nothing; from the plan it undid the step and the card kept showing it.
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => document.querySelector<HTMLSelectElement>(".closet-card [data-closet-wall]")?.value === "new", undefined, { timeout: 5000 });
    expect(await undoLabel(page)).not.toMatch(/Closet setting/);
    await page.keyboard.press("Control+y");
    await page.waitForFunction(() => document.querySelector<HTMLSelectElement>(".closet-card [data-closet-wall]")?.value === "existing", undefined, { timeout: 5000 });
    expect(await page.evaluate(() => document.activeElement?.matches(".closet-card [data-closet-wall]") ?? false)).toBe(true);
    await page.context().close();
  }, 120_000);

  it("a right-click on a schedule row picks it and offers what the keys do with it: Copy, Delete, Show on plan", async () => {
    const page = await open();
    await openSheet(page, "D1");
    const row = page.locator('[data-desk] rect.ds-hit[data-open-row]:not([data-open-row="#table"])').first();
    const box = (await row.boundingBox())!;
    const items = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll<HTMLButtonElement>("[role=menu] [role=menuitem]")].filter((b) => b.getClientRects().length > 0 && !b.disabled).map((b) => b.textContent!.trim()));
    // It picked nothing and showed the plan's menu, with Copy and Delete grayed.
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
    await page.waitForFunction(() => /Selecting/.test(document.body.textContent ?? ""));
    const rows = await items();
    expect(rows.some((label) => label.startsWith("Open in the table"))).toBe(true);
    expect(rows.some((label) => label.startsWith("Copy"))).toBe(true);
    await page.locator("[role=menu] [role=menuitem]:visible").filter({ hasText: /^Copy/ }).first().click();
    await page.waitForFunction(() => /^Copied /.test(document.querySelector(".toast")?.textContent?.trim() ?? ""));
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
    await page.locator("[role=menu] [role=menuitem]:visible").filter({ hasText: /^Delete/ }).first().click();
    await page.waitForFunction(() => [...document.querySelectorAll("[role=dialog], [role=alertdialog]")].some((el) => el.getClientRects().length > 0 && /^\s*Delete /.test(el.textContent ?? "")));
    await page.keyboard.press("Escape");
    // Shift+F10 on the picked row gives the same menu, by keys.
    await page.keyboard.press("Shift+F10");
    await page.waitForFunction(() => [...document.querySelectorAll("[role=menu] [role=menuitem]")].some((b) => b.getClientRects().length > 0 && /^Show on plan/.test(b.textContent?.trim() ?? "")));
    await page.keyboard.press("Escape");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
    await page.locator("[role=menu] [role=menuitem]:visible").filter({ hasText: /^Show on plan/ }).first().click();
    await page.waitForFunction(() => /^B\d/.test(document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId ?? ""), undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("a right-click on what a double-click opens on a drawn page leads with that, not the plan's grayed menu", async () => {
    const page = await open();
    const menuOn = async (selector: string): Promise<string[]> => {
      const box = (await page.locator(`[data-desk]:not(.sp-desk) ${selector}`).first().boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
      await page.waitForFunction(() => [...document.querySelectorAll("[role=menu] [role=menuitem]")].some((b) => b.getClientRects().length > 0));
      return page.evaluate(() => [...document.querySelectorAll<HTMLButtonElement>("[role=menu] [role=menuitem]")].filter((b) => b.getClientRects().length > 0).map((b) => b.textContent!.trim()));
    };
    // A Drawing List row: it showed Copy, Cut, Paste... all grayed, and Select all.
    await openSheet(page, "A3");
    const rows = await menuOn('[data-open-page="A1"]');
    expect(rows[0]).toMatch(/^Open A01/);
    expect(rows.some((label) => label.startsWith("Copy"))).toBe(false);
    await page.locator("[role=menu] [role=menuitem]:visible").first().click();
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === "A1");
    // A closet's column on a second wall layout.
    await openSheet(page, "G3");
    expect((await menuOn("[data-open-closet]"))[0]).toMatch(/^Closet settings/);
    await page.locator("[role=menu] [role=menuitem]:visible").first().click();
    await page.waitForSelector(".closet-card");
    await page.context().close();
  }, 120_000);

  it("on a Sheet tab by keys: Esc in a rename keeps the keys on that tab, and Duplicate by Enter hands them to the copy", async () => {
    const page = await open();
    await openSheet(page, "A1");
    const active = (): Promise<string> => page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return el?.matches("[data-desk]") ? `desk ${el.dataset.sheetId}` : el?.dataset.sheetTab ? `tab ${el.dataset.sheetTab}` : el?.dataset.sheetRename ? `rename ${el.dataset.sheetRename}` : el?.tagName ?? "none";
    });
    // F2 on B02's tab, Esc: the keys went to A01's page, and a second F2 renamed A01.
    await holdKeys(page, page.locator('[data-sheet-tab="B2"]'));
    await page.keyboard.press("F2");
    await page.waitForSelector("input.sheet-tab-rename");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    expect(await active()).toBe("tab B2");
    await page.keyboard.press("F2");
    await page.waitForSelector("input.sheet-tab-rename");
    expect(await active()).toBe("rename B2");
    await page.keyboard.press("Escape");
    // Duplicate from the tab's menu, answered with Enter: the copy opened and the keys went back to B02's tab,
    // so Delete offered to delete B02.
    await page.keyboard.press("Shift+F10");
    await page.locator(".menu-item:visible, [role=menuitem]:visible").filter({ hasText: "Duplicate" }).first().click();
    await page.waitForSelector("#duplicate-sheet-form");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === "B3");
    await page.waitForTimeout(600);
    expect(await active()).toBe("desk B3");
    await page.context().close();
  }, 120_000);
  it("a pick in the bottom strip's Zoom menu leaves the keys on the page, and Zoom previous or to selection always says or does something", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const view = (): Promise<string> => page.evaluate(() => {
      const desk = document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)")!;
      return `${desk.scrollLeft} ${desk.scrollTop} ${document.querySelector("[data-flyout=zoom]")?.textContent?.trim()}`;
    });
    const choose = async (selector: string): Promise<void> => {
      await page.click("[data-flyout='zoom']");
      await page.click(`.zoom-menu:not([hidden]) ${selector}`);
      await page.waitForTimeout(400);
    };
    const toast = (): Promise<string> => page.evaluate(() => [...document.querySelectorAll(".toast")].map((n) => n.textContent!.trim()).join("|"));
    await page.waitForTimeout(800);
    // Zoom previous on a page just opened moved the paper a strip's height and called that a view.
    const opened = await view();
    await choose("[data-zoom-previous]");
    expect(await view()).toBe(opened);
    expect(await toast()).toContain("No previous view");
    // Each row closed its menu with the keys in it, and they fell on the page body.
    for (const row of ["[data-zoom-extents]", "[data-zoom-choice='fit-width']", "[data-minimap-toggle]", "[data-minimap-toggle]"]) {
      await choose(row);
      expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.matches("[data-desk]") ?? false)).toBe(true);
    }
    // Nothing picked: the line began "Pick", read as a tool's prompt, and showed nothing.
    await choose("[data-zoom-selection]");
    expect(await toast()).toContain("Nothing is picked");
    // Esc in the menu goes back to its button.
    await page.click("[data-flyout='zoom']");
    await page.focus(".zoom-menu:not([hidden]) [data-zoom-extents]");
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.flyout)).toBe("zoom");
    await page.context().close();
  }, 120_000);
  it("in the Layers panel by keys: arrows walk a column, Ctrl+Z keeps the keys on the button, a rename from More gives them back to it", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const active = (): Promise<string> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute("aria-label") ?? document.activeElement?.tagName ?? "none");
    await page.click('[data-left-panel="layers"]');
    await focusHeld(page.locator('[data-left-pane=layers] [data-layer-id="layer-cameras"] [data-layer-lock]'));
    // Down did nothing on a Layer's buttons.
    await page.keyboard.press("ArrowDown");
    expect(await active()).toBe("Lock Doors");
    await page.keyboard.press("Space");
    await page.waitForTimeout(300);
    expect(await active()).toBe("Unlock Doors");
    // Ctrl+Z walked the lock back and the paint dropped the keys on the plan.
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(400);
    expect(await active()).toBe("Lock Doors");
    // Rename by keys from More: Enter left the keys on the plan.
    await page.focus('[data-left-pane=layers] [data-layer-id="layer-doors"] [data-layer-more]');
    await page.keyboard.press("Enter");
    await page.locator("[role=menu] [role=menuitem]:visible").filter({ hasText: /^Rename/ }).first().click();
    await page.waitForSelector("input.layer-name-edit");
    await page.keyboard.type("Door hardware");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    expect(await active()).toBe("More for Door hardware");
    await page.context().close();
  }, 120_000);
  it("Down in the Stencil search goes into the hits, the ringed tile first, and Up from the top row comes back", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.evaluate(() => {
      if (!document.querySelector("[data-left-pane=stencil] .tile")?.getClientRects().length) document.querySelector<HTMLElement>("[data-left-panel=stencil]")!.click();
    });
    const search = "[data-left-pane=stencil] [data-stencil-search]";
    await page.focus(search);
    await page.keyboard.type("camera");
    await page.waitForTimeout(300);
    // Down did nothing: the second hit took a Tab past every fold button.
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => document.activeElement?.matches(".tile.is-top") ?? false)).toBe(true);
    await page.fill(search, "");
    await page.focus(search);
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => document.activeElement?.matches(".tile") ?? false)).toBe(true);
    await page.keyboard.press("ArrowUp");
    expect(await page.evaluate(() => document.activeElement?.matches("[data-stencil-search]") ?? false)).toBe(true);
    await page.context().close();
  }, 120_000);
  it("in the Notes panel: the Undo button names a typed note's step, and Ctrl+Z or Add pressed on a panel button keeps the keys there", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.click('.icon-rail [data-left-panel="notes"]');
    const button = (words: string) => page.locator("[data-left-pane=notes] button:visible").filter({ hasText: new RegExp(`^${words}$`) }).first();
    const undoWords = (): Promise<string | null> => page.evaluate(() => document.querySelector(".strip-btn[data-history=undo]")!.getAttribute("aria-label"));
    const active = (): Promise<string> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.textContent?.trim() || document.activeElement?.tagName || "none");
    await button("Add keynote").focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("[data-left-pane=notes] textarea.nl-text:focus");
    // The Undo button kept "Undo Add note" over the Edit note step he was typing.
    await page.keyboard.type("Seal every box");
    // A busy machine can take longer than any fixed wait to name the step.
    await expect.poll(undoWords, { timeout: 10_000 }).toBe("Undo Edit keynote");
    await page.keyboard.press("Tab");
    expect(await active()).toBe("Add keynote");
    // Ctrl+Z there walked the note back and dropped the keys on the plan.
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(500);
    expect(await active()).toBe("Add keynote");
    // Add, a note from the library, by Enter: the keys fell on the plan too.
    await button("Add").focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
    expect(await active()).toBe("Add");
    await page.context().close();
  }, 120_000);
  it("in the Closets panel, Enter in a name, an arrow on a list and Ctrl+Z there leave the keys in the field", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.click('.icon-rail [data-left-panel="closets"]');
    const active = (): Promise<string> => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName ?? "none");
    // Enter saved the name and dropped the keys on the plan, where the next arrow nudged the pick.
    const name = page.locator('[data-left-pane=closets] input[aria-label="Closet name"]').nth(1);
    await name.focus();
    await page.keyboard.press("End");
    await page.keyboard.type("A");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    expect(await active()).toBe("Closet name");
    // An arrow on the kind list chose a pole enclosure, and the paint took the keys away too.
    await page.locator("[data-left-pane=closets] select:visible").first().focus();
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(400);
    expect(await active()).toBe("What kind of closet");
    // Ctrl+Z there walked the choice back but handed the keys to the plan.
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(400);
    expect(await active()).toBe("What kind of closet");
    await page.context().close();
  }, 120_000);
  it("on a Sheets panel row by keys, Alt+Down at a Section's end says why, and Undo of a move keeps the keys on the moved Sheet", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.evaluate(() => {
      if (!document.querySelector("[data-left-pane=sheets] .sl-row")?.getClientRects().length) document.querySelector<HTMLElement>("[data-left-panel=sheets]")!.click();
    });
    const onRow = (): Promise<string> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.openSheet ?? "none");
    const toast = (): Promise<string> => page.evaluate(() => [...document.querySelectorAll(".toast")].map((n) => n.textContent!.trim()).join("|"));
    await page.locator('[data-left-pane=sheets] .sl-row[data-open-sheet="A2"]').focus();
    await page.keyboard.press("ArrowDown");
    // A03 is the last A Sheet: the key did nothing and said nothing.
    await page.keyboard.press("Alt+ArrowDown");
    await page.waitForTimeout(300);
    expect(await toast()).toContain("A03 is already the last Page in Section A");
    await page.keyboard.press("ArrowDown");
    expect(await onRow()).toBe("B1");
    await page.keyboard.press("Alt+ArrowDown");
    await page.waitForTimeout(400);
    // Undo moved B01 back, and the keys stayed on the row's old place, now B02's.
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(400);
    expect(await onRow()).toBe("B1");
    await page.context().close();
  }, 120_000);
  it("90 degrees left in the card's More, pressed by key, keeps the keys through the turn and its Undo, so Enter turns it again", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const active = (): Promise<string> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.textContent?.trim() || document.activeElement?.className || "none");
    const undoWords = (): Promise<string | null> => page.evaluate(() => document.querySelector(".strip-btn[data-history=undo]")!.getAttribute("aria-label"));
    await holdKeys(page, page.locator(".pp-more-btn").first());
    await page.keyboard.press("Enter");
    await page.locator("#pp-more-page button:visible").filter({ hasText: /^90° left/ }).first().focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    // The turn painted the plan and the keys went to it, so a second Enter did nothing.
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Rotate plan/.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? ""));
    await page.waitForTimeout(400);
    expect(await active()).toMatch(/^90° left/);
    // Ctrl+Z there turned it back and dropped the keys on the plan too.
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => !/Rotate plan/.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? ""));
    await page.waitForTimeout(400);
    expect(await active()).toMatch(/^90° left/);
    expect(await undoWords()).not.toMatch(/Rotate plan/);
    await page.context().close();
  }, 120_000);
  it("a burst of arrows on a riser label is one Undo step, as on the plan", async () => {
    const page = await open();
    await openSheet(page, "C1");
    await fromTabs(page);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => /(?:Devices?|Blocks?)/.test(document.querySelector(".props-panel .pp-title")?.textContent ?? ""), undefined, { timeout: 5000 });
    for (let i = 0; i < 4; i += 1) await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => /^Undo /.test(document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? ""), undefined, { timeout: 5000 });
    await page.waitForTimeout(900);
    // One Ctrl+Z takes the whole burst back. Each arrow used to be its own step.
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => /^Redo /.test(document.querySelector("[data-history=redo]")?.getAttribute("aria-label") ?? ""), undefined, { timeout: 5000 });
    expect(await undoLabel(page)).toMatch(/^Nothing to undo/);
    expect(await page.evaluate(() => document.activeElement?.matches("[data-desk]") ?? false)).toBe(true);
    await page.context().close();
  }, 120_000);
  it("with a riser group picked, Enter on the card's Renumber starts Renumber on its plan, not the label's words", async () => {
    const page = await open();
    await openSheet(page, "C1");
    await fromTabs(page);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => /(?:Devices?|Blocks?)/.test(document.querySelector(".props-panel .pp-title")?.textContent ?? ""), undefined, { timeout: 5000 });
    await page.locator(".props-panel [data-renumber-start]").focus();
    await page.keyboard.press("Enter");
    // Renumber starts on the group's plan. Enter used to open the riser label's words behind the panel,
    // and a click said "Pick the Devices to renumber first" with three picked.
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId !== "C1", undefined, { timeout: 5000 });
    await page.locator("[data-renumber-stack]").waitFor({ timeout: 5000 });
    expect(await page.locator("[data-renumber-stack]").textContent()).toMatch(/Renumber 3 Blocks/);
    expect(await page.evaluate(() => document.querySelector("[data-text-editor]") === null)).toBe(true);
    await page.context().close();
  }, 120_000);
  it("on a wall layout, a card button keeps its own Enter, a click on a box gives the page the keys, and Tab on a power supply picks what it feeds", async () => {
    const page = await open();
    await openSheet(page, "G2");
    await fromTabs(page);
    const card = (): Promise<string> => page.evaluate(() => (document.querySelector(".props-panel")?.textContent ?? "").replace(/\s+/g, " "));
    // Tab walks the boxes. A power supply has no Device of its own: Tab onto it picks the Devices it
    // feeds, as its click does. It used to show the page's card.
    let fed = "";
    for (let i = 0; i < 6 && !fed; i += 1) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(250);
      if (/Selection\s*\d+ (?:Devices|Blocks)/.test(await card())) fed = "yes";
    }
    expect(fed).toBe("yes");
    // Enter on the card's More is the More button's. It used to open the box's card.
    await page.locator(".props-panel .pp-more-btn").first().focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.querySelector(".closet-card, [data-closet-card]") === null)).toBe(true);
    expect(await page.evaluate(() => document.activeElement?.matches(".pp-more-btn") ?? false)).toBe(true);
    // A click on a box takes the keys from a Sheet tab, as on a plan. They stayed on the tab.
    await page.locator('[data-sheet-tab="G2"]').focus();
    const box = (await page.locator('[data-desk] rect.ds-hit[data-wall-move][data-pick-device]').first().boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);
  it("on a wall layout, Ctrl+Z after Delete on a box brings its Device back picked, as on the plan", async () => {
    const page = await open();
    await openSheet(page, "G2");
    await fromTabs(page);
    const card = (): Promise<string> => page.evaluate(() => (document.querySelector(".props-panel")?.textContent ?? "").replace(/\s+/g, " "));
    let tag = "";
    for (let i = 0; i < 6 && !tag; i += 1) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(250);
      tag = /(?:Device|Block)\S* Tag\s*(\S+)/.exec(await card())?.[1] ?? "";
    }
    expect(tag).not.toBe("");
    await page.keyboard.press("Delete");
    // A job out at a revision asks first: leave a gap.
    await page.waitForFunction(() => document.querySelector(".delete-dialog") !== null || /^Undo Delete/.test(document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? ""), undefined, { timeout: 5000 });
    if (await page.locator(".delete-dialog").count()) await page.locator(".delete-dialog [data-delete-mode='gap']").click();
    await page.waitForFunction(() => /^Undo Delete/.test(document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? ""), undefined, { timeout: 5000 });
    await page.keyboard.press("Control+z");
    // The box stayed outlined after the Undo, but the card said nothing was picked.
    await page.waitForFunction((t) => (document.querySelector(".props-panel")?.textContent ?? "").includes(t), tag, { timeout: 5000 });
    expect(await card()).toMatch(/(?:Device|Block)\S* Tag/);
    await page.context().close();
  }, 120_000);
  it("with a Device picked, an arrow or Delete on a card button reached by Tab stays in the card; after a click on it the arrows still nudge", async () => {
    const page = await open();
    await openSheet(page, "B2");
    const frame = (await page.locator("[data-desk] [data-viewport]").first().boundingBox())!;
    await page.mouse.dblclick(frame.x + 20, frame.y + 20);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    await page.waitForTimeout(700);
    const mark = await page.evaluate(() => [...document.querySelectorAll("[data-desk]:not(.sp-desk) .device-layer .device-mark")].map((m) => {
      const r = m.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }).find((p) => p.x > 100 && p.x < 1100 && p.y > 100 && p.y < 780));
    await page.mouse.click(mark!.x, mark!.y);
    await page.waitForSelector("[data-desk]:not(.sp-desk) .device-mark.is-selected");
    const more = page.locator(".props-panel .pp-more-btn:visible").first();
    // The keys reach it as Tab would: after a key, not a press.
    await page.keyboard.press("Shift");
    await more.focus();
    expect(await page.evaluate(() => document.activeElement?.matches(".pp-more-btn") ?? false)).toBe(true);
    // The arrow nudged the Device out of sight, and Delete asked to delete it.
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Delete");
    await page.waitForTimeout(500);
    expect(await undoLabel(page)).toMatch(/^Nothing to undo/);
    expect(await page.locator(".delete-dialog").count()).toBe(0);
    // A click on the button, then an arrow: the pick moves, as in Figma.
    await page.mouse.click(mark!.x, mark!.y);
    await more.click();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Nudge", undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);
  it("a paint just after the Typicals panel opens leaves the keys on the row they are on", async () => {
    const page = await open();
    // The keys go to the first row in the frame it shows, before the paint that follows the panel.
    await page.evaluate(() => {
      const look = (): void => {
        const row = document.querySelector<HTMLElement>("[data-left-panel-host] .ty-row");
        if (row) row.focus();
        else requestAnimationFrame(look);
      };
      look();
    });
    await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => (el as HTMLElement).click());
    await page.waitForFunction(() => document.activeElement?.matches(".ty-row") ?? false, undefined, { timeout: 15_000 });
    // That paint built the list again and gave the keys to the plan, so Enter opened nothing.
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => document.activeElement?.matches("[data-left-panel-host] .ty-row") ?? false)).toBe(true);
    await page.context().close();
  }, 120_000);
  it("in a Typical, Ctrl+Z after Add part gives the keys back to Add part, and so does Ctrl+Y", async () => {
    const page = await open();
    await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => (el as HTMLElement).click());
    const row = page.locator("[data-left-panel-host] .ty-row").first();
    await row.waitFor();
    await row.focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    const add = page.locator("[data-left-panel-host] [data-ty-part-add]");
    await add.waitFor();
    const parts = (): Promise<number> => page.locator('[data-left-panel-host] button[aria-label^="Delete part"]').count();
    const was = await parts();
    await page.keyboard.press("Shift");
    await add.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction((n) => document.querySelectorAll('[data-left-panel-host] button[aria-label^="Delete part"]').length === n + 1, was, { timeout: 5000 });
    const onAdd = (): Promise<boolean> => page.evaluate(() => document.activeElement?.matches("[data-ty-part-add]") ?? false);
    // The new part's field had the keys; Ctrl+Z took it away and the keys fell on the plan.
    await page.keyboard.press("Control+z");
    await page.waitForFunction((n) => document.querySelectorAll('[data-left-panel-host] button[aria-label^="Delete part"]').length === n, was, { timeout: 5000 });
    await page.waitForTimeout(300);
    expect(await onAdd()).toBe(true);
    // Redo reused the Add part node for the new part's Delete, and the keys went with it.
    await page.keyboard.press("Control+y");
    await page.waitForFunction((n) => document.querySelectorAll('[data-left-panel-host] button[aria-label^="Delete part"]').length === n + 1, was, { timeout: 5000 });
    await page.waitForTimeout(300);
    expect(await onAdd()).toBe(true);
    expect(await parts()).toBe(was + 1);
    await page.context().close();
  }, 120_000);
  it("the arrows walk the tool dock's buttons, as a toolbar's do, and never nudge the pick", async () => {
    const page = await open();
    await openSheet(page, "B2");
    const frame = (await page.locator("[data-desk] [data-viewport]").first().boundingBox())!;
    await page.mouse.dblclick(frame.x + 20, frame.y + 20);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    await page.waitForTimeout(700);
    const mark = await page.evaluate(() => [...document.querySelectorAll("[data-desk]:not(.sp-desk) .device-layer .device-mark")].map((m) => {
      const r = m.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }).find((p) => p.x > 100 && p.x < 1100 && p.y > 100 && p.y < 780));
    await page.mouse.click(mark!.x, mark!.y);
    await page.waitForSelector("[data-desk]:not(.sp-desk) .device-mark.is-selected");
    const tools = page.locator("[data-dock] .dock-btn:visible");
    const second = await tools.nth(2).getAttribute("aria-label");
    await page.keyboard.press("Shift");
    await tools.nth(1).focus();
    // The dock says role="toolbar", but an arrow on it did nothing, or nudged the picked Device.
    await page.keyboard.press("ArrowRight");
    // Select has its own arrow now (Lasso and Text Select, KAL-1001), as Pen and the rest do, so it comes before Pen.
    expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("More Select tools");
    await page.keyboard.press("ArrowRight");
    expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe(second);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("End");
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.activeElement?.closest("[data-dock]") !== null)).toBe(true);
    expect(await undoLabel(page)).toMatch(/^Nothing to undo/);
    await page.context().close();
  }, 120_000);
  it("Esc on Keyboard shortcuts gives the keys back to the button that opened it", async () => {
    const page = await open();
    const opener = page.locator("[data-open-shortcuts]:visible").first();
    await page.keyboard.press("Shift");
    await opener.focus();
    await page.keyboard.press("Enter");
    await page.locator("[data-shortcut-sheet]").waitFor();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector("[data-shortcut-sheet]") === null);
    // The keys fell on the next rail button (Schedules), so Enter there opened another panel.
    expect(await page.evaluate(() => document.activeElement?.matches("[data-open-shortcuts]") ?? false)).toBe(true);
    await page.context().close();
  }, 120_000);
});
