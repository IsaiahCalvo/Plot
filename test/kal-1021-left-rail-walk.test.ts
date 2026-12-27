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
 * Isaiah, 2026-12-27: the rail's icons shifted as a panel opened, a shut panel stood there empty, and the
 * page was shoved. Read off the screen on every frame of a panel opening and shutting.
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

type Film = { icons: number; blank: number; frames: number };

/** Press a panel's rail button, repaint the app part way when asked, and read every frame for `ms`. */
function film(page: Page, pane: string, repaint = false, ms = 1200): Promise<Film> {
  return page.evaluate(({ pane, repaint, ms }) => new Promise<Film>((resolve) => {
    const tops = (): number[] => [...document.querySelectorAll<HTMLElement>(".icon-rail .rail-list button, .icon-rail [data-open-shortcuts], .icon-rail [data-flyout='bars']")].map((el) => el.getBoundingClientRect().top);
    const start = tops();
    const out: Film = { icons: 0, blank: 0, frames: 0 };
    const from = performance.now();
    document.querySelector<HTMLElement>(`.icon-rail [data-left-panel="${pane}"]`)!.click();
    if (repaint) requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-dock] [data-tool="pan"], [data-dock] button')?.click());
    const look = (): void => {
      out.frames += 1;
      tops().forEach((top, at) => {
        out.icons = Math.max(out.icons, Math.abs(top - (start[at] ?? top)));
      });
      const host = document.querySelector<HTMLElement>("[data-left-panel-host]");
      const box = host?.getBoundingClientRect();
      const list = host?.querySelector<HTMLElement>(`[data-left-pane="${pane}"]`);
      if (box && box.width > 0 && box.right > 60 && (!list || list.querySelector("[data-pane-unbuilt]"))) out.blank += 1;
      if (performance.now() - from < ms) requestAnimationFrame(look);
      else resolve(out);
    };
    requestAnimationFrame(look);
  }), { pane, repaint, ms });
}

describe("the left rail as a panel opens and shuts, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    const baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-left-rail-"));
    const school = sampleSchool(readFileSync(path.join(repo, "scripts/demo/demo-floor-plan.pdf")), readFileSync(path.join(repo, "scripts/demo/demo-aerial.png")));
    const jobFile = path.join(root, "Sample School", "Sample School.plt");
    mkdirSync(path.dirname(jobFile), { recursive: true });
    writeFileSync(jobFile, JSON.stringify(preparePlotForSave(school as never)));
    child = spawn(process.execPath, [path.join(repo, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
      cwd: repo,
      env: { ...process.env, PLOT_JOBS_ROOT: root },
      stdio: ["ignore", "ignore", "inherit"],
    });
    const until = Date.now() + 60_000;
    while (Date.now() < until) {
      if (await fetch(`${baseUrl}/api/jobs-root`).then((r) => r.ok, () => false)) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    browser = await launchChromium();
    page = await (await browser.newContext({ viewport: { width: 1440, height: 760 } })).newPage();
    await openJob(page, baseUrl);
    await page.locator('[data-sheet-tab="B1"]').click();
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === "B1");
    if (await page.locator("[data-left-panel-host]").isVisible()) await page.keyboard.press("Escape");
    await page.waitForTimeout(1500);
    const open = page.locator('.icon-rail [data-left-panel][aria-pressed="true"]');
    if (await open.count()) await open.first().click();
    await page.waitForTimeout(800);
  }, 150_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
  });

  it("moves no icon, and a panel stays filled until it is gone even when the app paints part way", async () => {
    for (const pane of ["layers", "schedules"]) {
      const opening = await film(page, pane);
      const closing = await film(page, pane, true);
      expect(opening.frames).toBeGreaterThan(3);
      expect({ pane, opening: opening.icons < 1, closing: closing.icons < 1, blank: closing.blank }).toEqual({ pane, opening: true, closing: true, blank: 0 });
      await expect.poll(() => page.locator("[data-left-panel-host]").isVisible()).toBe(false);
    }
  }, 60_000);

  it("brings the page back to where it was, on one Page and in the whole set, where it never leaves its place", async () => {
    const paper = (): Promise<number[]> => page.evaluate(() => {
      const box = document.querySelector("[data-desk='sheet'] .paper")!.getBoundingClientRect();
      return [box.left, box.top, box.width].map(Math.round);
    });
    const near = (a: number[], b: number[]): boolean => a.every((value, at) => Math.abs(value - b[at]!) <= 2);
    const before = await paper();
    await film(page, "layers");
    expect(near(await paper(), before)).toBe(false);
    await film(page, "layers");
    expect(near(await paper(), before)).toBe(true);

    await page.locator("[data-split-menu]").click();
    await page.getByText("Whole set: two side by side").last().click();
    await page.waitForTimeout(2500);
    const place = (): Promise<number[]> => page.evaluate(() => {
      const box = document.querySelector("[data-ws-page].is-current")!.getBoundingClientRect();
      return [box.left, box.top, box.width].map(Math.round);
    });
    const whole = await place();
    expect(near(await paper(), whole)).toBe(true);
    for (let turn = 0; turn < 2; turn += 1) {
      await film(page, "layers");
      await page.waitForTimeout(600);
      const shown = await page.evaluate(() => !document.documentElement.classList.contains("ws-off-page"));
      if (shown) expect(near(await paper(), await place())).toBe(true);
    }
    expect(near(await place(), whole)).toBe(true);
  }, 90_000);
});
