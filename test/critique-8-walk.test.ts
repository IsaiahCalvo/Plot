import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "playwright";

/**
 * The eighth review, in the browser: Shift and a click adds to the pick, a
 * click on a Device while placing drops the next one, dock menus open clear
 * of the Viewport bar, and a dragged Marker stops at the frame.
 */

type Server = { baseUrl: string; root: string; stop: () => Promise<void> };

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.unref();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

async function startServer(): Promise<Server> {
  const repo = path.resolve(import.meta.dirname, "..");
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const root = mkdtempSync(path.join(tmpdir(), "plot-c8-walk-"));
  let child: ChildProcess | null = spawn(
    process.execPath,
    [path.join(repo, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: repo, env: { ...process.env, PLOT_JOBS_ROOT: root }, stdio: ["ignore", "ignore", "inherit"] },
  );
  const stop = async (): Promise<void> => {
    child?.kill("SIGKILL");
    child = null;
  };
  const stopAt = Date.now() + 60_000;
  while (Date.now() < stopAt) {
    try {
      if ((await fetch(`${baseUrl}/api/jobs-root`)).ok) return { baseUrl, root, stop };
    } catch {
      // still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  await stop();
  throw new Error(`No Plot server at ${baseUrl}`);
}

async function createJob(page: Page, baseUrl: string, name: string): Promise<void> {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.click("[data-empty-create]");
  await page.click("[data-home-blank]");
  await page.fill("#job-folder", name);
  await page.fill("#project-name", name);
  await page.click("#create");
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForFunction(() => document.querySelector("[data-save-state]")?.getAttribute("data-save-state") === "saved");
}

const readJob = (root: string, name: string) => JSON.parse(readFileSync(path.join(root, name, `${name}.plt`), "utf8"));

async function saved(page: Page): Promise<void> {
  await page.waitForFunction(() => document.querySelector("[data-save-state]")?.getAttribute("data-save-state") === "saved");
  await page.waitForTimeout(300);
}

const mark = (page: Page, tag: string) => page.locator(`[data-device-id][aria-label^="${tag},"]`).first();

describe("the eighth review's fixes, in the browser", () => {
  let server: Server;
  let browser: Browser;

  beforeAll(async () => {
    server = await startServer();
    const executablePath = "/opt/pw-browsers/chromium";
    browser = existsSync(executablePath) ? await chromium.launch({ executablePath }) : await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  it("places over a Device, adds with Shift, and keeps dock menus off the Viewport bar", async () => {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    await createJob(page, server.baseUrl, "Walk Eight");
    const box = (await page.locator("[data-viewport]").boundingBox())!;
    // A long group shows six tiles first (ruling 2026-10-03): open "More cameras" when the Axis dome is folded away.
    await page.locator(".cat:has(.tile[data-block-id=\"block-c\"]) [data-cat-more][aria-expanded=\"false\"] >> visible=true").first().click({ timeout: 2000 }).catch(() => {});
    await page.locator('.tile[data-block-id="block-c"] >> visible=true').first().click();
    const a = { x: box.x + box.width * 0.2, y: box.y + box.height * 0.25 };
    await page.mouse.click(a.x, a.y);
    await expect.poll(() => mark(page, "C-1-01").count()).toBeGreaterThan(0);
    // A click right on C-1-01 drops C-1-02, and the loop goes on to C-1-03.
    const on = (await mark(page, "C-1-01").boundingBox())!;
    await page.mouse.click(on.x + on.width / 2, on.y + on.height / 2);
    await page.mouse.click(a.x + 120, a.y);
    await expect.poll(() => mark(page, "C-1-03").count()).toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    // Shift and a click adds C-1-03 to C-1-01.
    // A click in Sheet mode picks the frame (2026-10-02): a double-click goes in with C-1-03 picked.
    const focus = await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus);
    if (focus === "viewport") await mark(page, "C-1-03").click({ force: true });
    else await mark(page, "C-1-03").dblclick({ force: true });
    await page.waitForTimeout(300);
    await mark(page, "C-1-02").click({ force: true, modifiers: ["Shift"] });
    await expect.poll(() => page.evaluate(() => document.querySelector(".props-panel")?.textContent ?? "")).toMatch(/Selection\s*2\s*Blocks/);
    await page.keyboard.press("Escape");
    // Every dock menu opens clear of the Viewport strip (it hangs under the tab card).
    await page.mouse.dblclick(box.x + box.width * 0.1, box.y + box.height * 0.9);
    await expect.poll(() => page.evaluate(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus)).toBe("viewport");
    for (const group of ["g-elements", "g-shapes", "g-edit"]) {
      await page.click(`[data-flyout="${group}"]`);
      await page.waitForTimeout(250);
      const clear = await page.evaluate(() => {
        const bar = [...document.querySelectorAll("[data-edit-crumbs]")].find((n) => n.getClientRects().length)!.getBoundingClientRect();
        const menu = [...document.querySelectorAll(".dock-menu")].find((n) => n.getClientRects().length)!.getBoundingClientRect();
        return menu.top >= bar.bottom || menu.bottom <= bar.top;
      });
      expect(clear, group).toBe(true);
      await page.keyboard.press("Escape");
    }
    await saved(page);
    expect(readJob(server.root, "Walk Eight").devices.map((d: { name: string }) => d.name)).toEqual(["C-1-01", "C-1-02", "C-1-03"]);
    await page.close();
  }, 90_000);

  it("a dragged Marker stops at the frame's edge while it moves", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await createJob(page, server.baseUrl, "Marker Eight");
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-add-notes]")?.click());
    await page.keyboard.type("Verify mounting height");
    await page.keyboard.press("Escape");
    const box = (await page.locator("[data-viewport]").boundingBox())!;
    await page.mouse.dblclick(box.x + box.width * 0.1, box.y + box.height * 0.9);
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-place-marker]")?.click());
    await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.5);
    await page.keyboard.press("Escape");
    await saved(page);
    const m = (await page.locator(".marker-mark").first().boundingBox())!;
    const from = { x: m.x + m.width / 2, y: m.y + m.height / 2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= 20; i += 1) await page.mouse.move(from.x - (from.x - box.x + 200) * (i / 20), from.y);
    const during = (await page.locator(".marker-mark").first().boundingBox())!;
    expect(during.x).toBeGreaterThanOrEqual(box.x - 1);
    await page.mouse.up();
    await saved(page);
    const marker = readJob(server.root, "Marker Eight").sections.flatMap((s: { sheets: { id: string }[] }) => s.sheets).find((sheet: { id: string }) => sheet.id === "B1").markers[0];
    expect(marker.xIn).toBeGreaterThan(0);
    await page.close();
  }, 90_000);
});
