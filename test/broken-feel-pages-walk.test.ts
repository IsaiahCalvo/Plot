import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
import { preparePlotForSave } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
// @ts-expect-error: plain ES module walk helpers
import { openJob } from "../scripts/lib/oss-walk-kit.mjs";

/**
 * The broken-feel audit (2026-11-10) on the pages Plot draws, with the test
 * site's Sample School: a row picked on a schedule page picks its Device on a
 * plan that is not on screen. Keys must not reach that plan, and the row must
 * show it is picked. Grid: /mnt/project-files/plot-ux/broken-feel-audit.md.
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

const undoLabel = (page: Page): Promise<string> => page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? "");

async function openSheet(page: Page, id: string): Promise<void> {
  await page.locator(`[data-sheet-tab="${id}"]`).click();
  await page.waitForFunction((sheet) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === sheet, id);
}

/** Draw one rectangle per offset on the open plan, with the command line and the mouse: one step each. */
async function drawRectangles(page: Page, offsets: readonly number[]): Promise<void> {
  const desk = page.locator("[data-desk]:not(.sp-desk)").first();
  const box = (await desk.boundingBox())!;
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  for (const dx of offsets) {
    await desk.focus();
    await page.keyboard.press("Escape");
    await page.keyboard.type("rec");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === "rectangle");
    await page.mouse.move(cx + dx, cy - 150);
    await page.mouse.down();
    await page.mouse.move(cx + dx + 40, cy - 125, { steps: 4 });
    await page.mouse.move(cx + dx + 80, cy - 100, { steps: 4 });
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .shape-mark.is-selected").length === 1);
    for (let i = 0; i < 3; i += 1) await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .shape-mark.is-selected").length === 0);
  }
}

/** Click the first Device row on the open page; gives back its Device id. */
async function pickRow(page: Page): Promise<string> {
  const row = page.locator('[data-desk] rect.ds-hit[data-open-row]:not([data-open-row="#table"])').first();
  const id = (await row.getAttribute("data-open-row"))!;
  const box = (await row.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() => /Selecting/.test(document.body.textContent ?? ""));
  return id;
}

