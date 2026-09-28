import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "playwright";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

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
      env: { ...process.env, PLOT_JOBS_ROOT: mkdtempSync(path.join(tmpdir(), "plot-vp-")) },
      stdio: ["ignore", "ignore", "inherit"],
    },
  );
  const stop = async (): Promise<void> => {
    child?.kill();
    child = null;
  };
  try {
    await waitForApi(baseUrl, 60_000);
  } catch (error) {
    await stop();
    throw error;
  }
  return { baseUrl, stop };
}

async function openBlankSheet(page: Page, baseUrl: string): Promise<void> {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-empty-create]");
  await page.click("[data-empty-create]");
  await page.fill("#job-folder", `vp-${Date.now()}`);
  await page.fill("#project-name", "Viewport Check");
  await page.click("#create");
  const addSheet = '[data-add-sheet="B"] >> visible=true';
  await page.waitForSelector(addSheet);
  await page.locator(addSheet).first().click();
  await page.waitForSelector("[data-desk='sheet']");
}

async function deskZoom(page: Page): Promise<number> {
  return page.evaluate(() => Number(document.querySelector<HTMLElement>("[data-desk]")?.style.getPropertyValue("--desk-zoom")));
}

async function worldTransform(page: Page): Promise<string> {
  return page.evaluate(() => document.querySelector<HTMLElement>("[data-viewport-world]")?.style.transform ?? "");
}

describe("Viewport mode and floor-plan upload", () => {
  let server: Server;
  let browser: Browser;

  beforeAll(async () => {
    server = await startServer();
    browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  it("opens a file chooser on Place floor plan and zooms only the plan inside the Viewport", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await openBlankSheet(page, server.baseUrl);

    const overlay = page.locator(".viewport-file-btn [data-underlay-file]");
    const box = await overlay.boundingBox();
    expect(box).toBeTruthy();
    expect(box?.width ?? 0).toBeGreaterThan(80);
    expect(box?.height ?? 0).toBeGreaterThan(16);
    const opacity = await overlay.evaluate((el) => getComputedStyle(el).opacity);
    expect(opacity).toBe("0");

    const png = path.join(mkdtempSync(path.join(tmpdir(), "plot-png-")), "plan.png");
    writeFileSync(png, PNG);
    const chooserPromise = page.waitForEvent("filechooser", { timeout: 5_000 });
    await page.locator(".viewport-file-btn").click();
    const chooser = await chooserPromise;
    await chooser.setFiles(png);
    await page.waitForSelector("[data-underlay]");

    const beforeZoom = await deskZoom(page);
    const beforeWorld = await worldTransform(page);
    expect(beforeZoom).toBeGreaterThan(0);

    const vp = page.locator("[data-viewport]");
    await vp.dblclick({ position: { x: 80, y: 80 } });
    await page.waitForFunction(() => document.querySelector("[data-desk='sheet']")?.getAttribute("data-focus") === "viewport");
    expect(await page.locator("[data-status-mode]:not([hidden])").count()).toBe(1);
    expect(await deskZoom(page)).toBeCloseTo(beforeZoom, 4);
    expect(await worldTransform(page)).toBe(beforeWorld);

    const boxVp = await vp.boundingBox();
    expect(boxVp).toBeTruthy();
    await page.mouse.move((boxVp?.x ?? 0) + (boxVp?.width ?? 0) / 2, (boxVp?.y ?? 0) + (boxVp?.height ?? 0) / 2);
    await page.mouse.wheel(0, -800);
    expect(await deskZoom(page)).toBeCloseTo(beforeZoom, 4);
    expect(await worldTransform(page)).not.toBe(beforeWorld);
    expect(await worldTransform(page)).toMatch(/scale\(/);

    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector("[data-desk='sheet']")?.getAttribute("data-focus") === "sheet");
    expect(await deskZoom(page)).toBeCloseTo(beforeZoom, 4);
    await page.close();
  }, 60_000);
});
