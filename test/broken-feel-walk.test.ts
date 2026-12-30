import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
// @ts-expect-error: plain ES module walk helpers
import { boxNow, openJob } from "../scripts/lib/oss-walk-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { resetViewportJob } from "../scripts/lib/viewport-owns-kit.mjs";
import { applyAction, parsePlot, serializePlot } from "../src/document/index.ts";
import { TEST_PICTURE } from "./test-picture.ts";

/**
 * The broken-feel audit (2026-11-10), in a real browser with real presses and
 * keys: a key acts on what is on the screen. Grid: /mnt/project-files/plot-ux/broken-feel-audit.md.
 */

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.unref();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      probe.close(() => resolve(typeof address === "object" && address ? address.port : 0));
    });
  });
}

type Seen = { tool: string; focus: string; sheet: string; devices: number; picked: number; dialogs: number; toast: string; preview: number; undo: string };

function seen(page: Page): Promise<Seen> {
  return page.evaluate(() => {
    const desk = document.querySelector<HTMLElement>("[data-desk]");
    return {
      tool: desk?.dataset.tool ?? "",
      focus: desk?.dataset.focus ?? "",
      sheet: desk?.dataset.sheetId ?? "",
      devices: document.querySelectorAll(".device-layer .device-mark").length,
      picked: document.querySelectorAll(".device-mark.is-selected").length,
      dialogs: [...document.querySelectorAll<HTMLElement>("[role=dialog], [role=alertdialog]")].filter((el) => el.getClientRects().length > 0 && /^\s*Delete /.test(el.textContent ?? "")).length,
      toast: document.querySelector(".toast")?.textContent?.trim() ?? "",
      preview: document.querySelector("[data-draw-overlay]")?.childElementCount ?? 0,
      undo: document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? "",
    };
  });
}

async function at(page: Page, fx: number, fy: number): Promise<{ x: number; y: number }> {
  const box = await boxNow(page, "[data-desk]:not(.sp-desk) [data-viewport]");
  return { x: box.x + box.width * fx, y: box.y + box.height * fy };
}

