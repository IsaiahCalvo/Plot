import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll } from "vitest";
import type { Browser, Page } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
import { preparePlotForSave } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
// @ts-expect-error: plain ES module walk helpers
import { openJob } from "../scripts/lib/oss-walk-kit.mjs";

/**
 * The set-up and steps of the broken-feel walk on the pages Plot draws, shared by its two halves
 * (broken-feel-pages-walk and broken-feel-pages-walk-2). It was one file of 61 tests, some 13
 * minutes on GitHub, longer than any shard should wait on one file (PR 912).
 */

export function freePort(): Promise<number> {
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

export const undoLabel = (page: Page): Promise<string> => page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? "");

/**
 * From here on he works by keys. These tests put the focus on a control by script, right after a mouse click
 * opened the Sheet; the browser then counts it as the mouse's focus (no :focus-visible), and a paint that lands
 * late, as a plan's words do on a slow machine, rightly gives the keys back to the plan (patchPaint in main.ts).
 * One bare Shift makes it the keyboard's focus, which a late paint leaves alone, as for someone who tabs there.
 */
export async function byKeys(page: Page): Promise<void> {
  await page.keyboard.press("Shift");
}

export async function openSheet(page: Page, id: string): Promise<void> {
  await page.locator(`[data-sheet-tab="${id}"]`).click();
  await page.waitForFunction((sheet) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === sheet, id);
  await byKeys(page);
}

/** Draw one rectangle per offset on the open plan, with the command line and the mouse: one step each. */
export async function drawRectangles(page: Page, offsets: readonly number[]): Promise<void> {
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
export async function pickRow(page: Page): Promise<string> {
  const row = page.locator('[data-desk] rect.ds-hit[data-open-row]:not([data-open-row="#table"])').first();
  const id = (await row.getAttribute("data-open-row"))!;
  const box = (await row.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() => /Selecting/.test(document.body.textContent ?? ""));
  return id;
}

/** A Vite dev server on the Sample School and one browser for the describe it is called in; `open` loads the job in a fresh context. */
export function pagesWalk(): { open: (job?: string) => Promise<Page>; saved: () => string } {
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

let opens = 0;
async function open(job = saved): Promise<Page> {
  // The last test's page can still be saving as it closes. A few blank lines make each file its own
  // revision, so Plot refuses that late save instead of putting the last test's job in this one.
  opens += 1;
  writeFileSync(jobFile, `${job}${"\n".repeat(opens)}`);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await openJob(page, baseUrl);
  await byKeys(page);
  return page;
}
  return { open, saved: () => saved };
}
