import { launchChromium } from "./launch-chromium.ts";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type Browser, type BrowserContext, type Page } from "playwright";
import { openApp, warmApp } from "./walk-page.ts";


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

async function waitForApi(baseUrl: string, ms: number): Promise<void> {
  const stopAt = Date.now() + ms;
  while (Date.now() < stopAt) {
    try {
      if ((await fetch(`${baseUrl}/api/jobs-root`)).ok) {
        return;
      }
    } catch {
      // still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`No Plot server at ${baseUrl}`);
}

async function startServer(): Promise<Server> {
  const root = path.resolve(import.meta.dirname, "..");
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let child: ChildProcess | null = spawn(
    process.execPath,
    [path.join(root, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    {
      cwd: root,
      env: { ...process.env, PLOT_JOBS_ROOT: mkdtempSync(path.join(tmpdir(), "plot-notes-")) },
      stdio: ["ignore", "ignore", "inherit"],
    },
  );
  const stop = async (): Promise<void> => {
    child?.kill();
    child = null;
  };
  try {
    await waitForApi(baseUrl, 180_000);
  } catch (error) {
    await stop();
    throw error;
  }
  return { baseUrl, stop };
}

/**
 * Workflow audit 1 and 2: a Note keeps its spaces (the desk's Space-to-pan
 * swallowed them), and the Notes list types like a list in Word: Enter makes
 * the next note, Backspace on an empty one removes it, the arrows walk it.
 */
async function openSheetWithNotes(page: Page): Promise<void> {
  await page.click("[data-empty-create]");
  await page.click("[data-home-blank]");
  await page.fill("#job-folder", `notes-${Date.now()}`);
  await page.click("#create");
  await page.waitForSelector("[data-desk='sheet']");
  await page.click('[aria-label="Keynotes"] >> visible=true');
  // A new floor plan starts with the general notes: delete them, as he would, for a fresh list.
  await page.click("[data-nl-delete]");
  await page.click('button:has-text("Place Keynotes frame")');
  await page.waitForSelector(".left-panel [data-nl-text]");
}

const listed = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...document.querySelectorAll<HTMLTextAreaElement>(".left-panel [data-nl-text]")].map((t) => t.value));
const onPaper = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...document.querySelectorAll<HTMLTextAreaElement>("[data-notes-frame] [data-note-text]")].map((t) => t.value));

describe("typing Notes", () => {
  let server: Server;
  let browser: Browser;
  let context: BrowserContext;
  let page: Page;

  beforeAll(async () => {
    server = await startServer();
    browser = await launchChromium();
    context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await warmApp(context, server.baseUrl);
  }, 240_000);

  // Loading the app is not what these tests time. On a loaded machine one
  // load took 25 s, and each test used to load twice (open, then reload to
  // clear sessionStorage, which a new tab never has) inside its own 60 s.
  // The load runs here, on the hook's clock, until the app says it booted.
  beforeEach(async () => {
    page = await context.newPage();
    await openApp(page, server.baseUrl);
  }, 240_000);

  afterEach(async () => {
    await page?.close();
  });

  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  it("keeps spaces in the Notes list and on the paper", async () => {
    await openSheetWithNotes(page);
    await page.click(".left-panel [data-nl-text] >> nth=0");
    await page.keyboard.type("a b");
    await expect.poll(() => listed(page), { timeout: 10_000 }).toEqual(["a b"]);
    await expect.poll(() => onPaper(page), { timeout: 10_000 }).toEqual(["a b"]);
    await page.locator("[data-notes-frame] [data-note-text]").first().focus();
    await page.keyboard.press("End");
    await page.keyboard.type(" c d");
    await expect.poll(async () => (await onPaper(page))[0], { timeout: 10_000 }).toBe("a b c d");
    const prevented = await page.evaluate(() => {
      const field = document.querySelector("[data-notes-frame] [data-note-text]")!;
      const event = new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true, cancelable: true });
      field.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(prevented).toBe(false);
  }, 60_000);

  it("Enter adds the next note, Backspace on an empty one removes it, arrows move", async () => {
    await openSheetWithNotes(page);
    await page.click(".left-panel [data-nl-text] >> nth=0");
    await page.keyboard.type("First note");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelectorAll(".left-panel [data-nl-text]").length === 2);
    await page.keyboard.type("Second note");
    await expect.poll(() => listed(page), { timeout: 10_000 }).toEqual(["First note", "Second note"]);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelectorAll(".left-panel [data-nl-text]").length === 3);
    await page.keyboard.press("Backspace");
    await page.waitForFunction(() => document.querySelectorAll(".left-panel [data-nl-text]").length === 2);
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label")), { timeout: 10_000 }).toBe("Keynote 2");
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label")), { timeout: 10_000 }).toBe("Keynote 1");
    // Place marker uses the picked note, and stays armed for another.
    await page.click('.left-panel button:has-text("Place keynote")');
    const frame = await page.locator("[data-viewport]").boundingBox();
    await page.mouse.click(frame!.x + frame!.width * 0.3, frame!.y + frame!.height * 0.3);
    await page.mouse.click(frame!.x + frame!.width * 0.5, frame!.y + frame!.height * 0.4);
    await page.waitForFunction(() => document.querySelectorAll("[data-marker-id]").length === 2);
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll("[data-marker-id] [data-marker-number]")].map((t) => t.textContent)), { timeout: 10_000 }).toEqual(["1", "1"]);
  }, 60_000);
});
