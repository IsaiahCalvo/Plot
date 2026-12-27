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

/**
 * Isaiah, 2026-12-26: "Command 0 or Control 0 in Plot should be Zoom to Fit, and it's just not doing Zoom to Fit
 * properly." Two causes (KAL-1007): inside a Viewport it fitted the plan alone, by its blank margins, and left the page
 * zoomed in; and with the cursor in a panel's field or a Text box it did nothing.
 * 2026-12-27: "Command 0 still sucks in plot" (KAL-1020): the end of a trackpad swipe dragged the page off its fit, the
 * page jumped there in one step, and a second press inside a Viewport shrank the plan.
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

describe("Ctrl+0 and Cmd+0 show the whole page, wherever the keys are", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  const root = mkdtempSync(path.join(tmpdir(), "plot-fit-walk-"));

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

  async function open(reducedMotion: "reduce" | "no-preference" = "reduce"): Promise<Page> {
    await resetViewportJob(baseUrl);
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion })).newPage();
    await openJob(page, baseUrl);
    await page.keyboard.press("Control+0");
    await page.waitForTimeout(400);
    return page;
  }

  const seen = (page: Page) =>
    page.evaluate(() => {
      const box = (selector: string): number[] => {
        const r = document.querySelector(selector)!.getBoundingClientRect();
        return [r.left, r.top, r.width, r.height].map((n) => Math.round(n));
      };
      return { paper: box("[data-desk] .paper-slot"), plan: box("[data-desk] [data-viewport-world]"), focus: document.querySelector<HTMLElement>("[data-desk]")!.dataset.focus };
    });
  const near = (now: number[], was: number[]): void => now.forEach((n, i) => expect(Math.abs(n - was[i]!)).toBeLessThanOrEqual(2));

  /** Ctrl + wheel notches in, over the middle of the frame. */
  async function zoomIn(page: Page, notches: number): Promise<void> {
    const frame = (await page.locator("[data-desk] [data-viewport]").first().boundingBox())!;
    await page.mouse.move(Math.min(frame.x + frame.width / 2, 700), Math.min(frame.y + frame.height / 2, 450));
    await page.keyboard.down("Control");
    for (let i = 0; i < notches; i += 1) {
      await page.mouse.wheel(0, -100);
      await page.waitForTimeout(40);
    }
    await page.keyboard.up("Control");
    await page.waitForTimeout(400);
  }

  it("inside a Viewport, with the page and the plan both zoomed in", async () => {
    const page = await open();
    const fit = await seen(page);
    for (const key of ["Control+0", "Meta+0"]) {
      await zoomIn(page, 4);
      await page.mouse.dblclick(700, 450);
      await page.waitForTimeout(500);
      expect((await seen(page)).focus).toBe("viewport");
      await zoomIn(page, 3);
      const zoomed = await seen(page);
      expect(zoomed.paper[2]!).toBeGreaterThan(fit.paper[2]! * 1.3);
      expect(zoomed.plan[2]! / zoomed.paper[2]!).toBeGreaterThan((fit.plan[2]! / fit.paper[2]!) * 1.2);
      await page.keyboard.press(key);
      await page.waitForTimeout(500);
      const after = await seen(page);
      near(after.paper, fit.paper);
      near(after.plan, fit.plan);
      expect(after.focus).toBe("viewport");
      // Every press does the same: a second one changes nothing.
      await page.keyboard.press(key);
      await page.waitForTimeout(400);
      near((await seen(page)).plan, fit.plan);
      // Leaving the Viewport must not throw the page back to the close-up.
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);
      const out = await seen(page);
      expect(out.focus).toBe("sheet");
      near(out.paper, fit.paper);
      near(out.plan, fit.plan);
    }
    await page.context().close();
  }, 90_000);

  it("while the cursor is in a panel's field, and while words are typed on the plan", async () => {
    const page = await open();
    const fit = await seen(page);

    await zoomIn(page, 4);
    const field = page.locator(".inspector input[type=text]:visible, aside input[type=text]:visible").first();
    await field.click();
    await page.keyboard.press("Control+0");
    await page.waitForTimeout(400);
    near((await seen(page)).paper, fit.paper);
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("INPUT");
    await page.locator("[data-desk]").focus();
    await page.waitForTimeout(400);

    await zoomIn(page, 4);
    await page.keyboard.press("t");
    await page.waitForTimeout(400);
    await page.mouse.move(560, 400);
    await page.mouse.down();
    await page.mouse.move(640, 440, { steps: 6 });
    await page.mouse.up();
    await page.waitForSelector("textarea.shape-text-edit", { timeout: 5_000 });
    await page.keyboard.type("one");
    await page.keyboard.press("Meta+0");
    await page.waitForTimeout(400);
    near((await seen(page)).paper, fit.paper);
    await page.keyboard.type(" two");
    expect(await page.locator("textarea.shape-text-edit").inputValue()).toBe("one two");
    await page.context().close();
  }, 90_000);

  it("glides to the fit, and the end of a trackpad swipe does not move it", async () => {
    const page = await open("no-preference");
    await page.waitForTimeout(600);
    const fit = await seen(page);
    await zoomIn(page, 6);
    const zoomed = await seen(page);
    // Every width the page is drawn at on the way. A busy test machine draws few frames, never one alone.
    await page.evaluate(() => {
      const widths = new Set<number>();
      const look = (): void => {
        widths.add(Math.round(document.querySelector("[data-desk] .paper-slot")!.getBoundingClientRect().width));
        requestAnimationFrame(look);
      };
      look();
      (window as unknown as { widths: Set<number> }).widths = widths;
    });
    await page.keyboard.press("Meta+0");
    await page.waitForTimeout(900);
    const widths = await page.evaluate(() => [...(window as unknown as { widths: Set<number> }).widths]);
    near((await seen(page)).paper, fit.paper);
    expect(widths.filter((w) => w < zoomed.paper[2]! - 4 && w > fit.paper[2]! + 4).length).toBeGreaterThanOrEqual(2);

    // A swipe that runs out over the press, with Cmd still down: each event then reads as a zoom too.
    for (const meta of [false, true]) {
      await zoomIn(page, 6);
      await page.evaluate(async (metaKey) => {
        const desk = document.querySelector<HTMLElement>("[data-desk]")!;
        const at = desk.getBoundingClientRect();
        const wheel = (size: number, held: boolean): void => {
          const event = new WheelEvent("wheel", { deltaX: size / 3, deltaY: size, metaKey: held, clientX: at.left + at.width / 2, clientY: at.top + at.height / 2, bubbles: true, cancelable: true });
          (document.elementFromPoint(event.clientX, event.clientY) ?? desk).dispatchEvent(event);
        };
        for (let i = 0, size = 60; i < 60; i += 1, size *= 0.94) {
          if (i === 8) window.dispatchEvent(new KeyboardEvent("keydown", { key: "0", code: "Digit0", metaKey: true, bubbles: true, cancelable: true }));
          wheel(size, metaKey && i >= 8);
          await new Promise((resolve) => setTimeout(resolve, 12));
        }
      }, meta);
      await page.waitForTimeout(700);
      near((await seen(page)).paper, fit.paper);
    }
    // The next swipe works at once.
    await zoomIn(page, 2);
    expect((await seen(page)).paper[2]!).toBeGreaterThan(fit.paper[2]! * 1.1);
    await page.context().close();
  }, 90_000);

  it("in the title block's words, with Save and Search too, and the caret stays (KAL-1016)", async () => {
    const page = await open();
    const fit = await seen(page);
    const strip = await page.locator(".title-strip").first().boundingBox();
    await page.mouse.dblclick(strip!.x + strip!.width / 2, strip!.y + strip!.height / 2);
    await page.waitForSelector('.title-strip [contenteditable="plaintext-only"]', { timeout: 5_000 });
    const field = page.locator('.title-strip [data-field="systemsDescription"]');
    await field.focus();
    await page.keyboard.press("End");

    await page.keyboard.press("Control+Equal");
    await page.keyboard.press("Control+Equal");
    await page.waitForTimeout(400);
    expect((await seen(page)).paper).not.toEqual(fit.paper);
    await page.keyboard.press("Control+0");
    await page.waitForTimeout(400);
    near((await seen(page)).paper, fit.paper);

    await page.keyboard.type("Alpha");
    await page.keyboard.press("Control+s");
    await page.waitForTimeout(900);
    await page.keyboard.type("Beta");
    expect(await field.textContent()).toContain("AlphaBeta");

    await page.keyboard.press("Control+k");
    await page.waitForFunction(() => /^Search actions/.test(document.activeElement?.getAttribute("aria-label") ?? ""), null, { timeout: 5_000 });
    await page.context().close();
  }, 90_000);
});
