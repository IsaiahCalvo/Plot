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
 * The tables G01 and the H Pages draw as pictures (Isaiah, 2026-11-16: "whenever I double-click on a table, it
 * shows that table sliding up from below"). On an access control job's G01 a double-click on the Enclosure
 * Schedule went into Viewport mode and slid that table up; on H01 a door row did the same. Now a cell there
 * types in place or says where its words come from, as on a schedule Page (hf-table-walk.test.ts).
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

const SHOTS = process.env.TABLE_SHOTS ?? "";
const undoLabel = (page: Page): Promise<string> => page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? "");
const focusOf = (page: Page): Promise<string> => page.evaluate(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus ?? "");
const dockOpen = (page: Page): Promise<boolean> => page.evaluate(() => Boolean(document.querySelector(".sc-grid:not([aria-hidden])")));
const pageWords = (page: Page): Promise<string> => page.evaluate(() => document.querySelector("[data-desk] svg.detail-sheet")?.textContent ?? "");

async function openSheet(page: Page, id: string): Promise<void> {
  await page.locator(`[data-sheet-tab="${id}"]`).click();
  await page.waitForFunction((sheet) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === sheet, id);
  await page.waitForSelector("[data-desk] svg.detail-sheet rect.ds-hit");
  // A table left open by the job is shut first, so a table that slides up is seen.
  if (await dockOpen(page)) await page.locator("[data-close-schedule]").first().click();
  await expect.poll(() => dockOpen(page)).toBe(false);
}

/**
 * The middle of a printed cell: the column by its bold header's words (the one nearest above the row), the row by
 * the spot over it (`row`, a CSS selector for the row's rect).
 */
async function cellPoint(page: Page, header: string, row: string): Promise<{ x: number; y: number }> {
  return page.evaluate(([words, selector]) => {
    const hit = document.querySelector<SVGRectElement>(`[data-desk] ${selector}`);
    if (!hit) throw new Error(`No row ${selector}`);
    const b = hit.getBoundingClientRect();
    const heads = [...document.querySelectorAll<SVGTextElement>("[data-desk] svg text")].filter((el) => el.textContent?.trim() === words).map((el) => el.getBoundingClientRect());
    const head = heads.filter((a) => a.bottom <= b.top + 1 && a.x >= b.x - 1 && a.right <= b.right + 1).sort((a, z) => z.bottom - a.bottom)[0];
    if (!head) throw new Error(`No header ${words} over ${selector}`);
    return { x: head.x + head.width / 2, y: b.y + b.height / 2 };
  }, [header, row] as const);
}

