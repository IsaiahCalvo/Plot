import { launchChromium } from "./launch-chromium.ts";
import { openApp, reloadApp, warmApp } from "./walk-page.ts";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type Browser, type FileChooser, type Page } from "playwright";

/**
 * The cover's "Site picture or aerial. Double-click to add one." box in a real
 * browser (Isaiah, 2026-11-10: he double-clicked it and nothing happened). The
 * double-click only moved the keys to Add picture in the right panel. A
 * browser opens a file chooser only inside the press that asks for it, so
 * these walk the real presses and wait for the chooser itself.
 */

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const SLOT = '[data-open-field="front-coverPicture"]';
const PICTURE = "[data-front-sheet] image[href^='data:image/png']";

type Server = { baseUrl: string; stop: () => Promise<void> };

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
  const root = path.resolve(import.meta.dirname, "..");
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let child: ChildProcess | null = spawn(process.execPath, [path.join(root, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
    cwd: root,
    env: { ...process.env, PLOT_JOBS_ROOT: mkdtempSync(path.join(tmpdir(), "plot-cover-")) },
    stdio: ["ignore", "ignore", "inherit"],
  });
  const stop = async (): Promise<void> => {
    child?.kill();
    child = null;
  };
  const stopAt = Date.now() + 60_000;
  for (;;) {
    try {
      if ((await fetch(`${baseUrl}/api/jobs-root`)).ok) return { baseUrl, stop };
    } catch {
      // still booting
    }
    if (Date.now() > stopAt) {
      await stop();
      throw new Error(`No Plot server at ${baseUrl}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

/** A new job, open on its cover. */
async function openCover(page: Page, baseUrl: string): Promise<void> {
  await openApp(page, baseUrl);
  await page.evaluate(() => sessionStorage.clear());
  await reloadApp(page);
  await page.waitForSelector("[data-empty-create]");
  await page.click("[data-empty-create]");
  await page.click("[data-home-blank]");
  await page.fill("#job-folder", `cover-${Date.now()}`);
  await page.fill("#project-name", "Cover Check");
  await page.click("#create");
  await page.waitForSelector("[data-desk='sheet']");
  await page.click('[data-sheet-tab="A1"]');
  await page.waitForSelector(SLOT);
}

/** The middle of the top quarter of the empty place: clear of its two lines of words. */
async function slotPoint(page: Page, selector = SLOT): Promise<{ x: number; y: number }> {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`${selector} is not on screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 4 };
}

const focusOf = (page: Page): Promise<string | null> => page.evaluate(() => document.querySelector("[data-desk='sheet']")?.getAttribute("data-focus") ?? null);

describe("the cover's site picture box", () => {
  let server: Server;
  let browser: Browser;
  let page: Page;
  let png: string;
  let notPicture: string;
  // One listener for the whole file. Playwright turns its hold on choosers on with the first
  // listener and off with the last, and a press sent while that switch is still on its way
  // opens the real dialog, which the test never hears of: a listener per test missed one in ten.
  const choosers: FileChooser[] = [];
  /** The chooser the press before this opened. */
  const chooserNow = async (): Promise<FileChooser> => {
    await expect.poll(() => choosers.length, { timeout: 5_000 }).toBeGreaterThan(0);
    return choosers.shift()!;
  };

  beforeAll(async () => {
    server = await startServer();
    browser = await launchChromium();
    await warmApp(browser, server.baseUrl);
    const dir = mkdtempSync(path.join(tmpdir(), "plot-cover-png-"));
    png = path.join(dir, "aerial.png");
    writeFileSync(png, PNG);
    notPicture = path.join(dir, "notes.png");
    writeFileSync(notPicture, "these are words, not a picture");
    page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on("filechooser", (chooser) => choosers.push(chooser));
    await openCover(page, server.baseUrl);
  }, 240_000);

  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  it("a single click opens no chooser", async () => {
    const at = await slotPoint(page);
    await page.mouse.click(at.x, at.y);
    await page.waitForTimeout(700);
    expect(choosers.length).toBe(0);
  }, 60_000);

  it("a double-click opens the picture chooser, and the picked picture lands in the box with the desk left as it was", async () => {
    await page.keyboard.press("Escape");
    const focusBefore = await focusOf(page);
    const at = await slotPoint(page);
    await page.mouse.dblclick(at.x, at.y);
    const chooser = await chooserNow();
    expect(chooser.isMultiple()).toBe(false);
    // No jump into Viewport mode under the chooser.
    expect(await focusOf(page)).toBe(focusBefore);
    await chooser.setFiles(png);
    await page.waitForSelector(PICTURE);
    expect(await page.locator(".fs-slot").count()).toBe(0);
  }, 60_000);

  it("a double-click on the picture offers another, and a right-click removes it", async () => {
    const at = await slotPoint(page);
    await page.mouse.dblclick(at.x, at.y);
    await (await chooserNow()).setFiles([]);
    await page.mouse.click(at.x, at.y, { button: "right" });
    await page.waitForSelector(".canvas-menu");
    expect(await page.locator(".canvas-menu .menu-item").allInnerTexts()).toEqual(["Replace picture…", "Remove picture"]);
    await page.locator('.canvas-menu .menu-item:has-text("Remove picture")').click();
    await page.waitForSelector(".fs-slot");
    await page.waitForSelector(".canvas-menu", { state: "detached" });
    expect(await page.locator(PICTURE).count()).toBe(0);
  }, 60_000);

  it("a right-click on the empty box offers Add picture, which opens the chooser", async () => {
    const at = await slotPoint(page);
    await page.mouse.click(at.x, at.y, { button: "right" });
    await page.waitForSelector(".canvas-menu");
    expect(await page.locator(".canvas-menu .menu-item").allInnerTexts()).toEqual(["Add picture…"]);
    await page.locator(".canvas-menu .menu-item").first().click();
    await (await chooserNow()).setFiles([]);
    // The menu fades out (leave-fade.ts); it is gone before the next press.
    await page.waitForSelector(".canvas-menu", { state: "detached" });
  }, 60_000);

  it("a file that is not a picture is refused in words, and the box stays", async () => {
    const at = await slotPoint(page);
    await page.mouse.dblclick(at.x, at.y);
    await (await chooserNow()).setFiles(notPicture);
    await page.waitForFunction(() => document.body.innerText.includes("Pick a PNG, JPEG or PDF file"));
    expect(await page.locator(".fs-slot").count()).toBe(1);
  }, 60_000);

  it("the right panel's Add picture opens the chooser on Enter", async () => {
    const field = page.locator(".pp-body [data-front-cover-file], [data-rail-window-pop] [data-front-cover-file], [data-rail-more-pop] [data-front-cover-file]").first();
    await field.focus();
    expect(await field.evaluate((el) => el === document.activeElement)).toBe(true);
    await page.keyboard.press("Enter");
    await (await chooserNow()).setFiles([]);
  }, 60_000);

  it("a picture dropped on the cover goes in the box, not under the page as a floor plan", async () => {
    const data = await page.evaluateHandle((base64) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], "dropped.png", { type: "image/png" }));
      return transfer;
    }, PNG.toString("base64"));
    await page.dispatchEvent("[data-viewport]", "drop", { dataTransfer: data });
    await page.waitForSelector(PICTURE);
    expect(await page.locator("[data-underlay]").count()).toBe(0);
  }, 60_000);

  it("the cover's other double-click lines open their field", async () => {
    // "No site address yet. Double-click here to type it." and "No Systems yet. Double-click here to type them."
    for (const field of ["tb:address", "tb:systemsDescription"]) {
      await page.keyboard.press("Escape");
      const box = await page.locator(`[data-open-field="${field}"]`).first().boundingBox();
      expect(box, field).toBeTruthy();
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.mouse.dblclick(box!.x + box!.width / 2, box!.y + box!.height / 2);
      await page.waitForFunction(() => {
        const el = document.activeElement;
        return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable);
      });
    }
  }, 60_000);
  it("a double-click that opens a list or a pane does not also go into the Viewport (integrator's check of v298)", async () => {
    await page.keyboard.press("Escape");
    for (const [tab, target] of [["A3", '[data-open-left="sheets"]'], ["A2", '[data-open-field^="front-"]'], ["A1", '[data-open-field^="front-"]']] as const) {
      await page.click(`[data-sheet-tab="${tab}"]`);
      await page.waitForSelector(`${target}`, { state: "attached" });
      await page.keyboard.press("Escape");
      const before = await focusOf(page);
      expect(before, tab).not.toBe("viewport");
      const box = await page.locator(target).first().boundingBox();
      expect(box, tab).toBeTruthy();
      await page.mouse.dblclick(box!.x + box!.width / 2, box!.y + Math.min(box!.height / 2, 6));
      await page.waitForTimeout(500);
      expect(await focusOf(page), tab).toBe(before);
      await page.keyboard.press("Escape");
    }
  }, 60_000);
});