describe("keys on the pages Plot draws, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  let jobFile = "";
  let saved = "";

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-broken-feel-pages-"));
    const doc = sampleSchool(readFileSync(path.join(repo, "scripts/demo/demo-floor-plan.pdf")), readFileSync(path.join(repo, "scripts/demo/demo-aerial.png")));
    saved = JSON.stringify(preparePlotForSave(doc));
    jobFile = path.join(root, "Sample School", "Sample School.plt");
    mkdirSync(path.dirname(jobFile), { recursive: true });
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
  }, 120_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
  });

  async function open(job = saved): Promise<Page> {
    writeFileSync(jobFile, job);
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await openJob(page, baseUrl);
    return page;
  }

  it("an arrow key on a schedule page does not move the picked Device on its plan", async () => {
    const page = await open();
    await openSheet(page, "G7");
    await pickRow(page);
    expect(await undoLabel(page)).toBe("Nothing to undo");
    for (const key of ["ArrowRight", "ArrowDown", "Shift+ArrowLeft"]) await page.keyboard.press(key);
    await page.waitForTimeout(900);
    // It used to read "Undo Nudge": the Device had moved on a plan that was not on screen.
    expect(await undoLabel(page)).toBe("Nothing to undo");
    await page.context().close();
  }, 120_000);

  it("a row picked on the Patching Schedule shows it is picked, and Delete asks about it", async () => {
    const page = await open();
    await openSheet(page, "D1");
    const id = await pickRow(page);
    const stroke = await page.evaluate((deviceId) => getComputedStyle(document.querySelector(`[data-desk] rect.ds-hit[data-open-row="${deviceId}"]`)!).stroke, id);
    expect(stroke).not.toBe("none");
    await page.keyboard.press("Delete");
    await page.waitForFunction(() => [...document.querySelectorAll("[role=dialog], [role=alertdialog]")].some((el) => el.getClientRects().length > 0 && /^\s*Delete /.test(el.textContent ?? "")));
    await page.context().close();
  }, 120_000);

  for (const [name, mod] of [["Windows keys", "Control"], ["Mac keys", "Meta"]] as const) {
    it(`Copy takes a row picked on a schedule page, and Duplicate says where its Device is (${name})`, async () => {
      const page = await open();
      await openSheet(page, "G7");
      await pickRow(page);
      const toast = (): Promise<string> => page.evaluate(() => document.querySelector(".toast")?.textContent?.trim() ?? "");

      // Duplicate would add a Device to a plan that is not on screen: it says where instead, and writes nothing.
      await page.keyboard.press(`${mod}+d`);
      await page.waitForFunction(() => /Open B\d+ to duplicate it/.test(document.querySelector(".toast")?.textContent ?? ""));
      expect(await undoLabel(page)).toBe("Nothing to undo");

      // Copy used to do nothing and say nothing; Paste then said "Nothing to paste".
      await page.keyboard.press(`${mod}+c`);
      await page.waitForFunction(() => /^Copied /.test(document.querySelector(".toast")?.textContent?.trim() ?? ""));
      expect(await toast()).toMatch(/Paste it on a plan/);

      // On its plan the copy pastes as a new Device.
      await openSheet(page, "B1");
      const before = await page.locator("[data-desk] .device-layer .device-mark").count();
      const box = (await page.locator("[data-desk] [data-viewport]").boundingBox())!;
      await page.mouse.dblclick(box.x + box.width * 0.5, box.y + box.height * 0.06);
      await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await page.keyboard.press(`${mod}+v`);
      await page.waitForFunction((n) => document.querySelectorAll("[data-desk] .device-layer .device-mark").length === n + 1, before);
      await page.context().close();
    }, 120_000);
  }

  it("an arrow on a picked wall box keeps its Device picked", async () => {
    const page = await open();
    await openSheet(page, "G2");
    const hit = page.locator("[data-desk] rect.ds-hit[data-wall-move][data-pick-device]").first();
    const box = (await hit.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const bar = (): Promise<string> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".sel-bar-lead")].filter((el) => el.getClientRects().length > 0).map((el) => el.parentElement?.textContent?.replace(/\s+/g, " ").trim() ?? "").join(" | "));
    await page.waitForFunction(() => [...document.querySelectorAll<HTMLElement>(".sel-bar-lead")].some((el) => el.getClientRects().length > 0));
    const picked = await bar();
    expect(picked).toMatch(/^Selecting /);

    // Visio keeps a shape picked through a nudge. The bar and the outlines used to go at the first arrow. PR #304 names a burst of arrows Nudge, as on the plan.
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Nudge");
    await page.waitForTimeout(500);
    expect(await bar()).toBe(picked);
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Nothing to undo");
    await page.waitForTimeout(500);
    expect(await bar()).toBe(picked);
    await page.context().close();
  }, 120_000);

  it("a click on the plan enters what is typed in a schedule cell", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    await page.locator("[data-open-schedule]").first().click();
    // The Camera Schedule leads with N01's columns: Block Name, Floor, Location (hf-table, 2026-11-16).
    const cell = page.locator('.jss_worksheet td[data-x="2"][data-y="2"]');
    await cell.waitFor();
    await cell.click();
    await page.keyboard.type("Hall 9");
    const editing = (): Promise<boolean> => page.evaluate(() => document.querySelector(".jss_worksheet td.editor") !== null);
    expect(await editing()).toBe(true);

    // Excel enters the cell when he clicks away. The cell used to stay open, with the keys still in it.
    const plan = (await page.locator("[data-desk] [data-viewport]").boundingBox())!;
    await page.mouse.click(plan.x + plan.width / 2, plan.y + 40);
    await page.waitForFunction(() => document.querySelector(".jss_worksheet td.editor") === null);
    await page.waitForFunction(() => document.querySelector('.jss_worksheet td[data-x="2"][data-y="2"]')?.textContent?.trim() === "Hall 9");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") !== "Nothing to undo");
    await page.context().close();
  }, 120_000);
  it("a click on a Device on the plan takes the keys from the schedule under it", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    await page.locator("[data-open-schedule]").first().click();
    // The Camera Schedule leads with N01's columns: Block Name, Floor, Location (hf-table, 2026-11-16).
    const cell = page.locator('.jss_worksheet td[data-x="2"][data-y="2"]');
    await cell.waitFor();
    await cell.click();
    const words = (await cell.textContent()) ?? "";
    await page.waitForFunction(() => document.activeElement?.classList.contains("sc-grid-sink"));

    // Marks in sight: the schedule strip and the tabs cover part of the plan.
    const seenMarks = (): Promise<{ x: number; y: number }[]> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-desk]:not(.sp-desk) .device-layer .device-mark")].map((mark) => {
      const box = mark.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, mark };
    }).filter((at) => at.mark.contains(document.elementFromPoint(at.x, at.y))).map(({ x, y }) => ({ x, y })));
    // A bare spot of the plan in sight, to double-click into the Viewport.
    const spot = await page.evaluate(() => {
      const box = document.querySelector("[data-desk]:not(.sp-desk) [data-viewport]")!.getBoundingClientRect();
      for (let y = Math.max(box.top, 0) + 12; y < box.bottom; y += 12) {
        for (let x = Math.max(box.left, 0) + 12; x < box.right; x += 12) {
          const top = document.elementFromPoint(x, y);
          if (top?.closest("[data-desk] [data-viewport]") && !top.closest(".device-mark, [data-shape-id], [data-notes-frame], [data-marker-id]")) return { x, y };
        }
      }
      return null;
    });
    await page.mouse.dblclick(spot!.x, spot!.y);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    // The camera eases into the plan: wait for the marks to stand still.
    await page.waitForTimeout(700);
    const mark = (await seenMarks())[0]!;
    await page.mouse.click(mark.x, mark.y);
    await page.waitForSelector("[data-desk]:not(.sp-desk) .device-mark.is-selected");

    // The grid kept the keys: the arrow moved its active cell and Delete cleared it, with a Device picked on the plan.
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Nudge");
    await page.keyboard.press("Delete");
    await page.waitForFunction(() => [...document.querySelectorAll<HTMLElement>("[role=dialog], [role=alertdialog]")].some((el) => el.getClientRects().length > 0 && /^\s*Delete /.test(el.textContent ?? "")));
    await page.keyboard.press("Escape");
    expect(await cell.textContent()).toBe(words);

    // A click in the grid gives it the keys back.
    await cell.click();
    await page.keyboard.type("Hall 4");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector('.jss_worksheet td[data-x="2"][data-y="2"]')?.textContent?.trim() === "Hall 4");
    await page.context().close();
  }, 120_000);
  it("a click from one panel field to the next keeps the keys in the field clicked", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const active = (): Promise<string> => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName ?? "");

    // The Sheet's card: the name commits on the way out, and the paint gave the keys to the desk mid click.
    const name = page.locator('.props-panel input[aria-label="Page name"]');
    const floor = page.locator('.props-panel input[aria-label="Floor"]');
    await name.click();
    await page.keyboard.press("End");
    await page.keyboard.type(" East");
    await floor.click();
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") !== "Nothing to undo");
    await page.waitForTimeout(300);
    expect(await active()).toBe("Floor");
    // What he types next goes in the field he clicked, not to the plan (letters arm tools there).
    await page.keyboard.type("2");
    expect(await floor.inputValue()).toMatch(/2$/);
    expect(await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool)).toBe("select");

    // A Typical's parts: the commit pulled the keys back into the part he had left, so "Part 2" was typed into Part 1.
    await page.locator('[data-left-panel="typicals"]').click();
    await page.locator("[data-ty-open]").first().click();
    const part1 = page.locator('.left-panel input[aria-label="Part 1 description"]');
    const part2 = page.locator('.left-panel input[aria-label="Part 2 description"]');
    await part1.waitFor();
    const before = [await part1.inputValue(), await part2.inputValue()];
    await part1.click();
    await page.keyboard.press("End");
    await page.keyboard.type(" one");
    await part2.click();
    await page.waitForTimeout(400);
    expect(await active()).toBe("Part 2 description");
    await page.keyboard.press("End");
    await page.keyboard.type(" two");
    expect(await part1.inputValue()).toBe(`${before[0]} one`);
    expect(await part2.inputValue()).toBe(`${before[1]} two`);

    // A click on the plan takes the keys out of the part, and Undo then steps the job back.
    const plan = await page.evaluate(() => {
      const box = document.querySelector("[data-desk]:not(.sp-desk) [data-viewport]")!.getBoundingClientRect();
      for (let y = Math.max(box.top, 0) + 12; y < box.bottom; y += 12) {
        for (let x = Math.max(box.left, 0) + 12; x < box.right; x += 12) {
          if (document.elementFromPoint(x, y)?.closest("[data-desk] [data-viewport]")) return { x, y };
        }
      }
      return null;
    });
    await page.mouse.click(plan!.x, plan!.y);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.activeElement?.matches("[data-desk]") ?? false)).toBe(true);
    await page.keyboard.press("Control+z");
    await page.waitForFunction((was) => document.querySelector<HTMLInputElement>('.left-panel input[aria-label="Part 2 description"]')?.value === was, before[1]);
    await page.context().close();
  }, 120_000);

  for (const [name, undo, redo] of [["Windows keys", "Control+z", "Control+y"], ["Mac keys", "Meta+z", "Meta+Shift+z"]] as const) {
    it(`Undo in a panel field with nothing typed in it steps the job back (${name})`, async () => {
      const page = await open();
      await openSheet(page, "B1");
      const active = (): Promise<string> => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName ?? "");

      // Enter saves a Typical's part and the keys stay in it: Undo there did nothing and said nothing.
      await page.locator('[data-left-panel="typicals"]').click();
      await page.locator("[data-ty-open]").first().click();
      const part = page.locator('.left-panel input[aria-label="Part 2 description"]');
      await part.waitFor();
      const was = await part.inputValue();
      await part.click();
      await page.keyboard.press("End");
      await page.keyboard.type(" two");
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") !== "Nothing to undo");
      await page.waitForTimeout(300);
      expect(await active()).toBe("Part 2 description");
      await page.keyboard.press(undo);
      await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Nothing to undo");
      // The field with the keys shows what the job now holds.
      expect(await part.inputValue()).toBe(was);
      await page.keyboard.press(redo);
      await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") !== "Nothing to undo");
      expect(await part.inputValue()).toBe(`${was} two`);

      // A tick box holds no text: Undo right after a tick takes the tick back.
      const tick = page.locator('.left-panel label:has(input[type="checkbox"]):visible').first();
      const box = tick.locator('input[type="checkbox"]');
      const ticked = await box.isChecked();
      await tick.click();
      await expect.poll(() => box.isChecked()).toBe(!ticked);
      await page.waitForTimeout(400);
      expect(await page.evaluate(() => document.activeElement?.matches("input[type=checkbox]") ?? false)).toBe(true);
      await page.keyboard.press(undo);
      await expect.poll(() => box.isChecked()).toBe(ticked);
      await page.context().close();
    }, 120_000);
  }

  it("Esc in a Closets field puts back what it held and gives the desk the keys", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="closets"]').click();
    const floor = page.locator('[data-closets-pane] input[aria-label="Floor"]').first();
    await floor.waitFor();
    const was = await floor.inputValue();
    await floor.click();
    await page.keyboard.press("End");
    await page.keyboard.type("9");
    expect(await floor.inputValue()).toBe(`${was}9`);
    await page.keyboard.press("Escape");
    // It used to do nothing: the 9 stayed, and the next click saved it. (No fixed wait: the slow runner took longer,
    // and a full suite on four busy cores took over 5 s twice on Nov 13 and 14, so wait on what Esc does, in its order.)
    await expect.poll(() => floor.inputValue(), { timeout: 20_000 }).toBe(was);
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false, undefined, { timeout: 20_000 }).catch(async (error) => {
      throw new Error(`${error.message}; the keys are on ${await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 160))}`);
    });
    await page.waitForTimeout(300);
    expect(await floor.inputValue()).toBe(was);
    expect(await page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label"))).toBe("Nothing to undo");
    // The panel stays open: Esc left the field, no more.
    expect(await floor.isVisible()).toBe(true);
    await page.context().close();
  }, 120_000);

  it("Change the job's heights, pressed inside a Typical, shows the heights", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="typicals"]').click();
    await page.locator("[data-ty-open]").first().click();
    const button = page.locator(".left-panel [data-ty-heights-open]");
    await button.waitFor();
    await button.click();
    // The heights are on the list of all Typicals: the button opened them there, out of sight, and nothing moved.
    const fold = page.locator('.left-panel [data-ty-fold="heights"]');
    await fold.waitFor({ state: "visible" });
    expect(await fold.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(true);
    await page.waitForFunction(() => document.activeElement?.matches("[data-ty-height]") ?? false);
    const box = (await page.locator(".left-panel [data-ty-height]").first().boundingBox())!;
    expect(box.y).toBeGreaterThan(0);
    expect(box.y).toBeLessThan(900);
    await page.context().close();
  }, 120_000);

  it("Show on plan, pressed with Enter, gives the plan the keys while the closet tag rides the pointer", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="closets"]').click();
    await page.locator(".left-panel:visible [data-cl-add]").click();
    const show = page.locator(".left-panel:visible [data-cl-spot]", { hasText: "Show on plan" }).last();
    await show.waitFor();
    await show.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Placing/.test(document.body.textContent ?? ""));
    // The keys stayed on the button: Enter pressed it again, and Esc left them on the rail.
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !/Placing/.test(document.body.textContent ?? ""));
    expect(await page.evaluate(() => document.activeElement?.matches("[data-desk]") ?? false)).toBe(true);
    await page.context().close();
  }, 120_000);

  it("with the keys alone: Add closet lands on the new closet's name, and Enter sets its tag on the plan", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="closets"]').click();
    const add = page.locator(".left-panel:visible [data-cl-add]");
    await add.waitFor();
    const cards = await page.locator(".left-panel:visible .clo-card").count();
    await add.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction((n) => document.querySelectorAll(".left-panel .clo-card").length > n, cards);
    // The keys went to the plan, a dozen Tabs from the closet just made.
    await page.waitForFunction(() => document.activeElement?.matches('[data-closets-pane] input[data-cl-field="name"]') ?? false, undefined, { timeout: 5000 });
    const show = page.locator(".left-panel:visible [data-cl-spot]", { hasText: "Show on plan" }).last();
    await show.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("[data-closet-insert-hint]");
    expect(await page.locator("[data-closet-insert-hint]").innerText()).toMatch(/press Enter/);
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false);
    // Enter did nothing: only a click could set the tag down.
    await page.mouse.move(2, 2);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Show closet on plan|closet tag/i.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? ""), undefined, { timeout: 5000 });
    expect(await page.locator("[data-closet-insert-hint]").count()).toBe(0);
    // The tag is picked, so the arrows nudge it into its room.
    await page.waitForFunction(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .shape-mark.is-selected, [data-desk]:not(.sp-desk) .is-selected").length > 0, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("Tab walks the whole Closets panel: it reaches Show on plan and Add closet, and never sticks", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="closets"]').click();
    const name = page.locator('.left-panel:visible input[data-cl-field="name"]').first();
    await name.waitFor();
    await name.focus();
    const seen: string[] = [];
    for (let i = 0; i < 60; i += 1) {
      await page.keyboard.press("Tab");
      const at = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement | null;
        if (!a?.closest("[data-closets-pane]")) return "out";
        return a.dataset.clKey ?? (a.hasAttribute("data-cl-spot") ? "show" : a.hasAttribute("data-cl-add") ? "add" : a.tagName);
      });
      // Tab stuck for good on the floor rule, and stepped over every button.
      expect(seen.at(-1) === at && at !== "BUTTON" && at !== "INPUT" && at !== "SELECT", `stuck on ${at}`).toBe(false);
      if (at === "out") break;
      seen.push(at);
    }
    expect(seen).toContain("show");
    expect(seen).toContain("add");
    // A changed name keeps on Tab, and the keys go on to the next control, not to the plan.
    await name.focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("MDF West");
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => /closet/i.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? ""), undefined, { timeout: 5000 });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest("[data-closets-pane]")) && !(document.activeElement as HTMLElement).matches('[data-cl-field="name"]'))).toBe(true);
    expect(await page.locator('.left-panel:visible input[data-cl-field="name"]').first().inputValue()).toBe("MDF West");
    await page.context().close();
  }, 120_000);

  it("the action search finds the Next card's step, so the keys reach it without forty Tabs", async () => {
    // The sample school is ready to issue, and Issue has no card (it is the header's button): B01 with
    // its scale wiped has a step to take, "Set the scale".
    const job = JSON.parse(saved);
    for (const section of job.sections) for (const sheet of section.sheets) if (sheet.id === "B1") delete sheet.viewport.drawingScale;
    const page = await open(JSON.stringify(job));
    await openSheet(page, "B1");
    const card = page.locator(".pp-next-btn:visible").first();
    await card.waitFor();
    const words = (await card.innerText()).replace(/\s+/g, " ").trim();
    await page.locator("[data-desk]:not(.sp-desk)").focus();
    await page.keyboard.press("ControlOrMeta+k");
    await page.locator(".cl-input").waitFor();
    await page.keyboard.type("next");
    const first = page.locator(".cl-row").first();
    await first.waitFor();
    // "next" found only the snaps; the step the card offers was not an action at all.
    expect((await first.locator(".cl-label").innerText()).replace(/\s+/g, " ").trim()).toBe(`Next: ${words}`);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => !document.querySelector(".cl-input"), undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("a closet tag set down with a Device picked leaves only the tag drawn as picked", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const view = (await page.locator("[data-desk]:not(.sp-desk) [data-viewport]").boundingBox())!;
    await page.mouse.dblclick(view.x + view.width * 0.5, view.y + view.height * 0.06);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    const mark = (await page.locator("[data-desk]:not(.sp-desk) .device-layer .device-mark").first().boundingBox())!;
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForSelector(".device-mark.is-selected");
    await page.locator('[data-left-panel="closets"]').click();
    await page.locator(".left-panel:visible [data-cl-add]").click();
    await page.locator(".left-panel:visible [data-cl-spot]", { hasText: "Show on plan" }).last().click();
    await page.waitForFunction(() => /Placing/.test(document.body.textContent ?? ""));
    await page.mouse.move(view.x + view.width * 0.5, view.y + view.height * 0.5, { steps: 4 });
    await page.mouse.click(view.x + view.width * 0.5, view.y + view.height * 0.5);
    await page.waitForFunction(() => /closet/i.test(document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? "") && document.querySelector("[data-desk]:not(.sp-desk) .shape-mark.is-selected") !== null);
    // The Device picked before stayed blue beside the tag, so two things looked picked and Delete took one.
    await page.waitForFunction(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-mark.is-selected").length === 0, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("a table opened from the Schedules list takes the keys, so the arrows move in it at once", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    const card = page.locator('.left-panel:visible [data-open-schedule="door"]');
    await card.waitFor();
    await card.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("[data-schedule] [data-schedule-grid] tbody tr");
    // The keys were left on nothing: the arrows did nothing until he clicked a cell.
    await page.waitForFunction(() => document.activeElement?.matches(".sc-grid-sink") ?? false, undefined, { timeout: 5000 });
    const at = (): Promise<string | null> => page.evaluate(() => document.querySelector("[data-schedule] [data-schedule-grid] td.highlight-selection, [data-schedule] [data-schedule-grid] td.highlight")?.getAttribute("data-y") ?? null);
    expect(await at()).toBe("0");
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.querySelector("[data-schedule] [data-schedule-grid] td.highlight-selection, [data-schedule] [data-schedule-grid] td.highlight")?.getAttribute("data-y") === "1");
    // Opening the table picks no Device.
    expect(await undoLabel(page)).not.toMatch(/Nudge|Delete/);
    await page.context().close();
  }, 120_000);

  it("Fill the canvas gives the table the keys, and the arrows no longer nudge the Device it covers", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    await page.locator('.left-panel:visible [data-open-schedule="door"]').click();
    await page.waitForSelector("[data-schedule] [data-schedule-grid] tbody tr");
    await page.waitForFunction(() => document.activeElement?.matches(".sc-grid-sink") ?? false, undefined, { timeout: 5000 });
    // The second row's Device is picked on the plan.
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-mark.is-selected").length > 0, undefined, { timeout: 5000 });
    const before = await undoLabel(page);
    await page.locator("[data-schedule] [data-schedule-wide]").click();
    await page.waitForSelector(".schedule-card.is-full");
    // The keys stayed on the button, and the arrows moved the Device under the table.
    await page.waitForFunction(() => document.activeElement?.matches(".sc-grid-sink") ?? false, undefined, { timeout: 5000 });
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.querySelector("[data-schedule] [data-schedule-grid] td.highlight-selection, [data-schedule] [data-schedule-grid] td.highlight")?.getAttribute("data-y") === "2");
    expect(await undoLabel(page)).toBe(before);
    // With the keys on a button of the filled table, the arrows still leave the covered plan alone.
    await page.locator("[data-schedule] [data-open-find]").focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(700);
    expect(await undoLabel(page)).toBe(before);
    await page.context().close();
  }, 120_000);

  it("ticking a column in the table's Print menu keeps the keys on that box", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    await page.locator('.left-panel:visible [data-open-schedule="door"]').click();
    await page.waitForSelector("[data-schedule] [data-schedule-grid] tbody tr");
    await page.locator("[data-schedule] .sc-print > summary").click();
    const box = page.locator('[data-schedule] [data-print-col="floor"]');
    await box.focus();
    await page.keyboard.press("Space");
    await page.waitForFunction(() => /prints/.test(document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? ""), undefined, { timeout: 5000 });
    // The keys went to the plan with the menu still open.
    await page.waitForFunction(() => document.activeElement?.matches('[data-print-col="floor"]') ?? false, undefined, { timeout: 5000 });
    expect(await box.isChecked()).toBe(false);
    await page.keyboard.press("Space");
    await page.waitForFunction(() => (document.querySelector<HTMLInputElement>('[data-schedule] [data-print-col="floor"]')?.checked ?? false) && (document.activeElement?.matches('[data-print-col="floor"]') ?? false), undefined, { timeout: 5000 });
    // Print earlier keeps the keys on the same column's button.
    const up = page.locator('[data-schedule] [data-print-up="floor"]');
    await up.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.matches('[data-print-up="floor"]') ?? false, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("closing the table with its Close button gives the plan the keys", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    await page.locator('.left-panel:visible [data-open-schedule="door"]').click();
    await page.waitForSelector("[data-schedule] [data-schedule-grid] tbody tr");
    await page.locator("[data-schedule] [data-close-schedule]").click();
    await page.waitForFunction(() => !document.querySelector("[data-schedule] [data-schedule-grid]"));
    // The button went with the table and the keys were left on nothing.
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("a right-click while a Stencil tile or a closet tag rides the pointer stops the placing and opens no menu", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator("[data-desk]:not(.sp-desk) [data-viewport]").dblclick({ position: { x: 30, y: 30 } });
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    await page.locator('[data-left-panel="stencil"]').click();
    await page.locator('.left-panel [data-block-id="block-cr"]:visible').click();
    await page.waitForSelector("[data-place-done]");
    const box = (await page.locator("[data-desk]:not(.sp-desk) [data-viewport]").boundingBox())!;
    const marks = (): Promise<number> => page.evaluate(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-mark").length);
    const before = await marks();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5, { steps: 3 });
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5, { button: "right" });
    // The menu of the Device picked before opened, and the click that closed it dropped a Device.
    await page.waitForFunction(() => !document.querySelector("[data-place-done]"), undefined, { timeout: 5000 }).catch(async (error: unknown) => {
      // This step missed twice on the slow runner and never here: say what the page held when it did.
      const held = await page.evaluate(() => {
        const active = document.activeElement;
        return `keys on <${active?.tagName.toLowerCase()} class="${active?.className}">, Stencil ${document.querySelector('.left-panel [data-block-id="block-cr"]')?.getClientRects().length ? "open" : "shut"}, menu ${document.querySelector(".canvas-menu") ? "open" : "none"}, desk focus ${document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus}`;
      });
      throw new Error(`the right-click did not stop the placing: ${held}`, { cause: error });
    });
    expect(await page.locator(".canvas-menu:visible").count()).toBe(0);
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.waitForTimeout(500);
    expect(await marks()).toBe(before);
    // With the keys still on the tile (a slow machine hands them to the plan later), Esc shut the
    // Stencil and left the tile riding.
    await page.locator('.left-panel [data-block-id="block-cr"]:visible').click();
    await page.waitForSelector("[data-place-done]");
    await page.locator('.left-panel [data-block-id="block-cr"]:visible').focus();
    expect(await page.evaluate(() => document.activeElement?.matches('[data-block-id="block-cr"]') ?? false)).toBe(true);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("[data-place-done]"), undefined, { timeout: 5000 });
    expect(await page.locator('.left-panel [data-block-id="block-cr"]:visible').count()).toBe(1);
    // The closet tag: the hint names the right-click, and it cancels.
    await page.locator('[data-left-panel="closets"]').click();
    await page.locator(".left-panel:visible [data-cl-add]").click();
    await page.locator(".left-panel:visible [data-cl-spot]").last().click();
    await page.waitForSelector("[data-closet-insert-hint]");
    expect(await page.locator("[data-closet-insert-hint]").innerText()).toMatch(/right-click cancels/);
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4, { steps: 3 });
    await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.4, { button: "right" });
    await page.waitForFunction(() => !document.querySelector("[data-closet-insert-hint]"), undefined, { timeout: 5000 });
    expect(await page.locator(".canvas-menu:visible").count()).toBe(0);
    await page.context().close();
  }, 120_000);

  it("Undo of a move typed in the Device card's More keeps the Device picked and More open", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const mark = (await page.locator("[data-desk]:not(.sp-desk) .device-mark").nth(2).boundingBox())!;
    await page.mouse.dblclick(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForFunction(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-mark.is-selected").length > 0);
    await page.locator(".pp-more-btn:visible").first().click();
    const x = page.locator('[data-pp-edit="device-x"]:visible').first();
    await x.waitFor();
    const was = await x.inputValue();
    await x.click();
    await page.keyboard.press("ControlOrMeta+a");
    // Typed long, so the field's words differ from the rounded number the card shows.
    await page.keyboard.type(`${(Number(was) + 2).toFixed(2)}0001`);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Move (?:Device|Block)/.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? ""));
    for (const way of ["undo", "redo", "undo"] as const) {
      await page.locator(`.strip-btn[data-history=${way}]`).click();
      await page.waitForFunction((moved) => /Move (?:Device|Block)/.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? "") === moved, way === "redo", { timeout: 5000 }).catch(async () => { throw new Error(way + " label: " + (await page.evaluate(() => [...document.querySelectorAll("[data-history]")].map((b) => b.className + "=" + b.getAttribute("aria-label")).join(" | ")))); });
      await page.waitForTimeout(400);
      // More closed at the press, so the card he was working in went away.
      expect(await page.locator('[data-pp-edit="device-x"]:visible').count(), way).toBeGreaterThan(0);
      expect(await page.locator("[data-desk]:not(.sp-desk) .device-mark.is-selected").count(), way).toBeGreaterThan(0);
    }
    expect(await page.locator('[data-pp-edit="device-x"]:visible').first().inputValue()).toBe(was);
    await page.context().close();
  }, 120_000);

  it("a new job made from the Menu puts the keys on Place floor plan, not back on the Menu button", async () => {
    const page = await open();
    await page.locator(".rail-btn[aria-haspopup]").first().click();
    await page.locator("[role=menu] [role^=menuitem]", { hasText: "New / Import" }).first().click();
    await page.locator("[data-home-blank]").click();
    await page.locator("#job-folder").waitFor();
    await page.keyboard.type(`Keys Job ${Date.now()}`);
    await page.keyboard.press("Enter");
    await page.locator("[data-desk] [data-viewport-empty]").waitFor();
    // The window gave the keys back to the Menu button, so Enter opened the Menu over the new job.
    await page.waitForFunction(() => document.activeElement?.matches("[data-viewport-empty] input[type=file]") ?? false);
    // Enter on that button opens the file picker. The headless browser does not always raise its picker
    // event for a key press, so the check here is that Enter no longer opens the Menu and the keys stay put.
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.activeElement?.matches("[data-viewport-empty] input[type=file]") ?? false)).toBe(true);
    expect(await page.locator("[role=menu]:visible").count()).toBe(0);
    await page.context().close();
  }, 120_000);

  it("a left panel opened with its Alt key takes the keys, on its first control and not on Close", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const desk = (await page.locator("[data-desk]:not(.sp-desk)").first().boundingBox())!;
    await page.mouse.click(desk.x + desk.width / 2, desk.y + desk.height / 2);
    for (const key of ["Alt+5", "Alt+6", "Alt+4"]) {
      await page.keyboard.press(key);
      // The panel opened but the keys stayed on the desk, a dozen Tabs away from its first control.
      await page.waitForFunction(() => document.activeElement?.closest("[data-left-panel-host] .left-pane:not([hidden])") != null, undefined, { timeout: 5000 });
      expect(await page.evaluate(() => document.activeElement?.matches(".pane-close") ?? false)).toBe(false);
    }
    await page.context().close();
  }, 120_000);

  it("Up and Down step through the Typicals list, and deleting a Typical leaves the keys on the list", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.keyboard.press("Alt+5");
    const rows = page.locator("[data-left-panel-host] .ty-row");
    await rows.first().focus();
    const second = await rows.nth(1).getAttribute("data-ty-open");
    // The arrows did nothing on a row: the only way down the list was Tab.
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.tyOpen ?? "")).toBe(second);
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await page.locator("[data-left-panel-host] [data-ty-duplicate]").focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /^Undo Duplicate Typical/.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? ""));
    await page.locator("[data-left-panel-host] [data-ty-delete]").focus();
    await page.keyboard.press("Enter");
    // The keys fell to the plan behind the panel, so the next key acted on the drawing.
    await page.waitForFunction(() => document.activeElement?.matches("[data-left-panel-host] .ty-row") ?? false, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("Delete on the outlined detail of the open Typical says where its Delete is", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.keyboard.press("Alt+5");
    await page.locator("[data-left-panel-host] .ty-row").first().click();
    await page.locator("[data-left-panel-host] [data-left-pane=typicals] .pp-btn-inline").first().click();
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === "L1");
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false);
    // The detail wears the pick's outline, yet Delete did nothing and said nothing.
    await page.keyboard.press("Delete");
    await page.waitForFunction(() => /A1 is a Typical\. To delete it/.test(document.body.textContent ?? ""), undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("with the keys alone, Tab on a riser or a detail page picks the first thing, and Esc then Tab moves on", async () => {
    const page = await open();
    for (const [sheet, pickedNow] of [
      ["C1", () => /(?:Devices?|Blocks?)/.test(document.querySelector(".props-panel .pp-title")?.textContent ?? "")],
      ["L1", () => [...document.adoptedStyleSheets].some((sheet) => [...sheet.cssRules].some((rule) => /ds-hit\[data-open-typical/.test(rule.cssText) && /accent-wash/.test(rule.cssText)))],
    ] as const) {
      await openSheet(page, sheet);
      // Reach the page as the keys do: Tab from the last stop before it.
      await page.locator(".strip-split").first().focus();
      await page.keyboard.press("Tab");
      await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false);
      expect(await page.evaluate(pickedNow)).toBe(false);
      // Tab left the page for the tools: nothing on it could be picked without the mouse.
      await page.keyboard.press("Tab");
      await page.waitForFunction(pickedNow, undefined, { timeout: 5000 });
      expect(await page.evaluate(() => document.activeElement?.matches("[data-desk]") ?? false)).toBe(true);
      await page.keyboard.press("Escape");
      await page.waitForFunction((fn) => !(0, eval)(`(${fn})`)(), pickedNow.toString(), { timeout: 5000 });
      await page.keyboard.press("Tab");
      await page.waitForFunction(() => document.activeElement?.closest(".dock, [data-dock]") != null || document.activeElement?.matches(".dock-btn") === true, undefined, { timeout: 5000 });
    }
    await page.context().close();
  }, 120_000);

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
    await page.locator(".strip-split").first().focus();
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
    await page.locator(".strip-split").first().focus();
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
    await page.locator('[data-left-panel="markups"]').click();
    const row = (n: number) => page.locator("[data-left-panel-host] .ml-row").nth(n);
    const pressed = (): Promise<string> => page.evaluate(() => [...document.querySelectorAll("[data-left-panel-host] .ml-row")].map((el) => (el.getAttribute("aria-pressed") === "true" ? "1" : "0")).join(""));
    await row(0).click();
    await page.waitForFunction(() => document.querySelectorAll('[data-left-panel-host] .ml-row[aria-pressed="true"]').length === 1);
    // Shift took the one row alone, and so did Ctrl.
    await row(2).click({ modifiers: ["Shift"] });
    await page.waitForFunction(() => document.querySelectorAll('[data-left-panel-host] .ml-row[aria-pressed="true"]').length === 3, undefined, { timeout: 5000 });
    await row(1).click({ modifiers: ["Control"] });
    await page.waitForFunction(() => document.querySelectorAll('[data-left-panel-host] .ml-row[aria-pressed="true"]').length === 2, undefined, { timeout: 5000 });
    expect(await pressed()).toBe("101");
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
    await page.locator('[data-rail-window="front-abbr"]:visible').focus();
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
    await page.locator('[data-rail-window="front-cables"]:visible').focus();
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
    await page.keyboard.press("ArrowDown");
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
    await page.locator('[data-sheet-tab="B2"]').focus();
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
    await page.focus('[data-left-pane=layers] [data-layer-id="layer-cameras"] [data-layer-lock]');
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
    await page.click('[data-left-panel="notes"]');
    const button = (words: string) => page.locator("[data-left-pane=notes] button:visible").filter({ hasText: new RegExp(`^${words}$`) }).first();
    const undoWords = (): Promise<string | null> => page.evaluate(() => document.querySelector(".strip-btn[data-history=undo]")!.getAttribute("aria-label"));
    const active = (): Promise<string> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.textContent?.trim() || document.activeElement?.tagName || "none");
    await button("Add keynote").focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("[data-left-pane=notes] textarea.nl-text:focus");
    // The Undo button kept "Undo Add note" over the Edit note step he was typing.
    await page.keyboard.type("Seal every box");
    await page.waitForTimeout(300);
    expect(await undoWords()).toBe("Undo Edit keynote");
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
    await page.click('[data-left-panel="closets"]');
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
    await page.locator(".pp-more-btn").first().focus();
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
    await page.locator(".strip-split").first().focus();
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
    await page.locator(".strip-split").first().focus();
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
    await page.locator(".strip-split").first().focus();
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
    await page.locator(".strip-split").first().focus();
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
  it("in a Typical, Ctrl+Z after Add part gives the keys back to Add part, and so does Ctrl+Y", async () => {
    const page = await open();
    await page.locator('[data-left-panel="typicals"]').click();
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
    expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe(second);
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
