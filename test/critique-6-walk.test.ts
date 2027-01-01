import { launchChromium } from "./launch-chromium.ts";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type Browser, type Page } from "playwright";
import { openApp, reloadApp, warmApp } from "./walk-page.ts";

/**
 * The sixth review, in the browser: the fixes a model test cannot see.
 * Each walks the app the way the review did, against a throwaway jobs root.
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
  const root = mkdtempSync(path.join(tmpdir(), "plot-c6-walk-"));
  let child: ChildProcess | null = spawn(
    process.execPath,
    [path.join(repo, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: repo, env: { ...process.env, PLOT_JOBS_ROOT: root }, stdio: ["ignore", "ignore", "inherit"] },
  );
  const stop = async (): Promise<void> => {
    child?.kill();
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

/** A new job in its own folder, open on the desk. */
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

const undoLabel = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? null);

describe("the sixth review's fixes, in the browser", () => {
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

  it("Tab in the Title block panel goes to the next panel field, not onto the paper", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await createJob(page, server.baseUrl, "Tab Job", "Tab Job");
    const strip = (await page.locator("[data-title-block]").boundingBox())!;
    await page.mouse.dblclick(strip.x + strip.width / 2, strip.y + strip.height * 0.45);
    await page.waitForSelector(".props-body input[data-tbp-field=site]");
    await page.click(".props-body input[data-tbp-field=site]");
    await page.keyboard.type("North Campus");
    await page.keyboard.press("Tab");
    await expect.poll(() => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.tbpField), { timeout: 5000 }).toBe("address");
    await page.keyboard.type("12 Main St");
    await page.keyboard.press("Enter");
    const printed = (field: string): Promise<string> =>
      page.evaluate((name) => document.querySelector(`[data-title-block] [data-field="${name}"]`)?.textContent?.trim() ?? "", field);
    await expect.poll(() => printed("address"), { timeout: 5000 }).toBe("12 Main St");
    expect(await printed("site")).toBe("North Campus");
    expect(await printed("projectName")).toBe("Tab Job");
    await page.close();
  }, 60_000);

  it("Esc on the schedule's More menu closes the menu and keeps the card", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await createJob(page, server.baseUrl, "Menu Job", "Menu Job");
    await page.click('[data-left-panel="schedules"]');
    await page.click('[data-open-schedule="camera"]');
    await page.waitForSelector(".schedule-card");
    await page.click(".schedule-card .sc-more > summary");
    const shown = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".sc-more[open] .sc-menu-item")].filter((item) => item.offsetParent).map((item) => item.textContent?.trim()),
    );
    // At full width the header already shows Find, Full width, Put on sheet and Import.
    expect(shown).not.toContain("Find…");
    expect(shown).toContain("Copy as text");
    await page.keyboard.press("Escape");
    await expect.poll(() => page.evaluate(() => Boolean(document.querySelector(".sc-more[open]"))), { timeout: 5000 }).toBe(false);
    expect(await page.$(".schedule-card")).not.toBeNull();
    await page.close();
  }, 60_000);

  it("undo of a Project rename puts the file's old name back, and redo the new one", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await createJob(page, server.baseUrl, "Rename Job", "Old Name");
    const folder = path.join(server.root, "Rename Job");
    // The Project's name is in the Project window (right-rail redesign): the header's name opens it.
    await page.locator(".props-head .project-name").click();
    const name = page.locator('[data-rail-window-pop="project"] [data-pp-edit="project-name"]');
    await name.click();
    await name.fill("New Name");
    await page.keyboard.press("Enter");
    await expect.poll(() => existsSync(path.join(folder, "New Name.plt")), { timeout: 10_000 }).toBe(true);
    expect(existsSync(path.join(folder, "Old Name.plt"))).toBe(false);
    await expect.poll(() => undoLabel(page), { timeout: 5000 }).toBe("Undo Rename Project");
    // Close the Project window: the desk's keys wait while a window is up.
    await page.keyboard.press("Escape");
    await page.locator("[data-desk]").focus();
    await page.keyboard.press("Control+z");
    await expect.poll(() => existsSync(path.join(folder, "Old Name.plt")), { timeout: 10_000 }).toBe(true);
    expect(existsSync(path.join(folder, "New Name.plt"))).toBe(false);
    await page.keyboard.press("Control+Shift+z");
    await expect.poll(() => existsSync(path.join(folder, "New Name.plt")), { timeout: 10_000 }).toBe(true);
    expect(existsSync(path.join(folder, "Old Name.plt"))).toBe(false);
    // Undo then redo with no pause: the redo waits for the undo's rename, so the file ends under the new name.
    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+Shift+z");
    // Both steps are queued the moment the keys land; Saved means the queue
    // has drained, the redo's rename included. (The file still reads New Name
    // before the undo has gone out, so polling the folder passed too soon.)
    await expect.poll(() => page.evaluate(() => document.querySelector("[data-save-state]")?.getAttribute("data-save-state") === "saved"), { timeout: 10_000 }).toBe(true);
    expect(existsSync(path.join(folder, "New Name.plt"))).toBe(true);
    expect(existsSync(path.join(folder, "Old Name.plt"))).toBe(false);
    await page.close();
  }, 60_000);

  it("the Open list marks a damaged file before he picks it, and says so once after", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await createJob(page, server.baseUrl, "Open Job", "Good One");
    writeFileSync(path.join(server.root, "Open Job", "Broken Copy.plt"), '{"kind":"plot","version":');
    await page.click("[data-rail-file]");
    await page.click("[data-open-another]");
    const broken = page.locator(".open-dialog .landing-row", { hasText: "Broken Copy" });
    await broken.waitFor();
    expect(await broken.getAttribute("class")).toContain("is-damaged");
    expect(await broken.getAttribute("data-tip")).toBe("Plot can't open Broken Copy.plt. The file is damaged: its text is garbled or cut short. There is no backup of it yet. Open an older copy of the file if you have one.");
    const good = page.locator(".open-dialog .landing-row", { hasText: "Good One" });
    expect(await good.getAttribute("aria-current")).toBe("true");
    await broken.click();
    await page.waitForSelector(".save-banner:not([hidden])");
    const toasts = await page.evaluate(() => [...document.querySelectorAll(".toast")].map((toast) => toast.textContent ?? ""));
    expect(toasts.filter((text) => text.includes("Broken Copy.plt"))).toEqual([]);
    await page.close();
  }, 60_000);
});
