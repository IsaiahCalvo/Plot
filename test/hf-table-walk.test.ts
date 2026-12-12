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
 * Typing on a printed schedule Page (Isaiah, 2026-11-16): "whenever I
 * double-click on a table, it shows that table sliding up from below. Why
 * can't I just double-click into that table and edit it inline? ... a
 * different table pans up from the bottom." A double-click on a cell now types
 * there; a cell Plot works out says where it comes from; the table, when it
 * opens, has the printed columns in the printed order.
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
/** The sample school's Camera Schedule prints on G07, under the Wi-Fi Schedule (short schedules of one Section share a Page). */
const CAMERA_PAGE = "G7";
const undoLabel = (page: Page): Promise<string> => page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? "");

async function openSheet(page: Page, id: string): Promise<void> {
  await page.locator(`[data-sheet-tab="${id}"]`).click();
  await page.waitForFunction((sheet) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === sheet, id);
  await page.waitForSelector("[data-desk] svg rect.ds-hit[data-row-schedule]");
}

/**
 * The middle of a printed cell: the column by its header's words, the row by its place (1 up), in one
 * table (by its kind, as its rows carry it). A short schedule shares its Page with the next (the Camera
 * Schedule prints under the Wi-Fi Schedule on G07), so the header is the nearest one above the row and
 * over it, not the first with those words on the Page.
 */
async function cellPoint(page: Page, header: string, row = 1, kind = ""): Promise<{ x: number; y: number }> {
  // The Page glides when the table below it shuts or the fit changes: read the cell until it stands still,
  // or a double-click lands where the cell was (run 48694169884, G1).
  let last = await cellPointNow(page, header, row, kind);
  for (let tries = 0; tries < 40; tries += 1) {
    await page.waitForTimeout(60);
    const now = await cellPointNow(page, header, row, kind);
    if (Math.abs(now.x - last.x) < 0.5 && Math.abs(now.y - last.y) < 0.5) return now;
    last = now;
  }
  return last;
}

async function cellPointNow(page: Page, header: string, row: number, kind: string): Promise<{ x: number; y: number }> {
  return page.evaluate(([words, n, table]) => {
    const scope = table ? `[data-row-schedule="${table}"]` : "";
    const hit = document.querySelector<SVGRectElement>(`[data-desk] rect.ds-hit${scope}[data-row-n="${n}"]`);
    if (!hit) throw new Error(`No row ${n} in ${table || "the Page"}`);
    const b = hit.getBoundingClientRect();
    // The table's own header band: above its first row, and no row of any table between them.
    const top = (document.querySelector(`[data-desk] rect.ds-hit${scope}[data-row-n="1"]`) ?? hit).getBoundingClientRect().top;
    const rows = [...document.querySelectorAll<SVGRectElement>("[data-desk] rect.ds-hit[data-row-n]")].map((el) => el.getBoundingClientRect());
    const ownHeader = (a: DOMRect): boolean => a.bottom <= top + 1 && !rows.some((one) => one.top >= a.bottom - 1 && one.bottom <= top + 1);
    // The first with those words in the band, as before: "Location" before "Termination Location" (two lines).
    const a = [...document.querySelectorAll<SVGTextElement>("[data-desk] svg text.ds-text.is-bold")]
      .filter((el) => el.textContent?.trim() === words)
      .map((el) => el.getBoundingClientRect())
      .find((one) => !table || ownHeader(one));
    if (!a) throw new Error(`No cell for ${words} row ${n}`);
    return { x: a.x + a.width / 2, y: b.y + b.height / 2 };
  }, [header, row, kind] as const);
}

/** The schedule SVG's text in one string, to see a typed value printed. */
const pageWords = (page: Page): Promise<string> => page.evaluate(() => document.querySelector("[data-desk] svg.schedule-sheet")?.textContent ?? "");
// The grid's hidden word ruler (schedule-grid.ts) is a `.sc-grid` too, and stays in the page once a table has opened.
const dockOpen = (page: Page): Promise<boolean> => page.evaluate(() => Boolean(document.querySelector(".sc-grid:not([aria-hidden])")));