describe("typing on the tables G01 and H01 draw, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  let jobFile = "";
  let saved = "";

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-drawn-table-"));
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
  }, 240_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
  });

  async function open(scale = 1): Promise<Page> {
    writeFileSync(jobFile, saved);
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: scale });
    const page = await context.newPage();
    await openJob(page, baseUrl);
    return page;
  }

  /** A double-click that must stay on the Page: no Viewport mode, no table sliding up. */
  async function dblclickStays(page: Page, at: { x: number; y: number }): Promise<void> {
    await page.mouse.dblclick(at.x, at.y);
    await page.waitForSelector("input.sc-inline, .sc-inline-card").catch(async (error: Error) => {
      // Missed once on GitHub's machine and never on ours (KAL-1055): say what the page shows, so the next miss names its cause.
      const seen = await page.evaluate(({ x, y }) => ({
        sheet: document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId,
        focus: document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus,
        keys: document.activeElement?.className,
        under: document.elementsFromPoint(x, y).slice(0, 6).map((el) => `${el.tagName}.${el.getAttribute("class") ?? ""}`),
        dialogs: [...document.querySelectorAll('dialog[open], [role="dialog"], [role="alert"]')].map((el) => el.textContent?.slice(0, 120)),
      }), at);
      throw new Error(`${error.message}\nDouble-click at ${Math.round(at.x)}, ${Math.round(at.y)}: ${JSON.stringify(seen)}`);
    });
    expect(await focusOf(page)).toBe("sheet");
    expect(await dockOpen(page)).toBe(false);
  }

  it("G01: a double-click on an Enclosure Schedule cell says where it comes from, with no Viewport and no table", async () => {
    const page = await open(SHOTS ? 2 : 1);
    await openSheet(page, "G1");
    await dblclickStays(page, await cellPoint(page, "Description", '[data-row-schedule="enclosure"][data-row-n="1"]'));
    const card = page.locator(".sc-inline-card");
    expect(await card.textContent()).toMatch(/closet's gear/);
    expect(await page.locator("input.sc-inline").count()).toBe(0);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "g01-enclosure-cell.png") });
    await page.keyboard.press("Escape");
    await expect.poll(() => card.count()).toBe(0);
    expect(await focusOf(page)).toBe("sheet");
    await page.context().close();
  }, 240_000);

  it("G01: the Board Schedule and Power Supply tables under it do the same; a title still opens the table", async () => {
    const page = await open();
    await openSheet(page, "G1");
    const board = await page.locator('[data-desk] rect.ds-hit[data-row-schedule="board"][data-row-n]').count();
    expect(board).toBeGreaterThan(1);
    await dblclickStays(page, await cellPoint(page, "Part Number", '[data-row-schedule="board"][data-row-n="1"]'));
    await page.keyboard.press("Escape");
    // The last board row is in the Power Supply table.
    await dblclickStays(page, await cellPoint(page, "Part Number", `[data-row-schedule="board"][data-row-n="${board}"]`));
    expect(await page.locator(".sc-inline-card").textContent()).toMatch(/^Part Number/);
    await page.keyboard.press("Escape");
    const title = await page.evaluate(() => {
      const el = [...document.querySelectorAll<SVGTextElement>("[data-desk] svg text")].find((one) => one.textContent?.trim() === "Enclosure Schedule")!;
      const r = el.getBoundingClientRect();
      return { x: r.x + 12, y: r.y + r.height / 2 };
    });
    await page.mouse.dblclick(title.x, title.y);
    await expect.poll(() => dockOpen(page)).toBe(true);
    await page.context().close();
  }, 240_000);

  it("H01: a Termination Schedule door types in place: Enter keeps it, one undo step, Esc leaves the next as it was", async () => {
    const page = await open(SHOTS ? 2 : 1);
    await openSheet(page, "H1");
    const at = await cellPoint(page, "Door", 'rect.ds-hit[data-hit-kind="door"]');
    await dblclickStays(page, at);
    const input = page.locator("input.sc-inline");
    expect(await input.getAttribute("data-sc-inline")).toBe("termination:door");
    const box = (await input.boundingBox())!;
    expect(at.x).toBeGreaterThan(box.x);
    expect(at.x).toBeLessThan(box.x + box.width);
    await input.fill("Front Door Test");
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "h01-typing-a-door.png") });
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Front Door Test/.test(document.querySelector("[data-desk] svg.detail-sheet")?.textContent ?? ""));
    expect(await focusOf(page)).toBe("sheet");
    expect(await dockOpen(page)).toBe(false);
    expect(await undoLabel(page)).toMatch(/^Undo /);
    // Enter moved down to the next door; Esc leaves it as it was.
    await input.waitFor();
    const before = await pageWords(page);
    await input.fill("Not kept");
    await page.keyboard.press("Escape");
    await expect.poll(() => input.count()).toBe(0);
    expect(await pageWords(page)).toBe(before);
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => !/Front Door Test/.test(document.querySelector("[data-desk] svg.detail-sheet")?.textContent ?? ""));
    expect(await undoLabel(page)).toBe("Nothing to undo");
    await page.context().close();
  }, 240_000);

  it("H01: a Typical cell says it comes from the Typical; the Power Budget says where its words come from", async () => {
    const page = await open();
    await openSheet(page, "H1");
    await dblclickStays(page, await cellPoint(page, "Typical", 'rect.ds-hit[data-hit-kind="door"]'));
    const card = page.locator(".sc-inline-card");
    expect(await card.textContent()).toMatch(/Plot reads this from Typical \S+\. Change it on the Typical\./);
    await page.keyboard.press("Escape");
    await expect.poll(() => card.count()).toBe(0);
    await dblclickStays(page, await cellPoint(page, "Gives", "rect.ds-hit:not([data-open-device]):not([data-open-row])"));
    expect(await card.textContent()).toMatch(/panel's parts and the doors on it/);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "h01-power-budget-cell.png") });
    await card.locator("[data-sc-inline-go]").click();
    await expect.poll(() => card.count()).toBe(0);
    expect(await dockOpen(page)).toBe(false);
    await page.context().close();
  }, 240_000);
});
