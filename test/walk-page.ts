import type { Browser, BrowserContext, Page } from "playwright";

/**
 * Loading the app in a browser walk, by the app's own word that it is ready.
 *
 * The walks used to load with `waitUntil: "networkidle"` under Playwright's
 * 30 s navigation clock. A Vite dev server answers /api long before it has
 * built the page: the first load transforms every module, and even a warm
 * load fetches some 250 of them. On a loaded machine either can take longer
 * than 30 s, so the first `goto` of a walk timed out now and then. Boot marks
 * `<html data-booted>` once the jobs, the PLT list and any reopened job are
 * in (main.ts), and these helpers wait on that mark with no clock of their
 * own: the test's timeout is the only limit.
 */

/** Wait for the page now loading to finish its boot. */
async function booted(page: Page): Promise<void> {
  await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 0 });
}

/** Load `url` and wait until the app has booted. */
export async function openApp(page: Page, url: string): Promise<void> {
  await page.goto(url, { waitUntil: "commit", timeout: 0 });
  await booted(page);
}

/** Reload and wait until the app has booted again. */
export async function reloadApp(page: Page): Promise<void> {
  await page.reload({ waitUntil: "commit", timeout: 0 });
  await booted(page);
}

/**
 * Build the page once before the tests, so the first test does not pay for
 * Vite's first transform of every module inside its own time limit. Warm the
 * context the tests open their pages in, and they reuse its HTTP cache too.
 */
export async function warmApp(browser: Browser | BrowserContext, baseUrl: string): Promise<void> {
  const page = await browser.newPage();
  await openApp(page, baseUrl);
  await page.close();
}