describe("typing on a printed schedule Page, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  let jobFile = "";
  let saved = "";

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-table-inline-"));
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

  it("a double-click on a Camera Schedule Location types there: Enter keeps it, one undo step, no table slides up", async () => {
    const page = await open(SHOTS ? 2 : 1);
    await openSheet(page, CAMERA_PAGE);
    const at = await cellPoint(page, "Location", 1, "camera");
    await page.mouse.dblclick(at.x, at.y);
    const input = page.locator("input.sc-inline");
    await input.waitFor();
    expect(await dockOpen(page)).toBe(false);
    // The input sits over the printed cell.
    const box = (await input.boundingBox())!;
    expect(at.x).toBeGreaterThan(box.x);
    expect(at.x).toBeLessThan(box.x + box.width);
    expect(Math.abs(box.y + box.height / 2 - at.y)).toBeLessThan(box.height);
    await input.fill("Front Lobby Test");
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "after-typing-on-the-page.png") });
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Front Lobby Test/.test(document.querySelector("[data-desk] svg.schedule-sheet")?.textContent ?? ""));
    expect(await dockOpen(page)).toBe(false);
    expect(await undoLabel(page)).toMatch(/^Undo /);
    // Enter moved down to the next row's Location, as the grid does; Esc leaves it as it was.
    await input.waitFor();
    await page.keyboard.press("Escape");
    await expect.poll(() => input.count()).toBe(0);
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => !/Front Lobby Test/.test(document.querySelector("[data-desk] svg.schedule-sheet")?.textContent ?? ""));
    await page.context().close();
  }, 240_000);

  it("Esc leaves the cell as it was, and Tab moves to the next cell that takes typing", async () => {
    const page = await open();
    await openSheet(page, CAMERA_PAGE);
    const before = await pageWords(page);
    const at = await cellPoint(page, "Location", 2, "camera");
    await page.mouse.dblclick(at.x, at.y);
    const input = page.locator("input.sc-inline");
    await input.fill("Not kept");
    await page.keyboard.press("Escape");
    await expect.poll(() => input.count()).toBe(0);
    expect(await pageWords(page)).toBe(before);
    expect(await undoLabel(page)).toBe("Nothing to undo");
    await page.mouse.dblclick(at.x, at.y);
    await input.waitFor();
    await page.keyboard.press("Tab");
    // Location, then Camera Type (Plot's), then Block Description: Tab skips Plot's own cells.
    await page.waitForFunction(() => document.querySelector<HTMLElement>("input.sc-inline")?.dataset.scInline === "camera:description");
    await page.keyboard.press("Escape");
    await page.context().close();
  }, 240_000);

  it("a part number Plot works out says it comes from the Typical, and opens that Typical, not a table", async () => {
    const page = await open(SHOTS ? 2 : 1);
    await openSheet(page, CAMERA_PAGE);
    const at = await cellPoint(page, "Manufacturer", 1, "camera");
    await page.mouse.dblclick(at.x, at.y);
    const card = page.locator(".sc-inline-card");
    await card.waitFor();
    expect(await card.textContent()).toMatch(/Plot reads this from Typical \S+\. Change it on the Typical\./);
    expect(await page.locator("input.sc-inline").count()).toBe(0);
    expect(await dockOpen(page)).toBe(false);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "after-worked-out-cell.png") });
    await card.locator("[data-sc-inline-go]").click();
    await expect.poll(() => card.count()).toBe(0);
    // The Typicals pane opens on that Typical's editor.
    await page.waitForSelector("[data-ty-editor-title]");
    expect(await dockOpen(page)).toBe(false);
    await page.context().close();
  }, 240_000);

  it("a double-click on the title still opens the table, now with the printed columns in the printed order", async () => {
    const page = await open();
    await openSheet(page, CAMERA_PAGE);
    // The Camera Schedule's own title and header words: those after its title and above its first row.
    const camera = await page.evaluate(() => {
      const heads = [...document.querySelectorAll<SVGTextElement>("[data-desk] svg.schedule-sheet text.ds-text.is-bold")];
      const at = heads.findIndex((el) => el.textContent?.trim() === "Camera Schedule");
      const first = document.querySelector('[data-desk] rect.ds-hit[data-row-schedule="camera"][data-row-n="1"]')!.getBoundingClientRect();
      const r = heads[at]!.getBoundingClientRect();
      const printed = heads.slice(at + 1).filter((el) => el.getBoundingClientRect().bottom <= first.top + 1).map((el) => el.textContent?.trim() ?? "").filter(Boolean);
      return { printed, title: { x: r.x + 12, y: r.y + r.height / 2 } };
    });
    const { printed, title } = camera;
    expect(printed.length).toBeGreaterThan(3);
    await page.mouse.dblclick(title.x, title.y);
    await page.waitForSelector(".sc-grid thead");
    const headers = await page.evaluate(() => [...document.querySelectorAll(".sc-grid thead td, .sc-grid thead th")].map((el) => el.textContent?.trim() ?? "").filter((text) => text && !/^\d+$/.test(text)));
    // The dock leads with the very columns the Page prints, in its order; its own inputs follow.
    // (The Page wraps a long header onto two lines; the dock shows it on one.)
    expect(headers.join(" ").startsWith(printed.join(" "))).toBe(true);
    await page.context().close();
  }, 240_000);

  for (const [sheet, header] of [["G1", "Location"], ["G4", "Cable Tag"], ["G6", "Item"]] as const) {
    it(`the same rule on ${sheet}: a double-click on a cell opens an editor or a hint, never the table`, async () => {
      const page = await open();
      await openSheet(page, sheet);
      const heads = await page.evaluate(() => [...document.querySelectorAll<SVGTextElement>("[data-desk] svg text.ds-text.is-bold")].map((el) => el.textContent?.trim() ?? ""));
      const want = heads.includes(header) ? header : heads[2]!;
      // A table left open by the walk before (the job remembers it) is shut first.
      if (await dockOpen(page)) await page.locator("[data-close-schedule]").first().click();
      await expect.poll(() => dockOpen(page)).toBe(false);
      const at = await cellPoint(page, want, 1);
      await page.mouse.dblclick(at.x, at.y);
      await page.waitForSelector("input.sc-inline, .sc-inline-card");
      expect(await dockOpen(page)).toBe(false);
      await page.keyboard.press("Escape");
      await page.context().close();
    }, 240_000);
  }
});
