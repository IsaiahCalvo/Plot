import { launchChromium } from "./launch-chromium.ts";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type Browser, type Page } from "playwright";
import { openApp, reloadApp, warmApp } from "./walk-page.ts";

/**
 * The seventh review, in the browser: Esc steps back one thing at a time in
 * the Viewport, and a phone drawer makes the Device card give way.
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
  const root = mkdtempSync(path.join(tmpdir(), "plot-c7-walk-"));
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

async function createJob(page: Page, baseUrl: string, folder: string, name: string): Promise<void> {
  await openApp(page, baseUrl);
  await page.evaluate(() => sessionStorage.clear());
  await reloadApp(page);
  await page.click("[data-empty-create]");
  await page.click("[data-home-blank]");
  await page.fill("#job-folder", folder);
  await page.fill("#project-name", name);
  await page.click("#create");
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForFunction(() => document.querySelector("[data-save-state]")?.getAttribute("data-save-state") === "saved");
}

const deskFocus = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus);

const planZoom = (page: Page): Promise<string> =>
  page.evaluate(() => document.querySelector<HTMLElement>("[data-viewport-world]")?.style.transform ?? "");

/** Double-click into the Viewport and zoom the plan in there. */
async function zoomIntoViewport(page: Page): Promise<{ x: number; y: number }> {
  const box = (await page.locator("[data-viewport]").boundingBox())!;
  const at = { x: box.x + box.width * 0.2, y: box.y + box.height * 0.25 };
  await page.mouse.dblclick(at.x, at.y);
  await expect.poll(() => deskFocus(page), { timeout: 5000 }).toBe("viewport");
  await page.mouse.move(at.x, at.y);
  await page.keyboard.down("Control");
  // mouse.wheel does not wait for the page to take the notch. Wait for each
  // one to move the plan, so the zoom read after is the zoom all four made.
  for (let i = 0; i < 4; i += 1) {
    const before = await planZoom(page);
    await page.mouse.wheel(0, -100);
    await expect.poll(() => planZoom(page), { timeout: 10_000 }).not.toBe(before);
  }
  await page.keyboard.up("Control");
  // A notch glides to its zoom (Survey's zoom glide): read it once it has landed.
  let landed = "";
  await expect.poll(async () => {
    const now = await planZoom(page);
    const still = now === landed;
    landed = now;
    return still;
  }, { timeout: 10_000, interval: 150 }).toBe(true);
  return at;
}

describe("the seventh review's fixes, in the browser", () => {
  let server: Server;
  let browser: Browser;

  beforeAll(async () => {
    server = await startServer();
    browser = await launchChromium();
    await warmApp(browser, server.baseUrl);
  }, 240_000);

  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  it("Esc and Done step back one thing at a time and keep the Viewport's zoom", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await createJob(page, server.baseUrl, "Esc Job", "Esc Job");
    const at = await zoomIntoViewport(page);
    const zoomed = await planZoom(page);
    expect(zoomed).not.toMatch(/scale\(1\)$/);
    // Placing: Esc stops placing (or lets the pick go) and keeps the Viewport.
    // A long group shows six tiles first (ruling 2026-10-03): open "More cameras" when the Axis dome is folded away.
    await page.locator(".cat:has(.tile[data-block-id=\"block-c\"]) [data-cat-more][aria-expanded=\"false\"] >> visible=true").first().click({ timeout: 2000 }).catch(() => {});
    await page.locator('.tile[data-block-id="block-c"] >> visible=true').first().click();
    await page.mouse.click(at.x + 40, at.y + 20);
    await expect.poll(() => page.locator('[data-device-id][aria-label^="C-1-01,"]').count()).toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    expect(await deskFocus(page)).toBe("viewport");
    expect(await planZoom(page)).toBe(zoomed);
    // A tool: Esc releases it and stays.
    await page.locator('.dock [data-desk-tool="wall"] >> visible=true').first().click();
    await page.keyboard.press("Escape");
    await expect.poll(() => page.locator('.dock [data-desk-tool="select"][aria-pressed="true"] >> visible=true').count()).toBe(1);
    expect(await deskFocus(page)).toBe("viewport");
    expect(await planZoom(page)).toBe(zoomed);
    // Done on the Viewport strip under the tab card leaves in one press, even with a pick.
    await page.locator('[data-device-id][aria-label^="C-1-01,"]').first().click({ force: true });
    await page.locator("[data-edit-crumbs] [data-edit-done] >> visible=true").first().click();
    await expect.poll(() => deskFocus(page), { timeout: 5000 }).toBe("sheet");
    await page.close();
  }, 90_000);

  it("a phone drawer takes the Device card's place", async () => {
    const desk = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await createJob(desk, server.baseUrl, "Phone Job", "Phone Job");
    const box = (await desk.locator("[data-viewport]").boundingBox())!;
    // A long group shows six tiles first (ruling 2026-10-03): open "More cameras" when the Axis dome is folded away.
    await desk.locator(".cat:has(.tile[data-block-id=\"block-c\"]) [data-cat-more][aria-expanded=\"false\"] >> visible=true").first().click({ timeout: 2000 }).catch(() => {});
    await desk.locator('.tile[data-block-id="block-c"] >> visible=true').first().click();
    await desk.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.25);
    await expect.poll(() => desk.locator('[data-device-id][aria-label^="C-1-01,"]').count()).toBeGreaterThan(0);
    await desk.waitForFunction(() => document.querySelector("[data-save-state]")?.getAttribute("data-save-state") === "saved");
    await desk.close();
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await phone.newPage();
    await openApp(page, `${server.baseUrl}/?plot=${encodeURIComponent("Phone Job/Phone Job.plt")}`);
    // A tap in Sheet mode picks the frame (2026-10-02); a double-tap goes in with the Device picked.
    const c1 = page.locator('[data-device-id][aria-label^="C-1-01,"]').first();
    await c1.tap({ force: true });
    await c1.tap({ force: true });
    await expect.poll(() => page.locator("[data-device-card]").count(), { timeout: 5000 }).toBe(1);
    await page.waitForTimeout(500);
    await page.locator('.phone-bottom [data-phone-stop="tools"]').first().tap({ force: true });
    await expect.poll(() => page.locator("[data-device-card]").count(), { timeout: 5000 }).toBe(0);
    await phone.close();
  }, 90_000);
});
