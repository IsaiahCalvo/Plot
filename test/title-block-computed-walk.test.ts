import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type Browser, type Page } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
// @ts-expect-error: plain ES module walk helpers
import { openJob } from "../scripts/lib/oss-walk-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { resetViewportJob } from "../scripts/lib/viewport-owns-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { finishAll, focusOf } from "../scripts/lib/title-block-expand-kit.mjs";

/**
 * The lead engineer's walk of the test site, 2026-11-10: the Sheet count,
 * drawing number, size, scale and For Record cells "do nothing on a
 * double-click", though the title block's menu says a double-click edits it.
 * Each now acts: a cell Plot works out says where its value comes from and
 * opens the place that sets it, and the For Record cell stamps the Sheet.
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

describe("a double-click on a title block cell that cannot be typed", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  const root = mkdtempSync(path.join(tmpdir(), "plot-tb-computed-walk-"));

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    child = spawn(process.execPath, [path.join(repo, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
      cwd: repo,
      env: { ...process.env, PLOT_JOBS_ROOT: root },
      stdio: ["ignore", "ignore", "inherit"],
    });
    const until = Date.now() + 90_000;
    while (Date.now() < until) {
      if (await fetch(`${baseUrl}/api/jobs-root`).then((r) => r.ok, () => false)) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    browser = await launchChromium();
  }, 120_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
    rmSync(root, { recursive: true, force: true });
  }, 60_000);

  async function open(): Promise<{ page: Page; errors: string[] }> {
    await resetViewportJob(baseUrl);
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await openJob(page, baseUrl);
    return { page, errors };
  }

  const STRIP = ".title-strip:not(.tb-float-strip)";
  const cell = (name: string): string => `${STRIP} [data-field="${name}"]`;
  /**
   * The tip that is showing, and how far its top left corner is from the cell's box, in px.
   * A tip goes after 5 seconds, which a loaded machine can spend before the test asks. With `keep`, asked once
   * before the double-click, the page itself looks every 50 ms and answers with the last tip it saw.
   */
  type Tip = { words: string; covers: boolean; gap: number; inWindow: boolean };
  const tip = (page: Page, selector: string, keep = false): Promise<Tip | null> =>
    page.evaluate(({ selector, keep }) => {
      const store = window as unknown as { lastTip?: Tip | null };
      const look = (): Tip | null => {
        const node = [...document.querySelectorAll<HTMLElement>(".field-tip")].find((item) => !item.hidden);
        const at = document.querySelector(selector)?.getBoundingClientRect();
        if (!node || !at) return null;
        const box = node.getBoundingClientRect();
        const dx = Math.max(at.left - box.right, box.left - at.right, 0);
        const dy = Math.max(at.top - box.bottom, box.top - at.bottom, 0);
        // What the double-click opened: the tip must not lie over any of it.
        const opened = [".zoom-menu:not([hidden])", '[data-rail-window-pop="project"]:not([hidden]) .rw-window', "[data-sheets-list]"].map((item) => document.querySelector(item)).filter((item): item is Element => item !== null);
        const covers = opened.some((item) => {
          const other = item.getBoundingClientRect();
          return other.width > 0 && other.height > 0 && box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top;
        });
        return { words: node.textContent ?? "", covers, gap: Math.hypot(dx, dy), inWindow: box.left >= 0 && box.top >= 0 && box.right <= window.innerWidth && box.bottom <= window.innerHeight };
      };
      if (!keep) return look();
      if (store.lastTip === undefined) {
        store.lastTip = null;
        window.setInterval(() => (store.lastTip = look() ?? store.lastTip), 50);
      }
      return look() ?? store.lastTip ?? null;
    }, { selector, keep });
  const places = (page: Page) =>
    page.evaluate(() => ({
      sheets: document.querySelector("[data-sheets-list]") !== null,
      window: document.querySelector<HTMLElement>("[data-rail-window-pop]:not([hidden])")?.dataset.railWindowPop ?? null,
      zoomMenu: document.querySelector<HTMLElement>(".zoom-menu")?.hidden === false,
      active: document.activeElement?.matches("[data-pp-paper]") ? "paper" : ((document.activeElement as HTMLElement | null)?.dataset.field ?? null),
    }));
  // A loaded machine (four walks on a two-core GitHub runner) can take seconds over what a fixed wait gave it:
  // each check waits until it holds, up to SETTLE, rather than reading once after a set time (PR 912).
  const SETTLE = { timeout: 15_000 };
  const stamp = (page: Page): Promise<string> => page.evaluate((selector) => document.querySelector(selector)?.textContent?.trim() ?? "", cell("forRecord"));

  const CASES = [
    { name: "sheetInSet", words: /^Plot counts the Pages in the set/, place: "sheets" },
    { name: "drawingNumber", words: /^Plot numbers a Page when you add it/, place: "sheets" },
    { name: "drawingSize", words: /^The paper is set for the whole job/, place: "window" },
    { name: "drawingScale", words: /^The floor plan's calibration sets the scale/, place: "zoomMenu" },
  ] as const;

  it("keeps the keys in Project settings when something in it changes", async () => {
    const { page, errors } = await open();
    await page.locator(cell("drawingSize")).first().dblclick({ force: true });
    await expect.poll(async () => (await places(page)).active, SETTLE).toBe("paper");
    // A change he did not make in this field, as a late read or a person beside him makes one: the window is drawn
    // again. Read in the same task: a moment later the window took the keys back, but a key pressed before went to the plan.
    const after = await page.evaluate(() => {
      const paper = document.activeElement!;
      const years = document.querySelector<HTMLSelectElement>("[data-pc-license-years]")!;
      years.value = [...years.options].find((one) => one.value !== years.value)!.value;
      years.dispatchEvent(new Event("change", { bubbles: true }));
      return { redrawn: !paper.isConnected, onPaper: document.activeElement?.matches("[data-pp-paper]") ?? false };
    });
    expect(after).toEqual({ redrawn: true, onPaper: true });
    expect(errors).toEqual([]);
    await page.context().close();
  }, 60_000);

  for (const item of CASES) {
    it(`${item.name}: enters the mode, says where the value comes from and opens the place that sets it`, async () => {
      const { page, errors } = await open();
      const before = await page.locator(cell(item.name)).first().textContent();
      expect(await tip(page, cell(item.name), true)).toBeNull();
      await page.locator(cell(item.name)).first().dblclick({ force: true });
      await expect.poll(() => focusOf(page), SETTLE).toBe("titleBlock");
      // The place that sets it opens.
      const opened = (now: Awaited<ReturnType<typeof places>>): boolean =>
        item.place === "sheets" ? now.sheets : item.place === "window" ? now.window === "project" && now.active === "paper" : now.zoomMenu;
      await expect.poll(async () => opened(await places(page)), SETTLE).toBe(true);
      // Project settings covers the cell by a few px at this size: the tip stands beside the window there.
      const near = item.place === "window" ? 24 : 8;
      // The tip says why, and points at the cell where it ended up, after the panel moved the Sheet over.
      await expect.poll(async () => {
        const one = await tip(page, cell(item.name), true);
        return Boolean(one && item.words.test(one.words) && one.gap < near && one.inWindow && !one.covers);
      }, SETTLE).toBe(true);
      const said = await tip(page, cell(item.name), true);
      expect(said?.words).toMatch(item.words);
      expect(said!.gap).toBeLessThan(near);
      expect(said!.inWindow).toBe(true);
      expect(said!.covers).toBe(false);
      const now = await places(page);
      if (item.place === "sheets") expect(now.sheets).toBe(true);
      if (item.place === "window") expect(now).toMatchObject({ window: "project", active: "paper" });
      if (item.place === "zoomMenu") expect(now.zoomMenu).toBe(true);
      // The value itself cannot be typed over.
      await page.keyboard.type("x");
      expect(await page.locator(cell(item.name)).first().textContent()).toBe(before);
      expect(errors).toEqual([]);
      await page.context().close();
    }, 120_000);
  }

  it("says it even when the Sheet is drawn again while the panel opens", async () => {
    const { page, errors } = await open();
    // The moment the Pages list is up, every cell is swapped for a new one, as a full paint of the desk does.
    await page.evaluate((selector) => {
      const look = (): void => {
        const old = document.querySelector(selector);
        if (old?.closest(".is-editing") && document.querySelector("[data-sheets-list]")) old.replaceWith(old.cloneNode(true));
        else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }, cell("sheetInSet"));
    await page.locator(cell("sheetInSet")).first().dblclick({ force: true });
    await expect.poll(async () => {
      const one = await tip(page, cell("sheetInSet"));
      return Boolean(one && /^Plot counts the Pages in the set/.test(one.words) && one.gap < 8);
    }, SETTLE).toBe(true);
    expect(errors).toEqual([]);
    await page.context().close();
  }, 120_000);

  it("keeps the Paper field when the window is drawn again a moment after it opens", async () => {
    const { page, errors } = await open();
    await page.locator(cell("drawingSize")).first().dblclick({ force: true });
    await expect.poll(async () => (await places(page)).active, SETTLE).toBe("paper");
    // A full paint, as when the job finishes loading: the window is a copy, and the old field is gone. On a slow
    // computer, where laying the copy out alone takes longer than the 250 ms it had, the caret went to the first field.
    const slow = await page.context().newCDPSession(page);
    await slow.send("Emulation.setCPUThrottlingRate", { rate: 12 });
    await page.evaluate(() => {
      const pop = document.querySelector('[data-rail-window-pop="project"]')!;
      pop.replaceWith(pop.cloneNode(true));
    });
    await expect.poll(async () => (await places(page)).active, SETTLE).toBe("paper");
    // Several paints in a row: a copy that is itself replaced before it took the caret still hands the field on.
    await page.evaluate(async () => {
      for (let paint = 0; paint < 4; paint += 1) {
        const pop = document.querySelector('[data-rail-window-pop="project"]')!;
        pop.replaceWith(pop.cloneNode(true));
        await new Promise((done) => setTimeout(done, 0));
      }
    });
    await expect.poll(async () => (await places(page)).active, SETTLE).toBe("paper");
    expect(errors).toEqual([]);
    await page.context().close();
  }, 120_000);

  it("already in the mode, a double-click on a computed cell does the same", async () => {
    const { page, errors } = await open();
    await page.locator(cell("drawingTitle")).first().dblclick({ force: true });
    await page.waitForSelector(`${STRIP}.is-editing`);
    await page.waitForTimeout(250);
    expect((await places(page)).sheets).toBe(false);
    await page.locator(cell("drawingNumber")).first().dblclick({ force: true });
    await expect.poll(() => focusOf(page), SETTLE).toBe("titleBlock");
    await expect.poll(async () => (await tip(page, cell("drawingNumber")))?.words ?? "", SETTLE).toMatch(/^Plot numbers a Page/);
    await expect.poll(async () => (await places(page)).sheets, SETTLE).toBe(true);

    // The big copy's cells answer too.
    await page.click("[data-tb-expand]");
    await finishAll(page);
    await page.locator('.tb-float-strip [data-field="drawingSize"]').first().dblclick({ force: true });
    await expect.poll(async () => (await places(page)).window, SETTLE).toBe("project");
    await page.waitForTimeout(700);
    // On the big copy the window may leave the tip no clear side: then the window stands alone.
    const big = await tip(page, '.tb-float-strip [data-field="drawingSize"]');
    if (big) expect(big).toMatchObject({ words: expect.stringMatching(/^The paper is set for the whole job/), covers: false });
    expect((await places(page)).window).toBe("project");
    expect(errors).toEqual([]);
    await page.context().close();
  }, 120_000);

  it("For Record: a double-click on its cell enters the mode and says how, and the next one stamps the Sheet", async () => {
    const { page, errors } = await open();
    expect(await stamp(page)).toBe("");
    // Off, the stamp has no size: its cell is the Revision head.
    const head = `${STRIP} .rev-head .revision`;
    await page.locator(head).first().dblclick({ force: true });
    await expect.poll(() => focusOf(page), SETTLE).toBe("titleBlock");
    await expect.poll(async () => (await tip(page, `${STRIP} .rev-head`))?.words ?? "", SETTLE).toBe("Double-click again to stamp this Page For Record");
    expect(await stamp(page)).toBe("");

    await page.locator(head).first().dblclick({ force: true });
    await expect.poll(() => stamp(page), SETTLE).not.toBe("");
    expect(await focusOf(page)).toBe("titleBlock");

    // On the stamp itself a double-click is one press, not two that cancel out.
    await page.locator(cell("forRecord")).first().dblclick({ force: true });
    await expect.poll(() => stamp(page), SETTLE).toBe("");
    // Two presses would have turned it back on a moment later: it stays off.
    await page.waitForTimeout(800);
    expect(await stamp(page)).toBe("");
    // And one click still turns it on.
    await page.locator(head).first().dblclick({ force: true });
    await expect.poll(() => stamp(page), SETTLE).not.toBe("");
    await page.locator(cell("forRecord")).first().click({ force: true });
    await expect.poll(() => stamp(page), SETTLE).toBe("");
    await page.waitForTimeout(800);
    expect(await stamp(page)).toBe("");
    expect(errors).toEqual([]);
    await page.context().close();
  }, 120_000);
});