async function enterViewport(page: Page): Promise<void> {
  // A panel that opens slides the page 30 px down in 200 ms, so a spot read on the way is off the plan by the time of the click.
  await page.evaluate(async () => {
    const where = (): string => {
      const box = document.querySelector("[data-desk]:not(.sp-desk) [data-viewport]")!.getBoundingClientRect();
      return [box.x, box.y, box.width, box.height].join();
    };
    for (let last = "", still = 0; still < 4; ) {
      const now = where();
      still = now === last ? still + 1 : 0;
      last = now;
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
  });
  const p = await at(page, 0.5, 0.06);
  await page.mouse.dblclick(p.x, p.y);
  await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
}

/** Open the first Sheet tab that is not `not`; gives back its Sheet id. */
async function openOtherSheet(page: Page, not: string): Promise<string> {
  await page.locator(`[data-sheet-tab]:not([data-sheet-tab="${not}"])`).first().click();
  await page.waitForFunction((was) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId !== was, not);
  return (await seen(page)).sheet;
}

describe("nothing feels broken, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-broken-feel-walk-"));
    child = spawn(process.execPath, [path.join(repo, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
      cwd: repo,
      env: { ...process.env, PLOT_JOBS_ROOT: root },
      stdio: ["ignore", "ignore", "inherit"],
    });
    const until = Date.now() + 60_000;
    while (Date.now() < until) {
      const up = await fetch(`${baseUrl}/api/jobs-root`).then((r) => r.ok, () => false);
      if (up) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    browser = await launchChromium();
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
  });

  async function open(change?: (file: string) => void): Promise<Page> {
    const file: string = await resetViewportJob(baseUrl);
    change?.(file);
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await openJob(page, baseUrl);
    return page;
  }

  for (const [name, del] of [["Windows keys", "Delete"], ["Mac keys", "Backspace"]] as const) {
    it(`Delete does not reach a Device picked on a Sheet that is not on screen (${name})`, async () => {
      const page = await open();
      const home = (await seen(page)).sheet;
      await enterViewport(page);
      const mark = await boxNow(page, ".device-layer .device-mark");
      await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
      await page.waitForSelector(".device-mark.is-selected");
      const before = (await seen(page)).devices;

      await openOtherSheet(page, home);
      await page.keyboard.press(del);
      await page.waitForFunction(() => /is picked on/.test(document.querySelector(".toast")?.textContent ?? ""));
      const away = await seen(page);
      // No question about a Device he cannot see, and nothing written.
      expect(away.dialogs).toBe(0);
      expect(away.undo).toBe("Nothing to undo");

      // The toast's button opens the Sheet the pick is on, still picked; there Delete asks as it always did.
      await page.locator(".toast button", { hasText: /^Open / }).click();
      await page.waitForFunction((id) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === id, home);
      expect(await seen(page)).toMatchObject({ sheet: home, picked: 1, devices: before });
      await page.keyboard.press(del);
      await page.waitForFunction(() => [...document.querySelectorAll("[role=dialog], [role=alertdialog]")].some((el) => el.getClientRects().length > 0 && /^\s*Delete /.test(el.textContent ?? "")));
      await page.context().close();
    }, 90_000);
  }

  for (const [name, undo, redo] of [["Windows keys", "Control+z", "Control+y"], ["Mac keys", "Meta+z", "Meta+Shift+z"]] as const) {
    it(`Undo and Redo open the Sheet their step is on (${name})`, async () => {
      const page = await open();
      const home = (await seen(page)).sheet;
      await enterViewport(page);
      const first = page.locator(".device-layer .device-mark").first();
      const id = (await first.getAttribute("data-device-id"))!;
      const left = (): Promise<string> => page.evaluate((deviceId) => document.querySelector<HTMLElement>(`.device-mark[data-device-id="${deviceId}"]`)?.style.left ?? "", id);
      // Read in one go: a repaint can swap the mark between finding it and measuring it.
      const mark = await boxNow(page, `.device-layer .device-mark[data-device-id="${id}"]`);
      await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
      await page.waitForSelector(".device-mark.is-selected");
      const start = await left();
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Nudge");
      const nudged = await left();
      expect(nudged).not.toBe(start);

      // From a Sheet that shows none of it, the key used to change the job and leave the screen as it was.
      await openOtherSheet(page, home);
      await page.keyboard.press(undo);
      await page.waitForFunction((sheet) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === sheet, home);
      expect(await left()).toBe(start);
      // What the step moved back is picked there, so he can tell what changed.
      expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-desk]:not(.sp-desk) .device-mark.is-selected")].map((el) => el.dataset.deviceId))).toEqual([id]);

      await openOtherSheet(page, home);
      await page.keyboard.press(redo);
      await page.waitForFunction((sheet) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === sheet, home);
      expect(await left()).toBe(nudged);
      await page.context().close();
    }, 90_000);
  }

  it("Undo in a split view leaves the desk where it is when a pane already shows the step's Sheet", async () => {
    const page = await open();
    const home = (await seen(page)).sheet;
    await page.locator("[data-split-menu]").click();
    await page.locator('[data-canvas-item="split-columns"]').click();
    await page.waitForSelector("[data-split-pane]:not(.is-active) [data-split-body]");
    await enterViewport(page);
    const mark = await boxNow(page, "[data-desk]:not(.sp-desk) .device-layer .device-mark");
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForSelector(".device-mark.is-selected");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Nudge");

    // Work in the other pane: the desk moves there, and the first Sheet stays in sight in its pane.
    const body = await boxNow(page, "[data-split-pane]:not(.is-active) [data-split-body]");
    await page.mouse.click(body.x + body.width / 2, body.y + body.height * 0.9);
    await page.waitForFunction((was) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId !== was, home);
    const other = (await seen(page)).sheet;
    const panes = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll("[data-split-pane]")].map((pane) => pane.querySelector(".split-pick-words")?.textContent ?? "desk"));
    const before = await panes();
    expect(before.filter((words) => words === "desk")).toHaveLength(1);

    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") !== "Undo Nudge");
    await page.waitForTimeout(400);
    // It used to open the step's Sheet on the desk too: two panes with one Sheet, and the Sheet he worked on gone.
    expect((await seen(page)).sheet).toBe(other);
    expect(await panes()).toEqual(before);
    await page.context().close();
  }, 90_000);

  it("Esc in a split view lets go of the Device still drawn as picked in the pane he left", async () => {
    const page = await open();
    const home = (await seen(page)).sheet;
    await page.locator("[data-split-menu]").click();
    await page.locator('[data-canvas-item="split-columns"]').click();
    await page.waitForSelector("[data-split-pane]:not(.is-active) [data-split-body]");
    await enterViewport(page);
    const mark = await boxNow(page, "[data-desk]:not(.sp-desk) .device-layer .device-mark");
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForSelector(".device-mark.is-selected");
    const body = await boxNow(page, "[data-split-pane]:not(.is-active) [data-split-body]");
    await page.mouse.click(body.x + body.width / 2, body.y + body.height * 0.9);
    await page.waitForFunction((was) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId !== was, home);
    const inPane = (): Promise<number> => page.evaluate(() => document.querySelector("[data-split-pane]:not(.is-active) .split-paper")?.shadowRoot?.querySelectorAll(".device-mark.is-selected").length ?? -1);
    await page.waitForFunction(() => (document.querySelector("[data-split-pane]:not(.is-active) .split-paper")?.shadowRoot?.querySelectorAll(".device-mark.is-selected").length ?? 0) === 1);
    // Esc did nothing here: the Device stayed blue in the other pane and Delete went on asking about it.
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => (document.querySelector("[data-split-pane]:not(.is-active) .split-paper")?.shadowRoot?.querySelectorAll(".device-mark.is-selected").length ?? 0) === 0, undefined, { timeout: 5000 });
    expect(await inPane()).toBe(0);
    await page.keyboard.press("Delete");
    await page.waitForTimeout(400);
    expect(await page.locator("[data-delete-dialog]").count()).toBe(0);
    await page.context().close();
  }, 90_000);

  it("closing a split pane gives the desk the keys", async () => {
    const page = await open();
    await page.locator("[data-split-menu]").click();
    await page.locator('[data-canvas-item="split-columns"]').click();
    await page.waitForSelector("[data-split-pane]:not(.is-active) [data-split-body]");
    await page.locator("[data-split-pane]:not(.is-active) [data-split-close]").click();
    await page.waitForFunction(() => document.querySelectorAll("[data-split-pane]:not(.is-active)").length === 0);
    // The Close button went with its pane, and the keys were left on nothing.
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false, undefined, { timeout: 5000 });
    await page.context().close();
  }, 90_000);

  it("a table picked for a split pane takes the keys", async () => {
    const page = await open();
    await page.locator("[data-split-menu]").click();
    await page.locator('[data-canvas-item="split-columns"]').click();
    await page.waitForSelector("[data-split-pane]:not(.is-active) [data-split-body]");
    await page.locator("[data-split-pane]:not(.is-active) [data-split-pick]").click();
    await page.locator('[data-canvas-sub="split-tables"]').click();
    await page.locator('[data-canvas-item="split-table-door"]').click();
    await page.waitForSelector("[data-split-pane]:not(.is-active) [data-schedule-grid]");
    // The pane was built again, its button went with it, and the keys were left on nothing.
    await page.waitForFunction(() => document.activeElement?.closest("[data-split-pane]:not(.is-active)") !== null && document.activeElement !== document.body, undefined, { timeout: 5000 });
    await page.context().close();
  }, 90_000);

  it("Undo says what it did when the open page does not show the step", async () => {
    const page = await open();
    const home = (await seen(page)).sheet;
    const toast = (): Promise<string> => page.evaluate(() => document.querySelector(".toast")?.textContent?.trim() ?? "");

    // A step the page draws needs no words: the screen changes.
    await enterViewport(page);
    const mark = await boxNow(page, "[data-desk]:not(.sp-desk) .device-layer .device-mark");
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForSelector(".device-mark.is-selected");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Nudge");
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Nothing to undo");
    await page.waitForTimeout(400);
    expect(await toast()).not.toMatch(/does not show it/);

    // A field of the picked Device, put back in its card on the right: the card is the sign (it said "This page does not show it").
    await page.locator('.props-panel [data-selection-section] input[aria-label="Old tag"]').click();
    await page.keyboard.type("T-9");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Old tag/.test(document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? ""));
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Nothing to undo");
    await page.waitForTimeout(400);
    expect(await page.locator('.props-panel [data-selection-section] input[aria-label="Old tag"]').inputValue()).toBe("");
    expect(await toast()).not.toMatch(/does not show it/);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");

    // The Sheet's name, changed here and undone from another Sheet: nothing there shows it.
    // (The Sheets list would: with it open the list itself is the sign, and Plot adds no words.)
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-left-close]")?.click());
    await page.waitForFunction(() => document.querySelector(".left-panel") === null || document.querySelector(".left-panel")!.getClientRects().length === 0);
    await page.keyboard.press("F2");
    await page.waitForSelector("input.sheet-tab-rename");
    await page.keyboard.type("Renamed here");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") !== "Nothing to undo");
    await openOtherSheet(page, home);
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => /^Undid .*This page does not show it\.$/.test(document.querySelector(".toast")?.textContent?.trim() ?? ""));
    await page.keyboard.press("Control+y");
    await page.waitForFunction(() => /^Redid .*This page does not show it\.$/.test(document.querySelector(".toast")?.textContent?.trim() ?? ""));
    await page.context().close();
  }, 90_000);

  it("a click on the plan takes the keys out of a panel field", async () => {
    const page = await open();
    const field = page.locator(".props-panel input[data-pp-edit]").first();
    await field.click();
    await page.keyboard.press("End");
    await page.keyboard.type("Zz");
    const typed = await field.inputValue();
    expect(typed).toMatch(/Zz$/);

    // In Sheet mode a click on the plan picks the Viewport frame and paints nothing new, so focus
    // stayed in the field: Backspace then ate its last letter instead of going to the desk.
    const plan = await at(page, 0.5, 0.5);
    await page.mouse.click(plan.x, plan.y);
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false);
    await page.keyboard.press("Backspace");
    await page.waitForTimeout(300);
    expect(await page.locator(".props-panel input[data-pp-edit]").first().inputValue()).toBe(typed);
    await page.context().close();
  }, 90_000);

  it("a click on the plan takes the keys from a panel button, so Enter does not press it again", async () => {
    const page = await open();
    await page.locator('.icon-rail [data-left-panel="stencil"]').click();
    const add = page.locator(".left-panel button[data-block-new]:visible").first();
    await add.click();
    const dialogs = (): Promise<number> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[role=dialog], .dialog")].filter((el) => el.getClientRects().length > 0).length);
    await expect.poll(dialogs).toBe(1);
    await page.keyboard.press("Escape");
    await expect.poll(dialogs).toBe(0);

    // The keys came back to the button. A click on a Device left them there: Enter opened New Block again.
    await enterViewport(page);
    const mark = await boxNow(page, "[data-desk]:not(.sp-desk) .device-layer .device-mark");
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForSelector(".device-mark.is-selected");
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await page.waitForTimeout(400);
    expect(await dialogs()).toBe(0);
    await page.context().close();
  }, 90_000);

  it("an arrow key in the Issue window does not move the Device picked behind it", async () => {
    const page = await open();
    await enterViewport(page);
    const mark = await boxNow(page, "[data-desk]:not(.sp-desk) .device-layer .device-mark");
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForSelector(".device-mark.is-selected");
    const left = (): Promise<string> => page.evaluate(() => document.querySelector<HTMLElement>(".device-mark.is-selected")?.style.left ?? "");
    const start = await left();
    await page.click('[data-head-menu="share"]');
    await page.locator("[data-head-pop] button", { hasText: /Issue Revision\b/ }).click();
    const dialog = page.locator('[aria-modal="true"]', { hasText: "Makes the final PDF" });
    await dialog.waitFor();
    // The keys on the window itself, not in one of its fields.
    await dialog.getByText("Makes the final PDF").click();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(900);
    expect(await left()).toBe(start);
    expect((await seen(page)).undo).toBe("Nothing to undo");
    await page.context().close();
  }, 90_000);

  it("the arrow keys and Delete leave a Device on a locked or hidden Layer alone", async () => {
    const page = await open();
    await page.locator('[data-left-panel="layers"]').click();
    await page.waitForSelector(".left-panel [data-layer-lock]", { state: "attached" });
    await enterViewport(page);
    const mark = await boxNow(page, "[data-desk]:not(.sp-desk) .device-layer .device-mark");
    const marks = (): Promise<number> => page.locator("[data-desk]:not(.sp-desk) .device-layer .device-mark").count();
    const all = await marks();
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForSelector(".device-mark.is-selected");

    // Lock every Layer: the Device stays picked, and an arrow says why it does not move.
    const press = (what: "layerLock" | "layerHide"): Promise<void> => page.evaluate(async (key) => {
      const buttons = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(".left-panel button")].filter((button) => button.dataset[key] !== undefined);
      for (const id of buttons().map((button) => button.dataset[key]!)) {
        const button = buttons().find((one) => one.dataset[key] === id);
        if (!button || button.getAttribute("aria-pressed") === "true") continue;
        button.click();
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }, what);
    await press("layerLock");
    const locked = (await seen(page)).undo;
    expect(locked).toMatch(/^Undo Lock /);
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => /Layer is locked on this (?:Sheet|Page)/.test(document.querySelector(".toast")?.textContent ?? ""));
    expect((await seen(page)).undo).toBe(locked);
    // Delete says the same before it asks anything.
    await page.keyboard.press("Delete");
    await page.waitForFunction(() => /Unlock it in Layers to delete this/.test(document.querySelector(".toast")?.textContent ?? ""));
    expect((await seen(page)).dialogs).toBe(0);

    // Hide every Layer: the pick goes with the Device, so the keys have nothing to act on.
    await press("layerHide");
    await page.waitForFunction((n) => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-layer .device-mark").length < n, all);
    const hidden = await seen(page);
    expect(hidden.picked).toBe(0);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Delete");
    await page.waitForTimeout(500);
    const after = await seen(page);
    expect(after.undo).toBe(hidden.undo);
    expect(after.dialogs).toBe(0);
    await page.context().close();
  }, 90_000);
  it("Undo of a Duplicate picks the Device it was made from again, and Redo picks the copy", async () => {
    const page = await open();
    await enterViewport(page);
    const mark = await boxNow(page, "[data-desk]:not(.sp-desk) .device-layer .device-mark");
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForSelector(".device-mark.is-selected");
    const picked = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-desk]:not(.sp-desk) .device-mark.is-selected")].map((el) => el.dataset.deviceId ?? ""));
    const [from] = await picked();
    const all = (await seen(page)).devices;
    await page.keyboard.press("Control+d");
    await page.waitForFunction((n) => document.querySelectorAll(".device-layer .device-mark").length === n + 1, all);
    const [copy] = await picked();
    expect(copy).not.toBe(from);
    await page.keyboard.press("Control+z");
    await page.waitForFunction((n) => document.querySelectorAll(".device-layer .device-mark").length === n, all);
    // It left him with nothing picked, so the next key did nothing.
    expect(await picked()).toEqual([from]);
    await page.keyboard.press("Control+y");
    await page.waitForFunction((n) => document.querySelectorAll(".device-layer .device-mark").length === n + 1, all);
    expect(await picked()).toEqual([copy]);
    await page.context().close();
  }, 90_000);

  it("Redo of a Device dropped from the Stencil picks that Device, not the one picked before it", async () => {
    const page = await open();
    await enterViewport(page);
    const picked = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-desk]:not(.sp-desk) .device-mark.is-selected")].map((el) => el.dataset.deviceId ?? ""));
    const mark = await boxNow(page, "[data-desk]:not(.sp-desk) .device-layer .device-mark");
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForSelector(".device-mark.is-selected");
    const [from] = await picked();
    const all = (await seen(page)).devices;
    await page.locator('.icon-rail [data-left-panel="stencil"]').click();
    await page.locator(".left-panel [data-block-id]:visible").first().click();
    const spot = await at(page, 0.5, 0.12);
    await page.mouse.move(spot.x, spot.y, { steps: 4 });
    await page.mouse.click(spot.x, spot.y);
    await page.waitForFunction((n) => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-layer .device-mark").length === n + 1, all);
    const [dropped] = await picked();
    expect(dropped).not.toBe(from);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    await page.waitForFunction((n) => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-layer .device-mark").length === n, all);
    expect(await picked()).toEqual([from]);
    await page.keyboard.press("Control+y");
    await page.waitForFunction((n) => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-layer .device-mark").length === n + 1, all);
    // The pick stayed on the Device placed before it, so Delete after a Redo took the wrong one.
    expect(await picked()).toEqual([dropped]);
    await page.context().close();
  }, 90_000);

  it("a placed picture comes picked, so the arrows and Delete act on it at once", async () => {
    const page = await open();
    await enterViewport(page);
    const chooser = page.waitForEvent("filechooser");
    await page.keyboard.type("IMAGEATTACH", { delay: 20 });
    await page.keyboard.press("Enter");
    await (await chooser).setFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from(TEST_PICTURE.bytesBase64, "base64") });
    await page.waitForFunction(() => /Picture/.test(document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? ""));
    // It lay over the plan with nothing picked: the arrows panned and Delete did nothing.
    await page.waitForSelector("[data-desk]:not(.sp-desk) .shape-mark.is-selected", { state: "attached" });
    await page.keyboard.press("Delete");
    await page.waitForFunction(() => /^Undo Delete/.test(document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? ""));
    expect(await page.locator("[data-desk]:not(.sp-desk) .shape-mark").count()).toBe(0);
    await page.context().close();
  }, 90_000);
  it("Delete, Cut, Copy and Duplicate on the picked Viewport frame say why they do nothing", async () => {
    const page = await open((file) => {
      let job = applyAction({ document: parsePlot(readFileSync(file, "utf8")), action: { type: "setScheduleAlone", kind: "patching", alone: true } });
      job = applyAction({ document: job, action: { type: "buildPatchingSchedule" } });
      job = applyAction({ document: job, action: { type: "closeSchedule" } });
      writeFileSync(file, serializePlot(job));
    });
    // On a plan a click never picks the frame now (KAL-1001): one click picks a thing or draws a box.
    const plan = await at(page, 0.5, 0.06);
    await page.mouse.click(plan.x, plan.y);
    await page.waitForTimeout(200);
    expect(await page.locator("[data-frame-pick-hint]").count()).toBe(0);
    // The Patching Schedule's own Page still picks its Viewport.
    await page.evaluate(() => document.querySelector<HTMLElement>('[data-sheet-tab="D1"]')!.click());
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === "D1");
    const p = await at(page, 0.5, 0.97);
    await page.mouse.click(p.x, p.y);
    await page.waitForSelector("[data-frame-pick-hint]");
    const before = (await seen(page)).undo;
    for (const [key, verb] of [["Delete", "delete"], ["Control+d", "duplicate"], ["Control+x", "cut"], ["Control+c", "copy"]] as const) {
      await page.keyboard.press(key);
      // Each key did nothing and said nothing.
      await page.waitForFunction((word) => new RegExp(`can't ${word} the Viewport`).test(document.querySelector(".toast")?.textContent ?? ""), verb);
    }
    const after = await seen(page);
    expect(after.undo).toBe(before);
    expect(after.dialogs).toBe(0);
    await page.context().close();
  }, 90_000);
  it("Esc out of Find gives the keys back to the desk", async () => {
    const page = await open();
    await enterViewport(page);
    await page.keyboard.press("Control+f");
    await page.waitForSelector(".find-pop [data-find-input]");
    // Find gives its field the keys a frame after it shows; letters typed before that went to the desk.
    await page.waitForFunction(() => document.activeElement?.matches(".find-pop [data-find-input]") ?? false);
    await page.keyboard.type("zz");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector(".find-pop") === null);
    // The keys sat on the page body, so Tab went to the left rail instead of the first Device.
    expect(await page.evaluate(() => document.activeElement?.matches("[data-desk]") ?? false)).toBe(true);
    await page.context().close();
  }, 90_000);
});
